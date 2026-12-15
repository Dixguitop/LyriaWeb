import { useState, useEffect, useRef, useCallback } from "react";
import { X, Minus, Send, Square, Paperclip, Mic, Plus, History, Moon, RotateCw, Trash2, Copy, BookOpen, Lightbulb, ImageIcon, LogIn, ChevronLeft } from "lucide-react";
import LyriaPortrait from "./LyriaPortrait.jsx";
import WorkCard from "./WorkCard.jsx";
import ConfirmCard from "./ConfirmCard.jsx";
import VoicePanel from "./VoicePanel.jsx";
import ThinkingPicker, { thinkingMeta } from "./ThinkingPicker.jsx";
import { useLyriaAI } from "../hooks/LyriaAIContext.js";
import { useChat } from "../hooks/useChat.js";
import { warmUp } from "../services/aiApi.js";
import { validateImageFile, prepareImage, MAX_IMAGES } from "../services/attachments.js";

const STATUS_LABEL = { idle: "Lista", greeting: "Saludando", thinking: "Pensando…", listening: "Escuchando…", working: "Trabajando…", celebrating: "¡Celebrando!", success: "Hecho", confused: "Confundida", apologizing: "Disculpándose", sleeping: "Descansando", worried: "Preocupada", reading: "Leyendo", explaining: "Explicando" };
const TUTORIAL = `Puedo ayudarte con esto:
• Buscar obras en el catálogo y mostrarte su ficha con portada.
• Abrir una obra o un capítulo concreto.
• Llevarte a Inicio, Catálogo, Búsqueda, Biblioteca, Favoritos, Historial, Calendario, Perfil o Ajustes.
• Analizar una imagen (una portada, un personaje) e intentar encontrarla en el catálogo.
• Hablar contigo por voz si lo activas.

Todo lo que cambie tu cuenta (favoritos, estados de lectura) te lo pregunto antes. Puedes elegir qué puedo hacer en Ajustes → Lyria AI → Capacidades, y ver lo que hice en «Historial de acciones».`;

// Segundos transcurridos mientras Lyria trabaja (0 si está libre): da feedback real en las respuestas largas.
function useElapsed(active) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (!active) { setSec(0); return undefined; }
    const t0 = Date.now(); setSec(0);
    const id = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, [active]);
  return sec;
}

