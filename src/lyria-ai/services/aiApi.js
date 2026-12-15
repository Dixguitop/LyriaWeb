import { API_URL } from "../../constants/api.js";
import { authHeaders } from "../../services/api.js";
import { readSSE } from "./sse.js";

// Cliente HTTP de Lyria AI. La sesión (JWT) viaja en cabecera; las API keys NUNCA se guardan en el navegador:
// solo se envían una vez al servidor al guardarlas/validarlas y no se vuelven a recibir (solo versión enmascarada).
async function request(path, { method = "GET", body, signal } = {}) {
  const headers = { "Content-Type": "application/json", ...(await authHeaders()) };
  if (!headers.Authorization) { const e = new Error("Inicia sesión para usar Lyria AI."); e.code = "login_required"; throw e; }
  let res;
  try { res = await fetch(`${API_URL}/ai${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, signal }); }
  catch (err) { if (signal?.aborted) throw err; const e = new Error("No se pudo conectar con el servidor."); e.code = "network"; throw e; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || `Error ${res.status}`); e.status = res.status; e.code = data.code; e.data = data; throw e; }
  return data;
}

export const aiApi = {
  state: () => request("/state"),
  updateSettings: (settings) => request("/settings", { method: "PUT", body: { settings } }),
  validateKey: (provider, apiKey) => request("/keys/validate", { method: "POST", body: { provider, apiKey } }),
  saveKey: (provider, apiKey) => request(`/keys/${provider}`, { method: "PUT", body: { apiKey } }),
  deleteKey: (provider) => request(`/keys/${provider}`, { method: "DELETE" }),
  setKeyMode: (provider, mode) => request(`/keys/${provider}/mode`, { method: "PUT", body: { mode } }),
  models: (provider) => request(`/provider/models?provider=${encodeURIComponent(provider)}`),
  preflight: (provider, model) => request("/provider/preflight", { method: "POST", body: { provider, model } }),
  switchProvider: (provider, model, conversationId) => request("/provider/switch", { method: "POST", body: { provider, model, conversationId, confirm: true } }).catch((e) => { if (e.status === 409 && e.data?.preflight) return e.data; throw e; }),
  conversations: () => request("/conversations"),
  conversation: (id) => request(`/conversations/${id}`),
  renameConversation: (id, title) => request(`/conversations/${id}`, { method: "PATCH", body: { title } }),
  deleteConversation: (id) => request(`/conversations/${id}`, { method: "DELETE" }),
  deleteAllConversations: () => request("/conversations", { method: "DELETE" }),
  actions: () => request("/actions"),
  postAction: (type, description, status) => request("/actions", { method: "POST", body: { type, description, status } }),
  clearActions: () => request("/actions", { method: "DELETE" }),
  memory: () => request("/memory"),
  clearMemory: () => request("/memory", { method: "DELETE" }),
  resetFamiliarity: () => request("/familiarity/reset", { method: "POST" }),
};

// Plazos del chat. El primer byte puede tardar bastante si el servidor gratuito de Render estaba dormido (~1 min);
// una vez conectado, el servidor envía un latido cada pocos segundos, así que 45 s sin NADA significa conexión muerta.
const FIRST_BYTE_MS = 90_000;
const IDLE_MS = 45_000;
const failure = (message, code, extra = {}) => Object.assign(new Error(message), { code, ...extra });

// Despierta el servidor (Render se duerme tras ~15 min sin tráfico). No espera ni falla: es solo un empujón.
export const warmUp = () => { try { fetch(`${API_URL}/health`, { cache: "no-store" }).catch(() => {}); } catch { /* sin red */ } };

// Chat con respuestas progresivas (SSE sobre POST). Cancelable con AbortController.
// Errores con `code`: login_required · network (sin conexión / se cortó) · timeout (el servidor no responde).
export async function* streamChat(body, signal) {
  const headers = { "Content-Type": "application/json", ...(await authHeaders()) };
  if (!headers.Authorization) throw failure("Inicia sesión para usar Lyria AI.", "login_required");
  const ctl = new AbortController();
  const onAbort = () => ctl.abort();
  if (signal?.aborted) ctl.abort(); else signal?.addEventListener("abort", onAbort, { once: true });
  let timer = null; let timedOut = false;
  const arm = (ms) => { clearTimeout(timer); timer = setTimeout(() => { timedOut = true; ctl.abort(); }, ms); };
  const classify = (err) => {
    if (timedOut) return failure("El servidor no responde. Puede estar despertando: reintenta en unos segundos.", "timeout");
    if (signal?.aborted) return err;                                 // cancelación del usuario: se propaga tal cual (AbortError)
    return failure("Se interrumpió la conexión.", "network");
  };
  try {
    arm(FIRST_BYTE_MS);
    let res;
    try { res = await fetch(`${API_URL}/ai/chat`, { method: "POST", headers, body: JSON.stringify(body), signal: ctl.signal }); }
    catch (err) { throw classify(err); }
    if (!res.ok || !res.body) {
      const d = await res.json().catch(() => ({}));
      throw failure(d.error || `Error ${res.status}`, d.code, { status: res.status });
    }
    arm(IDLE_MS);
    let finished = false;
    try {
      for await (const ev of readSSE(res.body, () => arm(IDLE_MS))) {
        if (ev.event === "done" || ev.event === "error") finished = true;
        yield ev;
      }
    } catch (err) { throw classify(err); }
    // El stream terminó sin «done» ni «error»: el servidor se reinició o la red cortó la conexión. Antes se mostraba una respuesta vacía.
    if (!finished && !signal?.aborted) throw failure("Se interrumpió la conexión.", "network");
  } finally { clearTimeout(timer); signal?.removeEventListener("abort", onAbort); }
}

export const liveWsUrl = () => API_URL.replace(/^http/, "ws").replace(/\/?$/, "") + "/ai/live";
