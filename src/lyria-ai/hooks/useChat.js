import { useState, useRef, useCallback, useEffect } from "react";
import { aiApi, streamChat } from "../services/aiApi.js";
import { describeAction } from "../services/uiActions.js";
import { speak, stopSpeaking, ttsSupported } from "../services/voiceClient.js";

let counter = 0;
const key = () => `m${Date.now().toString(36)}${(counter++).toString(36)}`;
const GRAVE = new Set(["network", "auth", "model_unavailable", "no_key"]);

const fromServer = (m) => ({ key: m.id, id: m.id, role: m.role, text: m.text, cards: m.cards, tools: m.toolTrace, status: m.meta?.cancelled ? "cancelled" : "done", via: m.meta?.viaVoice ? "voice" : undefined });

/** Lógica del chat: respuestas progresivas, cancelación, reintento, historial y confirmaciones. */
export function useChat(ai) {
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const abortRef = useRef(null);
  const convRef = useRef(null);
  const lastRef = useRef(null);          // último envío (para reintentar)
  const aiRef = useRef(ai); aiRef.current = ai;
  convRef.current = conversationId;

  const patchMsg = useCallback((k, fn) => setMessages((list) => list.map((m) => (m.key === k ? fn(m) : m))), []);

  const run = useCallback(async ({ text, images = [], retry = false, assistantKey }) => {
    const A = aiRef.current;
    const ctrl = new AbortController(); abortRef.current = ctrl;
    setBusy(true); stopSpeaking();
    A.hold("chat", "thinking");
    let got = "";
    try {
      const body = { text, conversationId: convRef.current || undefined, clientContext: A.clientContext, retry, thinking: A.aiState?.settings?.thinking, images: images.map((i) => ({ mime: i.mime, data: i.data })) };
      for await (const { event, data } of streamChat(body, ctrl.signal)) {
        switch (event) {
          case "meta": setConversationId(data.conversationId); convRef.current = data.conversationId; break;
          case "state":
            if (data.visual === "working") A.hold("tool", "working");
            else if (data.visual === "thinking") A.release("tool");
            else if (data.visual) A.flash(data.visual);
            break;
          case "delta": if (!got) A.release("chat"); got += data.text; patchMsg(assistantKey, (m) => ({ ...m, text: m.text + data.text })); break;
          case "tool":
            patchMsg(assistantKey, (m) => ({ ...m, tools: upsertTool(m.tools, data) }));
            if (data.status === "running") A.hold("tool", "working"); else A.release("tool");
            break;
          case "cards":
            patchMsg(assistantKey, (m) => ({ ...m, cards: [...(m.cards || []), ...data.items].filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i) }));
            if (data.items[0]?.score >= 0.95) A.flash("celebrating");
            break;
          case "ui_action":
            if (data.action.requiresConfirmation) patchMsg(assistantKey, (m) => ({ ...m, confirms: [...(m.confirms || []), { key: key(), action: data.action, status: "pending" }] }));
            else {
              const res = await A.executeAction(data.action);
              if (!res.ok) patchMsg(assistantKey, (m) => ({ ...m, notice: res.message || "No se pudo completar la acción." }));
            }
            break;
          case "done":
            patchMsg(assistantKey, (m) => ({ ...m, status: "done", id: data.messageId }));
            if (A.capabilities?.spokenReplies && ttsSupported() && got) speak(got, { voiceURI: A.settings.voice?.ttsVoiceURI, rate: A.settings.voice?.rate || 1 });
            break;
          case "error": {
            patchMsg(assistantKey, (m) => ({ ...m, status: data.code === "cancelled" ? "cancelled" : "error", error: { message: data.message, code: data.code, retryable: data.retryable, retryAfter: data.retryAfter } }));
            if (data.visual) A.flash(data.visual);
            if (GRAVE.has(data.code) && A.settings.visualNotifications) A.showSpecial("worried", { message: data.message, code: data.code });
            break;
          }
          default: break;
        }
      }
    } catch (e) {
      if (e.name === "AbortError") patchMsg(assistantKey, (m) => ({ ...m, status: "cancelled" }));
      else {
        patchMsg(assistantKey, (m) => ({ ...m, status: "error", error: { message: e.code === "login_required" ? e.message : e.message || "No se pudo completar la solicitud.", code: e.code, retryable: e.code !== "login_required" } }));
        A.flash(e.code === "network" || e.code === "timeout" ? "worried" : "apologizing");
        if (e.code === "network" && !navigator.onLine && A.settings.visualNotifications) A.showSpecial("worried", { message: "No pude conectar con el servidor. Revisa tu conexión.", code: "network" });
      }
    } finally {
      A.release("chat"); A.release("tool"); setBusy(false); abortRef.current = null;
      setMessages((l) => l.map((m) => (m.key === assistantKey && m.status === "streaming" ? { ...m, status: "done" } : m)));
    }
  }, [patchMsg]);

  const send = useCallback(async (text, images = []) => {
    text = text.trim();
    if ((!text && !images.length) || abortRef.current) return;
    const aKey = key();
    lastRef.current = { text, images };
    setMessages((l) => [...l, { key: key(), role: "user", text, previews: images.map((i) => i.preview), status: "done" }, { key: aKey, role: "assistant", text: "", status: "streaming" }]);
    await run({ text, images, assistantKey: aKey });
  }, [run]);

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  const retry = useCallback(async () => {
    if (abortRef.current || !lastRef.current) return;
    const aKey = key();
    setMessages((l) => { const i = l.length - 1; return l[i]?.role === "assistant" && l[i].status === "error" ? [...l.slice(0, i), { key: aKey, role: "assistant", text: "", status: "streaming" }] : l; });
    await run({ ...lastRef.current, retry: true, assistantKey: aKey });
  }, [run]);

  const resolveConfirm = useCallback(async (msgKey, confirmKey, accept) => {
    const A = aiRef.current;
    let target;
    setMessages((l) => l.map((m) => (m.key !== msgKey ? m : { ...m, confirms: m.confirms.map((c) => { if (c.key === confirmKey) target = c; return c.key === confirmKey ? { ...c, status: accept ? "working" : "rejected" } : c; }) })));
    await Promise.resolve();
    const act = target?.action; if (!act) return;
    let status = accept ? "confirmed" : "rejected", note;
    if (accept) {
      try { const res = await A.executeAction(act); if (!res.ok) { status = "failed"; note = res.message; } } catch { status = "failed"; note = "No se pudo completar."; }
    }
    setMessages((l) => l.map((m) => (m.key !== msgKey ? m : { ...m, confirms: m.confirms.map((c) => (c.key === confirmKey ? { ...c, status, note } : c)) })));
    aiApi.postAction("confirmation_result", `${accept ? (status === "failed" ? "Falló" : "Confirmado") : "Rechazado"}: ${describeAction(act)}`, accept ? (status === "failed" ? "error" : "ok") : "rejected").catch(() => {});
  }, []);

  const refreshConversations = useCallback(async () => {
    setLoadingList(true);
    try { setConversations((await aiApi.conversations()).conversations); } catch { /* sin sesión o sin red */ } finally { setLoadingList(false); }
  }, []);

  const loadConversation = useCallback(async (id) => {
    cancel(); stopSpeaking();
    const c = await aiApi.conversation(id);
    setConversationId(c.id); convRef.current = c.id; lastRef.current = null;
    setMessages(c.messages.map(fromServer));
  }, [cancel]);

  const newConversation = useCallback(() => { cancel(); stopSpeaking(); setConversationId(null); convRef.current = null; lastRef.current = null; setMessages([]); }, [cancel]);

  const deleteConversation = useCallback(async (id) => { await aiApi.deleteConversation(id); if (convRef.current === id) newConversation(); await refreshConversations(); }, [newConversation, refreshConversations]);
  const deleteAll = useCallback(async () => { await aiApi.deleteAllConversations(); newConversation(); setConversations([]); }, [newConversation]);

  // Mensajes llegados por voz o eventos externos
  const appendLocal = useCallback((m) => setMessages((l) => [...l, { key: key(), status: "done", ...m }]), []);

  useEffect(() => () => abortRef.current?.abort(), []);
  return { conversationId, messages, busy, conversations, loadingList, send, cancel, retry, resolveConfirm, refreshConversations, loadConversation, newConversation, deleteConversation, deleteAll, appendLocal };
}

function upsertTool(list = [], t) {
  const i = list.findIndex((x) => x.name === t.name && x.status === "running");
  if (t.status !== "running" && i >= 0) return list.map((x, j) => (j === i ? t : x));
  return [...list, t];
}
