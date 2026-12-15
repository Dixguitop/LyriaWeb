import { useEffect, useState } from "react";
import { Sparkles, Plug, SlidersHorizontal, Volume2, ShieldCheck, ListChecks, Trash2, KeyRound } from "lucide-react";
import DrawerScreen from "../../components/navigation/DrawerScreen.jsx";
import PreferenceRow from "../../components/settings/PreferenceRow.jsx";
import { useLyriaAI } from "../hooks/LyriaAIContext.js";
import { aiApi } from "../services/aiApi.js";
import { RESET_FAB_EVENT } from "../components/LyriaFab.jsx";
import { ttsSupported, speak } from "../services/voiceClient.js";
import ProviderSwitchDialog from "./ProviderSwitchDialog.jsx";
import { Banner, Note, Section, SwitchRow, useBusy, LoginGate, Spinner } from "./shared.jsx";
import { THINKING_LEVELS, thinkingMeta } from "../components/ThinkingPicker.jsx";

const Btn = ({ variant, small, className = "", ...p }) => <button className={`ly-btn ${variant === "ghost" ? "ly-btn--ghost" : ""} ${small ? "ly-btn--small" : ""} ${className}`} {...p} />;

// ───────────────────────── A. Asistente ─────────────────────────
export function LyriaAssistantScreen({ onBack, onClose }) {
  const ai = useLyriaAI(); const { busy, msg, run } = useBusy();
  const s = ai.settings; const set = (patch) => run(() => ai.updateSettings(patch));
  return (
    <DrawerScreen title="Asistente" icon={Sparkles} onBack={onBack} onClose={onClose}>
      <SwitchRow label="Activar Lyria AI" desc="Si la desactivas, el botón flotante desaparece por completo. Al volver a activarla recupera su configuración." on={s.enabled} onChange={(v) => set({ enabled: v })} />
      <SwitchRow label="Mostrar botón flotante" on={s.fabVisible} onChange={(v) => set({ fabVisible: v })} disabled={!s.enabled} />
      <SwitchRow label="Animaciones" desc="Flotación del botón y transiciones de expresión." on={s.animations} onChange={(v) => set({ animations: v })} />
      <SwitchRow label="Notificaciones visuales" desc="Permite que Lyria muestre pantallas especiales (por ejemplo, cuando hay un problema de conexión)." on={s.visualNotifications} onChange={(v) => set({ visualNotifications: v })} />
      <PreferenceRow label="Tamaño del personaje">
        {[["sm", "Pequeño"], ["md", "Normal"], ["lg", "Grande"]].map(([k, l]) => <Btn key={k} small variant={s.characterSize === k ? undefined : "ghost"} onClick={() => set({ characterSize: k })}>{l}</Btn>)}
      </PreferenceRow>
      {ai.user && (
        <div className="px-4 py-3 rounded-xl mb-2" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <span className="text-sm font-medium">Nivel de pensamiento</span>
          <div className="flex gap-1.5 flex-wrap mt-2">
            {THINKING_LEVELS.map(({ id, label, Icon }) => <Btn key={id} small variant={(ai.aiState?.settings?.thinking || "fast") === id ? undefined : "ghost"} onClick={() => set({ thinking: id })}><Icon size={13} />{label}</Btn>)}
          </div>
          <p className="text-[11px] mt-2" style={{ color: "var(--muted)" }}>{thinkingMeta(ai.aiState?.settings?.thinking).desc} También puedes cambiarlo desde el propio chat.</p>
        </div>
      )}
      <PreferenceRow label="Posición del botón"><Btn small variant="ghost" onClick={() => window.dispatchEvent(new Event(RESET_FAB_EVENT))}>Restablecer</Btn></PreferenceRow>
      {busy && <Spinner />}{msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
      {!ai.user && <Note>Sin sesión, estos ajustes se guardan solo en este dispositivo.</Note>}
    </DrawerScreen>
  );
}

// ───────────────────────── B. Capacidades ─────────────────────────
const CAPS = [
  ["text", "Conversación textual"], ["vision", "Análisis de imágenes"], ["attach", "Adjuntar imágenes"], ["navigation", "Navegación por la página"],
  ["search", "Búsqueda de obras"], ["openWork", "Apertura de fichas"], ["openChapter", "Apertura de capítulos"],
  ["library", "Gestión de biblioteca (siempre con confirmación)"], ["voice", "Conversación por voz"], ["spokenReplies", "Respuestas habladas"],
];
export function LyriaCapabilitiesScreen({ onBack, onClose }) {
  const ai = useLyriaAI(); const { msg, run } = useBusy();
  const caps = ai.aiState?.settings?.capabilities;
  return (
    <DrawerScreen title="Capacidades" icon={SlidersHorizontal} onBack={onBack} onClose={onClose}>
      <LoginGate>
        {!caps ? <Spinner /> : CAPS.map(([k, label]) => (
          <SwitchRow key={k} label={label} on={caps[k]} reason={caps[k] ? ai.unavailable[k] : undefined} onChange={(v) => run(() => ai.updateSettings({ capabilities: { [k]: v } }))} />
        ))}
        {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
        <Note>Cada interruptor es independiente. Si el proveedor activo no admite una función, se apaga solo mientras lo uses y tu preferencia no se pierde.</Note>
      </LoginGate>
    </DrawerScreen>
  );
}

// ───────────────────────── C. Proveedor de IA ─────────────────────────
export const PROVIDER_NOTICE = "Los proveedores externos tienen sus propias políticas, precios, límites y condiciones de privacidad. Cambiar de proveedor puede modificar la disponibilidad, velocidad y calidad de algunas funciones de Lyria AI. Revisa las condiciones del proveedor antes de utilizarlo.";

export function LyriaProviderScreen({ onBack, onClose }) {
  const ai = useLyriaAI(); const st = ai.aiState;
  const [dialog, setDialog] = useState(null);
  const [flash, setFlash] = useState(null);
  const { msg, run, busy } = useBusy();
  return (
    <DrawerScreen title="Proveedor de IA" icon={Plug} onBack={onBack} onClose={onClose}>
      <div className="ly-banner mb-3" role="note" style={{ borderColor: "#fbbf24", color: "var(--text)" }}><span>«{PROVIDER_NOTICE}»</span></div>
      <LoginGate>
        {!st ? <Spinner /> : (
          <>
            <Section title="Estado">
              <div className="px-4 py-3 rounded-xl text-sm" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                <p><b>{st.providers.find((p) => p.id === st.active.provider)?.label}</b> · <span className="break-all">{st.active.model}</span></p>
                <p className="text-xs mt-1" style={{ color: st.active.connected ? "#4ade80" : "#f87171" }}>{st.active.connected ? `Conectado · ${st.active.keySource === "user" ? "con tu clave" : "con la clave predeterminada"}` : "Sin clave disponible"}</p>
                {st.active.keySource === "default" && <p className="text-[11px] mt-1" style={{ color: "var(--muted)" }}>Uso hoy: {st.limits.usedToday}/{st.limits.defaultKeyPerDay} solicitudes con la clave del propietario.</p>}
                <div className="flex gap-2 mt-2 flex-wrap">
                  <Btn small variant="ghost" disabled={busy} onClick={() => run(async () => { const r = await aiApi.preflight(st.active.provider, st.active.model); setFlash(r.ok ? { kind: "ok", text: "Conexión correcta: clave y modelo funcionan." } : { kind: "error", text: r.problem?.message }); })}>{busy ? "Probando…" : "Probar conexión"}</Btn>
                  <Btn small variant="ghost" onClick={() => setDialog({ provider: "gemini", model: st.providers.find((p) => p.id === "gemini")?.defaultModel, useDefault: true })}>Utilizar proveedor predeterminado</Btn>
                </div>
                {flash && <Banner kind={flash.kind}>{flash.text}</Banner>}
              </div>
            </Section>

            <Section title="Proveedores disponibles">
              {st.providers.map((p) => <ProviderCard key={p.id} p={p} st={st} onSwitch={(model) => setDialog({ provider: p.id, model })} onChanged={ai.refreshState} />)}
            </Section>
            {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
          </>
        )}
      </LoginGate>
      {dialog && st && (
        <ProviderSwitchDialog aiState={st} toProvider={dialog.provider} toModel={dialog.model} onClose={() => setDialog(null)}
          onDone={async () => { if (dialog.useDefault) await aiApi.setKeyMode(dialog.provider, "default").catch(() => {}); await ai.refreshState(); }} />
      )}
    </DrawerScreen>
  );
}

function ProviderCard({ p, st, onSwitch, onChanged }) {
  const active = st.active.provider === p.id;
  const [open, setOpen] = useState(false);
  const [models, setModels] = useState(null); const [model, setModel] = useState(p.selectedModel);
  const [key, setKey] = useState(""); const { busy, msg, run, setMsg } = useBusy();
  const k = p.keys;
  useEffect(() => { if (open && !models) aiApi.models(p.id).then((r) => setModels(r.models)).catch(() => setModels([])); }, [open]);   // eslint-disable-line react-hooks/exhaustive-deps
  const saveKey = () => run(async () => { const r = await aiApi.saveKey(p.id, key.trim()); setKey(""); await onChanged(); setMsg({ kind: "ok", text: `Clave guardada (${r.masked}). ${r.notice}` }); });
  return (
    <div className="px-4 py-3 rounded-xl mb-2" style={{ background: "var(--surface)", border: `1px solid ${active ? "var(--accent)" : "var(--border)"}` }}>
      <div className="flex items-center justify-between gap-2">
        <div><b className="text-sm">{p.label}</b>{active && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded" style={{ background: "var(--accent)", color: "#fff" }}>ACTIVO</span>}
          <p className="text-[11px] break-all" style={{ color: "var(--muted)" }}>Modelo: {p.selectedModel} · {k.hasOwnKey ? `tu clave ${k.masked}` : k.defaultAvailable ? "clave predeterminada disponible" : "requiere tu API key"}</p></div>
        {!active && <Btn small onClick={() => onSwitch(p.selectedModel)}>Seleccionar</Btn>}
      </div>
      <button className="text-xs underline mt-2" style={{ color: "var(--muted)" }} onClick={() => setOpen(!open)}>{open ? "Ocultar opciones" : "Modelo y API key"}</button>
      {open && (
        <div className="mt-2 space-y-3">
          <div>
            <label className="text-xs font-semibold">Modelo</label>
            <div className="flex gap-2 mt-1"><select className="ly-field" value={model} onChange={(e) => setModel(e.target.value)}>{[...new Set([p.selectedModel, p.defaultModel, ...(models || []).map((m) => m.id)])].map((id) => <option key={id} value={id}>{id}</option>)}</select>
              <Btn small disabled={model === p.selectedModel && active} onClick={() => onSwitch(model)}>{active ? "Cambiar" : "Usar"}</Btn></div>
            {models === null && <p className="text-[11px] mt-1" style={{ color: "var(--muted)" }}>Cargando modelos…</p>}
          </div>
          <div>
            <label className="text-xs font-semibold flex items-center gap-1"><KeyRound size={12} /> API key propia</label>
            {k.hasOwnKey && <p className="text-xs mt-1">Guardada: <code>{k.masked}</code></p>}
            <input className="ly-field mt-1" type="password" autoComplete="off" spellCheck={false} placeholder={k.hasOwnKey ? "Pega una clave nueva para reemplazarla" : "Pega tu API key"} value={key} onChange={(e) => setKey(e.target.value)} />
            <div className="flex gap-2 mt-2 flex-wrap">
              <Btn small variant="ghost" disabled={busy || key.length < 12} onClick={() => run(async () => { await aiApi.validateKey(p.id, key.trim()); setMsg({ kind: "ok", text: "La clave es válida." }); })}>Validar</Btn>
              <Btn small disabled={busy || key.length < 12} onClick={saveKey}>{k.hasOwnKey ? "Cambiar clave" : "Guardar clave"}</Btn>
              {k.hasOwnKey && <Btn small variant="ghost" disabled={busy} onClick={() => run(async () => { await aiApi.deleteKey(p.id); await onChanged(); setMsg({ kind: "ok", text: "Clave eliminada." }); })}><Trash2 size={12} /> Eliminar</Btn>}
            </div>
            {k.hasOwnKey && k.defaultAvailable && <div className="mt-2"><SwitchRow label="Usar la clave predeterminada del propietario" desc="Tu clave se conserva guardada, pero no se usa mientras esté activo." on={p.keyMode === "default"} onChange={(v) => run(async () => { await aiApi.setKeyMode(p.id, v ? "default" : "auto"); await onChanged(); })} /></div>}
            {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
            <Note>Tu clave se envía una vez al servidor, que la valida y la guarda cifrada (AES-256-GCM). No se guarda en tu navegador y nunca se vuelve a mostrar completa. Si usas tu clave, tus solicitudes se envían a {p.label} y quedan sujetas a sus políticas de privacidad y cuotas; no se puede garantizar privacidad absoluta.</Note>
          </div>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── D. Voz ─────────────────────────
const GEMINI_VOICES = ["Kore", "Puck", "Charon", "Fenrir", "Leda", "Orus", "Aoede", "Zephyr"];
export function LyriaVoiceScreen({ onBack, onClose }) {
  const ai = useLyriaAI(); const { msg, run } = useBusy();
  const caps = ai.aiState?.settings?.capabilities; const v = ai.aiState?.settings?.voice;
  const [voices, setVoices] = useState([]);
  useEffect(() => { if (!ttsSupported()) return; const load = () => setVoices(window.speechSynthesis.getVoices()); load(); window.speechSynthesis.addEventListener?.("voiceschanged", load); return () => window.speechSynthesis.removeEventListener?.("voiceschanged", load); }, []);
  const sorted = [...voices].sort((a, b) => (b.lang.startsWith("es") ? 1 : 0) - (a.lang.startsWith("es") ? 1 : 0) || a.name.localeCompare(b.name));
  const patch = (p) => run(() => ai.updateSettings(p));
  return (
    <DrawerScreen title="Voz" icon={Volume2} onBack={onBack} onClose={onClose}>
      <LoginGate>
        {!caps ? <Spinner /> : (<>
          <SwitchRow label="Conversación por voz" desc="Habla con Lyria en tiempo real (Gemini Live). El micrófono solo se activa cuando tú lo pulsas." on={caps.voice} reason={caps.voice ? ai.unavailable.voice : undefined} onChange={(x) => patch({ capabilities: { voice: x } })} />
          <SwitchRow label="Respuestas habladas" desc="Lee en voz alta las respuestas del chat de texto (voz de tu navegador)." on={caps.spokenReplies} disabled={!ttsSupported()} reason={!ttsSupported() ? "tu navegador no admite síntesis de voz" : undefined} onChange={(x) => patch({ capabilities: { spokenReplies: x } })} />
          <SwitchRow label="Permitir interrumpir a Lyria" desc="Si hablas mientras responde, se detiene para escucharte." on={v.interruption} onChange={(x) => patch({ voice: { interruption: x } })} />
          <PreferenceRow label="Voz de Gemini Live">
            <select className="ly-field" value={v.geminiVoice} onChange={(e) => patch({ voice: { geminiVoice: e.target.value } })}>{GEMINI_VOICES.map((n) => <option key={n}>{n}</option>)}</select>
          </PreferenceRow>
          {ttsSupported() && <>
            <PreferenceRow label="Voz del navegador">
              <select className="ly-field" value={v.ttsVoiceURI || ""} onChange={(e) => patch({ voice: { ttsVoiceURI: e.target.value || null } })}><option value="">Predeterminada</option>{sorted.map((x) => <option key={x.voiceURI} value={x.voiceURI}>{x.name} ({x.lang})</option>)}</select>
            </PreferenceRow>
            <PreferenceRow label={`Velocidad: ${v.rate.toFixed(1)}×`}>
              <input type="range" min="0.5" max="2" step="0.1" value={v.rate} onChange={(e) => patch({ voice: { rate: Number(e.target.value) } })} />
              <Btn small variant="ghost" onClick={() => speak("Hola, soy Lyria.", { voiceURI: v.ttsVoiceURI, rate: v.rate })}>Probar</Btn>
            </PreferenceRow>
          </>}
          {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
          <Note>La velocidad se aplica a las respuestas habladas del navegador. Gemini Live no permite ajustarla.</Note>
        </>)}
      </LoginGate>
    </DrawerScreen>
  );
}

// ───────────────────────── E. Privacidad ─────────────────────────
const PERMS = [
  ["Buscar obras y consultar fichas", "Directo si está activado"], ["Abrir fichas y capítulos", "Directo si está activado"], ["Navegar por las secciones de la página", "Directo si está activado"],
  ["Añadir/quitar favoritos y cambiar estados de lectura", "Siempre pide tu confirmación"], ["Guardar una preferencia tuya", "Solo si la dijiste explícitamente"], ["Ejecutar código o consultas libres", "Nunca"],
];
function ConfirmButton({ label, confirmLabel, onConfirm, busy }) {
  const [ask, setAsk] = useState(false);
  return ask ? <span className="flex gap-1.5 items-center text-xs">{confirmLabel}<Btn small disabled={busy} onClick={async () => { await onConfirm(); setAsk(false); }}>Sí</Btn><Btn small variant="ghost" onClick={() => setAsk(false)}>No</Btn></span> : <Btn small variant="ghost" onClick={() => setAsk(true)}>{label}</Btn>;
}
export function LyriaPrivacyScreen({ onBack, onClose, setView }) {
  const ai = useLyriaAI(); const { busy, msg, run } = useBusy();
  const prov = ai.aiState?.providers?.find((p) => p.id === ai.aiState.active.provider);
  return (
    <DrawerScreen title="Privacidad" icon={ShieldCheck} onBack={onBack} onClose={onClose}>
      <Section title="Cómo se procesan tus datos">
        <p className="text-xs leading-relaxed mb-2">Tus mensajes (y el contexto reciente de la conversación) se envían al proveedor de IA activo{prov ? <> — <b>{prov.label}</b></> : ""} para generar las respuestas. {prov?.dataNotice}</p>
        <p className="text-xs leading-relaxed mb-2"><b>Imágenes:</b> las que adjuntes se reducen en tu dispositivo, se envían al proveedor para analizarlas y Lyria <b>no las guarda</b> (solo se recuerda cuántas enviaste y, unos minutos, se mantienen en memoria del servidor por si pides volver a mirarlas).</p>
        <p className="text-xs leading-relaxed mb-2"><b>Voz:</b> el audio se transmite en tiempo real al servicio de voz del proveedor; Lyria guarda solo la transcripción.</p>
        <p className="text-xs leading-relaxed">No se puede prometer privacidad absoluta: el proveedor aplica sus propias políticas{prov && <>. <a className="underline" href={prov.privacyUrl} target="_blank" rel="noopener noreferrer">Ver política de {prov.label}</a></>}.</p>
      </Section>
      <LoginGate>
        <Section title="Gestión de tu API key"><Btn small variant="ghost" onClick={() => setView("lyriaProvider")}>Abrir Proveedor de IA</Btn></Section>
        <Section title="Permisos de Lyria">
          <div className="rounded-xl overflow-hidden mb-2" style={{ border: "1px solid var(--border)" }}>
            {PERMS.map(([a, b]) => <div key={a} className="flex justify-between gap-3 px-3 py-2 text-xs" style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}><span>{a}</span><b className="text-right flex-shrink-0">{b}</b></div>)}
          </div>
          <SwitchRow label="Pedir confirmación también al navegar y abrir" desc="Lyria preguntará antes de mover la página." on={Boolean(ai.aiState?.settings?.permissions?.confirmLowRisk)} onChange={(v) => run(() => ai.updateSettings({ permissions: { confirmLowRisk: v } }))} />
          <Note>Estos permisos los comprueba el servidor en cada acción; el modelo no puede saltárselos.</Note>
        </Section>
        <Section title="Tus datos">
          <PreferenceRow label="Eliminar todas las conversaciones"><ConfirmButton label="Eliminar" confirmLabel="¿Seguro?" busy={busy} onConfirm={() => run(() => aiApi.deleteAllConversations(), "Conversaciones eliminadas.")} /></PreferenceRow>
          <PreferenceRow label="Borrar lo que Lyria recuerda de ti"><ConfirmButton label="Borrar" confirmLabel="¿Seguro?" busy={busy} onConfirm={() => run(() => aiApi.clearMemory(), "Memoria borrada.")} /></PreferenceRow>
          <PreferenceRow label="Restablecer familiaridad"><ConfirmButton label="Restablecer" confirmLabel="Lyria te tratará como al principio. ¿Seguro?" busy={busy} onConfirm={() => run(async () => { await aiApi.resetFamiliarity(); await ai.refreshState(); }, "Familiaridad restablecida.")} /></PreferenceRow>
          <PreferenceRow label="Historial de acciones"><Btn small variant="ghost" onClick={() => setView("lyriaActions")}>Ver / eliminar</Btn></PreferenceRow>
          {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
        </Section>
      </LoginGate>
    </DrawerScreen>
  );
}

// ───────────────────────── Historial de acciones ─────────────────────────
const TYPE_LABEL = { search: "Búsqueda", work_found: "Obra encontrada", work_opened: "Ficha abierta", chapter_opened: "Capítulo abierto", navigation: "Navegación", confirmation_requested: "Pidió confirmación", confirmation_result: "Confirmación", tool_error: "Error de herramienta", preference_saved: "Preferencia" };
export function LyriaActionsScreen({ onBack, onClose }) {
  const ai = useLyriaAI(); const [rows, setRows] = useState(null); const { busy, msg, run } = useBusy();
  const load = () => aiApi.actions().then((r) => setRows(r.actions)).catch(() => setRows([]));
  useEffect(() => { if (ai.user) load(); }, [ai.user]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <DrawerScreen title="Historial de acciones" icon={ListChecks} onBack={onBack} onClose={onClose}>
      <LoginGate>
        {rows === null ? <Spinner /> : !rows.length ? <Note>Lyria aún no ha realizado acciones.</Note> : (
          <>
            <div className="mb-2"><ConfirmButton label="Eliminar historial" confirmLabel="¿Eliminar todo?" busy={busy} onConfirm={() => run(async () => { await aiApi.clearActions(); await load(); }, "Historial eliminado.")} /></div>
            {rows.map((a) => (
              <div key={a.id} className="px-3 py-2 rounded-lg mb-1.5 text-xs" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                <div className="flex justify-between gap-2"><b>{TYPE_LABEL[a.type] || a.type}</b><span style={{ color: "var(--muted)" }}>{new Date(a.createdAt).toLocaleString()}</span></div>
                <p>{a.description}{a.status && a.status !== "ok" && <em style={{ color: a.status === "error" || a.status === "blocked" ? "#f87171" : "var(--muted)" }}> · {({ error: "error", blocked: "bloqueado", pending: "pendiente", rejected: "rechazado" })[a.status] || a.status}</em>}</p>
              </div>
            ))}
          </>
        )}
        {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
      </LoginGate>
    </DrawerScreen>
  );
}
