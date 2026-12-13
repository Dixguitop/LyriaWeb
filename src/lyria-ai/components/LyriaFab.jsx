import { useState, useEffect, useRef, useCallback } from "react";
import { useLyriaAI } from "../hooks/LyriaAIContext.js";
import { AVATAR } from "../assets/registry.js";
import { readStorage, writeStorage } from "../../services/storageService.js";

const POS_KEY = "lyriaAi:fabPos";
const SIZES = { sm: 56, md: 68, lg: 84 };
const MARGIN = 6;
const THRESHOLD = 5;
export const RESET_FAB_EVENT = "lyria-ai:reset-fab";

// Áreas seguras (notch, barra de gestos) leídas una vez desde env(safe-area-inset-*).
function readInsets() {
  const el = document.createElement("div");
  el.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)";
  document.body.appendChild(el);
  const cs = getComputedStyle(el);
  const v = { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
  el.remove();
  return v;
}
const bounds = (size) => {
  const vv = window.visualViewport, w = vv?.width || window.innerWidth, h = vv?.height || window.innerHeight, ins = readInsets();
  return { minX: MARGIN + ins.left, maxX: w - size - MARGIN - ins.right, minY: MARGIN + ins.top, maxY: h - size - MARGIN - ins.bottom };
};
const clampPos = (p, size) => { const b = bounds(size); return { x: Math.min(Math.max(p.x, b.minX), Math.max(b.minX, b.maxX)), y: Math.min(Math.max(p.y, b.minY), Math.max(b.minY, b.maxY)) }; };
const defaultPos = (size) => { const b = bounds(size); return { x: b.maxX, y: b.maxY - 150 }; };   // por encima de la barra inferior y del botón de comunidad

/** Botón flotante de Lyria: arrastrable (ratón y táctil), recuerda su posición, respeta áreas seguras y límites. */
export default function LyriaFab({ busy }) {
  const ai = useLyriaAI();
  const size = SIZES[ai.settings.characterSize] || SIZES.md;
  const [pos, setPos] = useState(null);
  const drag = useRef({ on: false, moved: false, sx: 0, sy: 0, ox: 0, oy: 0 });

  useEffect(() => { (async () => { const s = await readStorage(POS_KEY); setPos(clampPos(s && typeof s.x === "number" ? s : defaultPos(size), size)); })(); }, [size]);
  useEffect(() => {
    const onResize = () => setPos((p) => (p ? clampPos(p, size) : p));
    const onReset = async () => { await writeStorage(POS_KEY, null); setPos(clampPos(defaultPos(size), size)); };
    window.addEventListener("resize", onResize); window.addEventListener("orientationchange", onResize); window.visualViewport?.addEventListener("resize", onResize);
    window.addEventListener(RESET_FAB_EVENT, onReset);
    return () => { window.removeEventListener("resize", onResize); window.removeEventListener("orientationchange", onResize); window.visualViewport?.removeEventListener("resize", onResize); window.removeEventListener(RESET_FAB_EVENT, onReset); };
  }, [size]);

  const down = useCallback((e) => { if (!pos) return; drag.current = { on: true, moved: false, sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y }; e.currentTarget.setPointerCapture?.(e.pointerId); }, [pos]);
  const move = useCallback((e) => {
    const d = drag.current; if (!d.on) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (Math.abs(dx) > THRESHOLD || Math.abs(dy) > THRESHOLD) d.moved = true;
    if (d.moved) setPos(clampPos({ x: d.ox + dx, y: d.oy + dy }, size));
  }, [size]);
  const up = useCallback(() => {
    const d = drag.current; if (!d.on) return; d.on = false;
    if (d.moved) setPos((p) => { if (p) writeStorage(POS_KEY, p); return p; });
    else ai.setChatOpen(!ai.chatOpen);
  }, [ai]);

  if (!ai.enabled || !ai.settings.fabVisible || !pos) return null;
  const cls = ["ly-fab", ai.settings.animations && "ly-fab--float", ai.chatOpen && "ly-fab--open", busy && "ly-fab--busy"].filter(Boolean).join(" ");
  return (
    <div className={cls} style={{ left: pos.x, top: pos.y, width: size, height: size, touchAction: "none" }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current.on = false; }}
      role="button" tabIndex={0} aria-label={ai.chatOpen ? "Cerrar chat de Lyria" : "Abrir chat de Lyria"} aria-expanded={ai.chatOpen}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ai.setChatOpen(!ai.chatOpen); } }}>
      <span className="ly-fab__glow" aria-hidden="true" />
      <span className="ly-fab__ring" aria-hidden="true" />
      <span className="ly-fab__face"><img src={AVATAR.src} width={AVATAR.w} height={AVATAR.h} alt="" draggable={false} decoding="async" /></span>
      <Sakura className="ly-fab__petal ly-fab__petal--a" /><Sakura className="ly-fab__petal ly-fab__petal--b" /><Sakura className="ly-fab__petal ly-fab__petal--c" />
      <span className="ly-fab__dot" aria-hidden="true" />
    </div>
  );
}

function Sakura({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <g fill="currentColor"><path d="M12 2c1.9 2 2.6 4.1 2.2 6.3-.7.1-1.5.1-2.2.1s-1.5 0-2.2-.1C9.4 6.1 10.100 4 12 2z" /><path transform="rotate(72 12 12)" d="M12 2c1.9 2 2.6 4.1 2.2 6.3-.7.1-1.5.1-2.2.1s-1.5 0-2.2-.1C9.4 6.1 10.100 4 12 2z" /><path transform="rotate(144 12 12)" d="M12 2c1.9 2 2.6 4.1 2.2 6.3-.7.1-1.5.1-2.2.1s-1.5 0-2.2-.1C9.4 6.1 10.100 4 12 2z" /><path transform="rotate(216 12 12)" d="M12 2c1.9 2 2.6 4.1 2.2 6.3-.7.1-1.5.1-2.2.1s-1.5 0-2.2-.1C9.4 6.1 10.100 4 12 2z" /><path transform="rotate(288 12 12)" d="M12 2c1.9 2 2.6 4.1 2.2 6.3-.7.1-1.5.1-2.2.1s-1.5 0-2.2-.1C9.4 6.1 10.100 4 12 2z" /></g>
      <circle cx="12" cy="12" r="1.6" fill="#1a0006" />
    </svg>
  );
}
