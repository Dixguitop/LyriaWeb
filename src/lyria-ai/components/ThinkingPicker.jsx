import { useState, useEffect, useRef } from "react";
import { Zap, Gauge, Brain, ChevronUp, Check } from "lucide-react";

// Niveles de pensamiento. El servidor (Lyria-Server) los traduce al ajuste de cada modelo.
export const THINKING_LEVELS = [
  { id: "fast", label: "Rápido", desc: "Responde enseguida. Ideal para el día a día.", Icon: Zap },
  { id: "balanced", label: "Equilibrado", desc: "Piensa un poco antes de responder.", Icon: Gauge },
  { id: "deep", label: "Profundo", desc: "Se toma su tiempo para razonar. Puede tardar más de un minuto.", Icon: Brain },
];
export const thinkingMeta = (id) => THINKING_LEVELS.find((l) => l.id === id) || THINKING_LEVELS[0];

/** Selector compacto del chat: botón con el nivel actual + menú con las tres opciones. */
export default function ThinkingPicker({ value = "fast", onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const cur = thinkingMeta(value);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="ly-think" ref={ref}>
      <button type="button" className={`ly-think__btn ly-think__btn--${cur.id}`} onClick={() => setOpen((v) => !v)} disabled={disabled}
        aria-haspopup="listbox" aria-expanded={open} aria-label={`Nivel de pensamiento: ${cur.label}`} title="Nivel de pensamiento">
        <cur.Icon size={13} /> <span>{cur.label}</span> <ChevronUp size={12} className={open ? "" : "ly-think__chev"} />
      </button>
      {open && (
        <ul className="ly-think__menu" role="listbox" aria-label="Nivel de pensamiento">
          {THINKING_LEVELS.map(({ id, label, desc, Icon }) => (
            <li key={id}>
              <button type="button" role="option" aria-selected={id === value} className={`ly-think__opt ${id === value ? "is-on" : ""}`}
                onClick={() => { setOpen(false); if (id !== value) onChange?.(id); }}>
                <Icon size={16} />
                <span className="ly-think__txt"><b>{label}</b><small>{desc}</small></span>
                {id === value && <Check size={14} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
