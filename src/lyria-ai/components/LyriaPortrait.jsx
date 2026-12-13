import { useState, useEffect } from "react";
import { resolveState } from "../assets/registry.js";

/**
 * Ilustración de Lyria para un ESTADO. Conserva la proporción original (object-fit: contain), sin recortes ni deformaciones.
 * La transición es un fundido suave (CSS) que no retrasa nada: la imagen nueva ya está en caché o carga en paralelo.
 */
export default function LyriaPortrait({ state = "idle", className = "", round = false, animate = true, alt = "", style }) {
  const img = resolveState(state);
  const [shown, setShown] = useState(img);
  useEffect(() => {
    if (img.src === shown.src) return;
    const pre = new Image(); pre.decoding = "async";
    pre.onload = pre.onerror = () => setShown(img);
    pre.src = img.src;
  }, [img.src, shown.src]);   // eslint-disable-line react-hooks/exhaustive-deps
  const cls = ["ly-portrait", round && "ly-portrait--round", animate && "ly-portrait--anim", className].filter(Boolean).join(" ");
  return (
    <img key={shown.src} className={cls} src={shown.src} width={shown.w} height={shown.h} alt={alt} aria-hidden={alt ? undefined : true}
      draggable={false} decoding="async" style={{ objectFit: round ? "cover" : "contain", ...style }} />
  );
}
