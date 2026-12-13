import { useState } from "react";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import Toggle from "../../components/settings/Toggle.jsx";
import { useLyriaAI } from "../hooks/LyriaAIContext.js";

export function Banner({ kind = "info", children }) {
  const Icon = kind === "error" ? AlertCircle : CheckCircle2;
  const color = kind === "error" ? "#f87171" : kind === "ok" ? "#4ade80" : "var(--muted)";
  return <div className="ly-banner" style={{ color, borderColor: kind === "info" ? "var(--border)" : color }} role={kind === "error" ? "alert" : "status"}>{kind !== "info" && <Icon size={14} />}<span>{children}</span></div>;
}
export const Note = ({ children }) => <p className="text-[11px] mt-2 mb-3 leading-relaxed" style={{ color: "var(--muted)" }}>{children}</p>;
export const Section = ({ title, children }) => <section className="mb-5"><h3 className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: "var(--muted)" }}>{title}</h3>{children}</section>;

// Fila con interruptor y descripción opcional; admite estado "no disponible" sin perder la preferencia.
export function SwitchRow({ label, desc, on, onChange, disabled, reason }) {
  return (
    <div className="px-4 py-3 rounded-xl mb-2" style={{ background: "var(--surface)", border: "1px solid var(--border)", opacity: disabled ? 0.6 : 1 }}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        <div style={{ pointerEvents: disabled ? "none" : "auto" }}><Toggle on={on} onChange={onChange} /></div>
      </div>
      {desc && <p className="text-[11px] mt-1" style={{ color: "var(--muted)" }}>{desc}</p>}
      {reason && <p className="text-[11px] mt-1" style={{ color: "#fbbf24" }}>No disponible ahora: {reason}. Tu preferencia se conserva.</p>}
    </div>
  );
}

// Ejecuta una acción asíncrona con estado de carga/error.
export function useBusy() {
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(null);
  const run = async (fn, okMsg) => { setBusy(true); setMsg(null); try { const r = await fn(); if (okMsg) setMsg({ kind: "ok", text: okMsg }); return r; } catch (e) { setMsg({ kind: "error", text: e.message || "Error" }); return undefined; } finally { setBusy(false); } };
  return { busy, msg, run, setMsg };
}

export function LoginGate({ children }) {
  const ai = useLyriaAI();
  if (ai.user) return children;
  return <Banner kind="info">Inicia sesión para configurar Lyria AI: tus ajustes, memoria y claves se guardan en tu cuenta.</Banner>;
}
export const Spinner = () => <Loader2 size={14} className="ly-spin" />;
