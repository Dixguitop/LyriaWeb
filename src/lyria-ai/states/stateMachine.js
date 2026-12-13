// Controlador CENTRAL de estados visuales de Lyria. Lógica pura (sin React) → probable.
// Reglas: prioridades, estados "sostenidos" (hold) mientras dure algo (micrófono, herramienta), estados transitorios con
// duración, tiempo mínimo de permanencia (sin parpadeos) y nada de cambios aleatorios.
export const PRIORITY = {
  sleeping: 100, worried: 90, apologizing: 80, listening: 70, working: 60, confused: 50, reading: 45,
  success: 40, celebrating: 30, explaining: 25, thinking: 20, greeting: 15, idle: 0,
};
export const DEFAULT_TTL = { greeting: 3200, success: 2200, celebrating: 1800, confused: 3000, apologizing: 4000, worried: 6000, reading: 1500, explaining: 4000, thinking: 0, working: 0 };
const MIN_DWELL = 650;          // ms mínimos antes de cambiar a otro estado (salvo errores graves)
const URGENT = 80;              // prioridad desde la que se ignora el tiempo mínimo

export function createStateMachine() {
  let holds = new Map();        // token -> state
  let transient = [];           // {state, until, at}
  let shown = { state: "idle", since: 0 };
  let seq = 0;

  const candidates = (now) => {
    transient = transient.filter((t) => t.until > now);
    const list = [{ state: "idle", p: 0, order: -1 }];
    for (const [, s] of holds) list.push({ state: s, p: PRIORITY[s] ?? 0, order: Infinity });
    for (const t of transient) list.push({ state: t.state, p: PRIORITY[t.state] ?? 0, order: t.order });
    return list.sort((a, b) => b.p - a.p || b.order - a.order)[0].state;
  };

  return {
    // Estado transitorio. `ttl` por defecto según el estado. thinking/working sin ttl solo se mantienen con hold().
    set(state, { ttl, now = Date.now() } = {}) {
      const t = ttl ?? DEFAULT_TTL[state] ?? 2000;
      if (t > 0) transient.push({ state, until: now + t, order: ++seq });
      return this.current(now);
    },
    // Estado sostenido hasta release(token): "listening" mientras el micrófono recibe audio, "working" mientras corre una herramienta.
    hold(token, state, now = Date.now()) { holds.set(token, state); return this.current(now); },
    release(token, now = Date.now()) { holds.delete(token); return this.current(now); },
    clear(now = Date.now()) { holds = new Map(); transient = []; shown = { state: "idle", since: now }; return "idle"; },
    // Estado a mostrar ahora. Aplica el tiempo mínimo de permanencia para evitar parpadeos.
    current(now = Date.now()) {
      const want = candidates(now);
      if (want === shown.state) return shown.state;
      const stillActive = [...holds.values()].includes(shown.state) || transient.some((t) => t.state === shown.state);
      const urgent = (PRIORITY[want] ?? 0) >= URGENT;
      if (!urgent && stillActive && shown.state !== "idle" && now - shown.since < MIN_DWELL) return shown.state;
      shown = { state: want, since: now };
      return want;
    },
    // ms hasta que algo expire o termine el tiempo mínimo (para programar el siguiente repintado).
    nextWakeup(now = Date.now()) {
      const times = transient.map((t) => t.until);
      if (shown.since && now - shown.since < MIN_DWELL) times.push(shown.since + MIN_DWELL);
      const next = Math.min(...times, Infinity);
      return Number.isFinite(next) ? Math.max(30, next - now + 5) : null;
    },
  };
}