export default function LyriaChat({ onBusyChange }) {
  const ai = useLyriaAI();
  const chat = useChat(ai);
  const [input, setInput] = useState("");
  const [images, setImages] = useState([]);
  const [attachError, setAttachError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [showList, setShowList] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [greeted, setGreeted] = useState(false);
  const scroller = useRef(null); const fileRef = useRef(null); const taRef = useRef(null);
  const caps = ai.capabilities || {};
  const { open } = { open: ai.chatOpen };
  const elapsed = useElapsed(chat.busy);
  const thinking = ai.aiState?.settings?.thinking || "fast";

  useEffect(() => { onBusyChange?.(chat.busy); }, [chat.busy, onBusyChange]);
  useEffect(() => { if (open && ai.user) warmUp(); }, [open, ai.user]);   // despierta el servidor gratuito antes del primer mensaje
  useEffect(() => { if (open && !greeted && !chat.messages.length) { ai.flash("greeting"); setGreeted(true); } if (!open) setShowList(false); }, [open]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight; }, [chat.messages, open]);
  useEffect(() => { if (showList) chat.refreshConversations(); }, [showList]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!ai.user) chat.newConversation(); }, [ai.user]);   // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = useCallback(async (files) => {
    setAttachError(null);
    for (const file of Array.from(files)) {
      const err = validateImageFile(file, images.length);
      if (err) { setAttachError(err); break; }
      setUploading(true);
      try { const img = await prepareImage(file); setImages((l) => (l.length < MAX_IMAGES ? [...l, img] : l)); }
      catch (e) { setAttachError(e.message || "No se pudo procesar la imagen."); }
      finally { setUploading(false); }
    }
  }, [images.length]);

  const submit = useCallback(() => {
    if (chat.busy || (!input.trim() && !images.length)) return;
    chat.send(input, images); setInput(""); setImages([]); setAttachError(null);
    requestAnimationFrame(() => { if (taRef.current) taRef.current.style.height = "auto"; });
  }, [chat, input, images]);

  if (!ai.enabled || !ai.settings.fabVisible && !open) return null;
  const canText = caps.text !== false;
  const stateLabel = voiceOn ? "En conversación por voz" : (STATUS_LABEL[ai.visual] || "Lista") + (chat.busy && elapsed >= 4 ? ` ${elapsed} s` : "");
  const lastAssistant = [...chat.messages].reverse().find((m) => m.role === "assistant");

  return (
    <div className={`ly-chat ${open ? "ly-chat--open" : ""}`} aria-hidden={!open} role="dialog" aria-label="Chat con Lyria"
      onDragOver={(e) => { if (caps.attach && e.dataTransfer?.types?.includes("Files")) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); if (caps.attach && e.dataTransfer.files?.length) addFiles(e.dataTransfer.files); }}>
      <header className="ly-chat__head">
        <LyriaPortrait state="idle" round className="ly-chat__avatar" />
        <div className="ly-chat__title"><b>Lyria</b><span className={`ly-chat__status ly-chat__status--${ai.visual}`} aria-live="polite">{stateLabel}</span></div>
        <button className="ly-icon" onClick={() => setShowList((v) => !v)} aria-label="Conversaciones" title="Conversaciones"><History size={17} /></button>
        <button className="ly-icon" onClick={() => { chat.newConversation(); setVoiceOn(false); }} aria-label="Nueva conversación" title="Nueva conversación"><Plus size={17} /></button>
        <button className="ly-icon" onClick={() => ai.showSpecial("sleeping")} aria-label="Modo descanso" title="Modo descanso"><Moon size={17} /></button>
        <button className="ly-icon" onClick={() => ai.setChatOpen(false)} aria-label="Minimizar" title="Minimizar"><Minus size={17} /></button>
        <button className="ly-icon" onClick={() => { chat.cancel(); ai.setChatOpen(false); }} aria-label="Cerrar" title="Cerrar"><X size={17} /></button>
      </header>

      <div className="ly-chat__stage" aria-hidden="true"><div className="ly-chat__stageglow" /><LyriaPortrait state={ai.visual} animate={ai.settings.animations} className="ly-chat__stageimg" /></div>

      {showList ? (
        <ConversationList chat={chat} onPick={async (id) => { await chat.loadConversation(id); setShowList(false); }} onBack={() => setShowList(false)} />
      ) : (
        <>
          <div className="ly-chat__scroll" ref={scroller}>
            {!ai.user ? (
              <div className="ly-empty"><p>Para hablar con Lyria necesitas iniciar sesión: así recuerda tu conversación y tus preferencias.</p><button className="ly-btn" onClick={() => ai.onLoginRequest?.()}><LogIn size={15} /> Iniciar sesión</button></div>
            ) : !chat.messages.length ? (
              <div className="ly-empty">
                <p>{ai.stateError ? "No pude cargar mi configuración. Reintenta en un momento." : "Soy Lyria. Dime qué buscas."}</p>
                <button className="ly-btn ly-btn--ghost" onClick={() => ai.showSpecial("explaining", { text: TUTORIAL })}><Lightbulb size={15} /> ¿Qué puedo hacer?</button>
                {Object.keys(ai.unavailable || {}).length > 0 && ai.aiState && <p className="ly-note">Con {ai.aiState.active.provider === "openai" ? "OpenAI" : "este proveedor"} algunas funciones no están disponibles: {[...new Set(Object.values(ai.unavailable))].join("; ")}.</p>}
              </div>
            ) : null}
            {chat.messages.map((m, i) => <Bubble key={m.key} m={m} last={m === lastAssistant} chat={chat} ai={ai} elapsed={elapsed} />)}
          </div>

          {voiceOn && (
            <VoicePanel onClose={() => setVoiceOn(false)}
              onTranscript={(t) => chat.appendLocal(t)}
              onCards={(items) => chat.appendLocal({ role: "assistant", text: "", cards: items })} />
          )}

          <div className="ly-composer">
            {dragOver && <div className="ly-drop"><ImageIcon size={22} /> Suelta la imagen aquí</div>}
            {images.length > 0 && (
              <div className="ly-thumbs">
                {images.map((im, i) => (
                  <div className="ly-thumb" key={i}><img src={im.preview} alt={`Adjunto ${i + 1}`} /><button onClick={() => setImages((l) => l.filter((_, j) => j !== i))} aria-label="Quitar imagen"><X size={12} /></button></div>
                ))}
              </div>
            )}
            {uploading && <p className="ly-note">Procesando imagen…</p>}
            {attachError && <p className="ly-error" role="alert">{attachError}</p>}
            {images.length > 0 && <p className="ly-note">Las imágenes se envían a {ai.aiState?.providers?.find((p) => p.id === ai.aiState.active.provider)?.label || "tu proveedor de IA"} para analizarlas; Lyria no las guarda.</p>}
            {ai.user && canText && (
              <div className="ly-composer__tools">
                <ThinkingPicker value={thinking} disabled={chat.busy} onChange={(v) => ai.updateSettings({ thinking: v }).catch(() => {})} />
                {chat.busy && elapsed >= 4 && <span className="ly-note">{thinkingMeta(thinking).label} · {elapsed} s</span>}
              </div>
            )}
            <div className="ly-composer__row">
              {caps.attach && <>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
                <button className="ly-icon" onClick={() => fileRef.current?.click()} aria-label="Adjuntar imagen" title="Adjuntar imagen" disabled={chat.busy}><Paperclip size={18} /></button>
              </>}
              <textarea ref={taRef} className="ly-input" rows={1} value={input} maxLength={ai.aiState?.limits?.messageChars || 4000} disabled={!ai.user || !canText}
                placeholder={!canText ? "La conversación de texto está desactivada" : "Escribe a Lyria…"}
                onChange={(e) => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(120, e.target.scrollHeight) + "px"; }}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
              {caps.voice && !voiceOn && <button className="ly-icon" onClick={() => setVoiceOn(true)} aria-label="Hablar con Lyria por voz" title="Voz" disabled={chat.busy}><Mic size={18} /></button>}
              {chat.busy
                ? <button className="ly-send ly-send--stop" onClick={chat.cancel} aria-label="Detener generación"><Square size={16} /></button>
                : <button className="ly-send" onClick={submit} disabled={!ai.user || (!input.trim() && !images.length)} aria-label="Enviar"><Send size={17} /></button>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Bubble({ m, last, chat, ai, elapsed = 0 }) {
  if (m.role === "event") return <div className="ly-event">{m.text}</div>;
  const mine = m.role === "user";
  const typing = m.status === "streaming" && !m.text;
  return (
    <div className={`ly-msg ly-msg--${mine ? "me" : "bot"}`}>
      <div className="ly-bubble">
        {m.previews?.length > 0 && <div className="ly-thumbs ly-thumbs--sent">{m.previews.map((p, i) => <img key={i} src={p} alt="Imagen adjunta" />)}</div>}
        {typing ? <><span className="ly-typing" aria-label="Lyria está escribiendo"><i /><i /><i /></span>{last && elapsed >= 15 && <span className="ly-wait">Está tardando más de lo normal… {elapsed >= 40 ? "el servidor puede estar despertando." : "sigue trabajando."}</span>}</> : m.text && <span className="ly-text">{m.text}</span>}
        {m.via === "voice" && <span className="ly-via">voz</span>}
        {m.status === "cancelled" && <em className="ly-note"> (generación cancelada)</em>}
      </div>
      {m.tools?.filter((t) => t.status === "running").map((t, i) => <span key={i} className="ly-chip ly-chip--run">{TOOL_LABEL[t.name] || t.name}…</span>)}
      {m.cards?.length > 0 && <div className="ly-cards">{m.cards.map((c) => <WorkCard key={c.id} card={c} />)}</div>}
      {m.confirms?.map((c) => <ConfirmCard key={c.key} item={c} onResolve={(ok) => chat.resolveConfirm(m.key, c.key, ok)} />)}
      {m.notice && <p className="ly-error">{m.notice}</p>}
      {m.status === "error" && m.error && (
        <div className="ly-errbox" role="alert"><p>{m.error.message}{m.error.retryAfter ? ` (reintenta en ${m.error.retryAfter} s)` : ""}</p>{m.error.retryable && last && <button className="ly-btn ly-btn--small" onClick={chat.retry}><RotateCw size={13} /> Reintentar</button>}</div>
      )}
      {!mine && m.status === "done" && m.text && (
        <div className="ly-tools">
          <button className="ly-mini" onClick={() => navigator.clipboard?.writeText(m.text)} aria-label="Copiar"><Copy size={12} /></button>
          {m.cards?.length > 0 && <button className="ly-mini" onClick={() => ai.showSpecial("reading", { message: m.cards[0]?.title, text: m.text })}><BookOpen size={12} /> Modo lectura</button>}
          {m.text.length > 260 && <button className="ly-mini" onClick={() => ai.showSpecial("explaining", { text: m.text })}><Lightbulb size={12} /> Modo explicación</button>}
        </div>
      )}
    </div>
  );
}
const TOOL_LABEL = { search_catalog: "Buscando en el catálogo", get_work_details: "Leyendo la ficha", open_work: "Abriendo la obra", open_chapter: "Abriendo el capítulo", navigate_to_section: "Navegando", analyze_image: "Mirando la imagen", save_preference: "Anotando", set_favorite: "Preparando favorito", set_reading_status: "Preparando estado" };

function ConversationList({ chat, onPick, onBack }) {
  const [confirmAll, setConfirmAll] = useState(false);
  return (
    <div className="ly-list">
      <div className="ly-list__head"><button className="ly-icon" onClick={onBack} aria-label="Volver"><ChevronLeft size={18} /></button><b>Conversaciones</b>
        {chat.conversations.length > 0 && (confirmAll
          ? <span className="ly-list__confirm">¿Borrar todas? <button className="ly-btn ly-btn--small" onClick={async () => { await chat.deleteAll(); setConfirmAll(false); }}>Sí</button><button className="ly-btn ly-btn--ghost ly-btn--small" onClick={() => setConfirmAll(false)}>No</button></span>
          : <button className="ly-icon" onClick={() => setConfirmAll(true)} aria-label="Eliminar todas"><Trash2 size={16} /></button>)}
      </div>
      <div className="ly-list__items">
        {chat.loadingList && <p className="ly-note">Cargando…</p>}
        {!chat.loadingList && !chat.conversations.length && <p className="ly-note">Aún no hay conversaciones guardadas.</p>}
        {chat.conversations.map((c) => (
          <div key={c.id} className={`ly-list__item ${c.id === chat.conversationId ? "is-current" : ""}`}>
            <button className="ly-list__open" onClick={() => onPick(c.id)}><span>{c.title}</span><small>{new Date(c.updatedAt).toLocaleString()}</small></button>
            <button className="ly-icon" onClick={() => chat.deleteConversation(c.id)} aria-label={`Eliminar ${c.title}`}><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
