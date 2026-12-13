// Registro CENTRALIZADO estado → ilustración oficial. Es el ÚNICO lugar que referencia archivos de imagen.
// Los componentes piden un ESTADO ("thinking"), nunca un archivo.
// Imágenes originales del usuario, convertidas a WebP SIN pérdida (píxeles idénticos, transparencia, resolución y colores intactos).
import avatar from "./avatar/lyria-avatar.webp";
import greeting from "./expressions/lyria-greeting.webp";
import thinking from "./expressions/lyria-thinking.webp";
import listening from "./expressions/lyria-listening.webp";
import working from "./expressions/lyria-working.webp";
import celebrating from "./expressions/lyria-celebrating.webp";
import success from "./expressions/lyria-success.webp";
import confused from "./expressions/lyria-confused.webp";
import apologizing from "./expressions/lyria-apologizing.webp";
import sleeping from "./special-screens/lyria-sleeping.webp";
import worried from "./special-screens/lyria-worried.webp";
import reading from "./special-screens/lyria-reading.webp";
import explaining from "./special-screens/lyria-explaining.webp";

// w/h = dimensiones reales (evitan saltos de layout y deformaciones). `opaque`: la ilustración trae fondo propio (no es transparente).
const IMAGES = {
  avatar:      { src: avatar,      w: 1254, h: 1254, opaque: true, round: true },
  greeting:    { src: greeting,    w: 1254, h: 1254 },
  thinking:    { src: thinking,    w: 1254, h: 1254 },
  listening:   { src: listening,   w: 1254, h: 1254, opaque: true },
  working:     { src: working,     w: 1254, h: 1254, opaque: true },
  celebrating: { src: celebrating, w: 1254, h: 1254 },
  success:     { src: success,     w: 1254, h: 1254 },   // la ilustración original incluye el cartel «¡Éxito!»
  confused:    { src: confused,    w: 1254, h: 1254 },
  apologizing: { src: apologizing, w: 1254, h: 1254 },   // sin texto: los mensajes se muestran como elementos de la interfaz
  sleeping:    { src: sleeping,    w: 1672, h: 941 },
  worried:     { src: worried,     w: 1672, h: 941 },
  reading:     { src: reading,     w: 1672, h: 941,  opaque: true },
  explaining:  { src: explaining,  w: 1672, h: 941,  opaque: true },
};

export const STATES = ["idle", "greeting", "thinking", "listening", "working", "celebrating", "success", "confused", "apologizing", "sleeping", "worried", "reading", "explaining"];

// estado → clave de imagen. "idle" usa el avatar (también es la alternativa por defecto).
const STATE_TO_IMAGE = {
  idle: "avatar", greeting: "greeting", thinking: "thinking", listening: "listening", working: "working",
  celebrating: "celebrating", success: "success", confused: "confused", apologizing: "apologizing",
  sleeping: "sleeping", worried: "worried", reading: "reading", explaining: "explaining",
};

// Estados con vista especial a pantalla completa.
export const SPECIAL_STATES = ["sleeping", "worried", "reading", "explaining"];

const pending = new Set();   // recursos pendientes (estados sin imagen disponible)
export const pendingAssets = () => [...pending];

export function resolveState(state) {
  const key = STATE_TO_IMAGE[state];
  const img = key && IMAGES[key];
  if (img && img.src) return { ...img, state, fallback: false };
  if (state !== "idle" && !pending.has(state)) {
    pending.add(state);
    if (typeof console !== "undefined") console.warn(`[Lyria AI] Recurso pendiente: no hay ilustración para el estado "${state}"; se usa el avatar.`);
  }
  return { ...IMAGES.avatar, state, fallback: true };
}

export const AVATAR = IMAGES.avatar;

export function preloadStates(states) {
  if (typeof Image === "undefined") return;
  states.forEach((s) => { const i = new Image(); i.decoding = "async"; i.src = resolveState(s).src; });
}
