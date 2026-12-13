import { useEffect, useRef, useState } from "react";
import { Mic, Square, Hand, Loader2 } from "lucide-react";
import { startVoice } from "../services/voiceClient.js";
import { useLyriaAI } from "../hooks/LyriaAIContext.js";

const LABEL = { connecting: "Conectando…", listening: "Te escucho", speaking: "Lyria habla", thinking: "Pensando…", ready: "Listo", closed: "Finalizada" };

/** Sesión de voz bidireccional. El micrófono solo se activa al montar este panel (acción explícita del usuario) y se libera al cerrarlo. */
export default function VoicePanel({ onClose, onTranscript, onCards }) {
  const ai = useLyriaAI();
  const [status, setStatus] = useState("connecting");
  const [error, setError] = useState(null);
  const [level, setLevel] = useState(0);
  const [live, setLive] = useState({ user: "", assistant: "" });
  const ctl = useRef(null);
  const aiRef = useRef(ai); aiRef.current = ai;

  useEffect(() => {
    let dead = false;
    startVoice({
      clientContext: ai.clientContext,
      handlers: {
        onStatus: (s) => { if (dead) return; setStatus(s); const A = aiRef.current; if (s === "listening") A.hold("voice", "listening"); else if (s === "thinking") A.hold("voice", "working"); else if (s === "speaking") A.release("voice"); else if (s === "closed") A.release("voice"); },
        onLevel: (l) => !dead && setLevel(l),
        onError: (m) => !dead && setError(m),
        onEvent: (m) => {
          if (dead) return;
          if (m.type === "transcript") setLive((p) => ({ ...p, [m.role]: (p[m.role] + m.text).slice(-400) }));
          else if (m.type === "cards") onCards?.(m.items);
          else if (m.type === "ui_action") { if (m.action.requiresConfirmation) onTranscript?.({ role: "assistant", text: "", confirms: [{ key: `v${Date.now()}`, action: m.action, status: "pending" }] }); else aiRef.current.executeAction(m.action); }
          else if (m.type === "visual") aiRef.current.flash(m.visual);
        },
      },
    }).then((c) => { if (dead) c.stop(); else ctl.current = c; }).catch((e) => { if (!dead) { setError(e.message); setStatus("closed"); } });
    return () => { dead = true; ctl.current?.stop(); aiRef.current.release("voice"); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  // Al terminar un turno, las transcripciones pasan al historial del chat.
  useEffect(() => { if (status === "listening" && (live.user || live.assistant)) { if (live.user) onTranscript?.({ role: "user", text: live.user, via: "voice" }); if (live.assistant) onTranscript?.({ role: "assistant", text: live.assistant, via: "voice" }); setLive({ user: "", assistant: "" }); } }, [status]);   // eslint-disable-line react-hooks/exhaustive-deps

  const canInterrupt = ai.settings.voice?.interruption !== false;
  return (
    <div className="ly-voice" role="region" aria-label="Conversación por voz">
      <div className={`ly-voice__orb ly-voice__orb--${status}`} style={{ "--lvl": level }}>
        {status === "connecting" ? <Loader2 size={22} className="ly-spin" /> : <Mic size={22} />}
      </div>
      <p className="ly-voice__status" aria-live="polite">{error || LABEL[status] || status}</p>
      {(live.user || live.assistant) && (
        <div className="ly-voice__tx">
          {live.user && <p><b>Tú:</b> {live.user}</p>}
          {live.assistant && <p><b>Lyria:</b> {live.assistant}</p>}
        </div>
      )}
      <div className="ly-voice__actions">
        {status === "speaking" && canInterrupt && <button className="ly-btn ly-btn--ghost" onClick={() => ctl.current?.interrupt()}><Hand size={14} /> Interrumpir</button>}
        <button className="ly-btn" onClick={onClose}><Square size={13} /> Finalizar</button>
      </div>
    </div>
  );
}
