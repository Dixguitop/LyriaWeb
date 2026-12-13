import { useEffect, useRef } from "react";
import { X, MessageCircle, RotateCw, Settings } from "lucide-react";
import { resolveState } from "../assets/registry.js";

const COPY = {
  sleeping: { title: "Modo descanso", message: "Lyria está descansando. Vuelve cuando quieras; no pasa nada si me tomo un respiro." },
  worried: { title: "Algo no va bien", message: "No he podido completar lo que pedías." },
  reading: { title: "Leyendo", message: "Estoy repasando la información de la obra." },
  explaining: { title: "Cómo funciona Lyria", message: "" },
};

/**
 * Vista especial a pantalla completa (durmiendo / preocupada / leyendo / explicando).
 * Fondo negro y carmesí, ilustración grande con object-fit: contain (sin recortes), altura dinámica (dvh) y áreas seguras.
 * Se cierra con el botón, con Escape o tocando el fondo; nunca bloquea la navegación.
 */
export default function SpecialScreen({ kind, message, text, onClose, onRetry, onSettings }) {
  const img = resolveState(kind);
  const copy = COPY[kind] || COPY.reading;
  const closeRef = useRef(null);
  useEffect(() => { closeRef.current?.focus(); const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className={`ly-special ly-special--${kind}`} role="dialog" aria-modal="true" aria-label={copy.title}>
      <div className="ly-special__bg" aria-hidden="true" onClick={onClose} />
      <div className="ly-special__petals" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ "--i": i }} />)}</div>
      <button ref={closeRef} className="ly-special__close" onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
      <div className="ly-special__art">
        <img src={img.src} width={img.w} height={img.h} alt="" draggable={false} decoding="async" />
      </div>
      <div className="ly-special__panel">
        <h2>{copy.title}</h2>
        {(message || copy.message) && <p>{message || copy.message}</p>}
        {text && <div className="ly-special__text">{text}</div>}
        <div className="ly-special__actions">
          {onRetry && <button className="ly-btn" onClick={onRetry}><RotateCw size={15} /> Reintentar</button>}
          {onSettings && <button className="ly-btn ly-btn--ghost" onClick={onSettings}><Settings size={15} /> Ajustes</button>}
          <button className="ly-btn ly-btn--ghost" onClick={onClose}><MessageCircle size={15} /> Volver al chat</button>
        </div>
      </div>
    </div>
  );
}
