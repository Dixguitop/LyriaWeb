// Bus mínimo para que Lyria pueda abrir una pestaña concreta de la biblioteca (favoritos/historial) sin tocar el sistema de rutas.
let pending = null; const subs = new Set();
export const setLibraryTab = (tab) => { pending = tab; subs.forEach((f) => f(tab)); };
export const consumeLibraryTab = () => { const t = pending; pending = null; return t; };
export const subscribeLibraryTab = (f) => { subs.add(f); return () => subs.delete(f); };
