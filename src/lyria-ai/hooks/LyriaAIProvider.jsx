import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { LyriaAIContext } from "./LyriaAIContext.js";
import { aiApi } from "../services/aiApi.js";
import { executeAction as runAction } from "../services/uiActions.js";
import { createStateMachine } from "../states/stateMachine.js";
import { setLibraryTab } from "./libraryTabBus.js";
import { preloadStates } from "../assets/registry.js";
import { readStorage, writeStorage } from "../../services/storageService.js";
import { getChapters, getMangaById } from "../../services/mangaService.js";

const LOCAL_KEY = "lyriaAi:ui";
const UI_DEFAULTS = { enabled: true, fabVisible: true, animations: true, visualNotifications: true, characterSize: "md" };
const UI_KEYS = Object.keys(UI_DEFAULTS);
const pickUi = (s) => Object.fromEntries(UI_KEYS.filter((k) => s?.[k] !== undefined).map((k) => [k, s[k]]));

/**
 * Estado global de Lyria AI: ajustes (servidor = fuente de verdad para usuarios con sesión; copia local para pintar al instante),
 * controlador de estados visuales, pantallas especiales y ejecución de acciones sobre el sistema de rutas existente.
 */
export default function LyriaAIProvider({ children, nav, goBack, library, user, page, readerTarget, mangaId, onOpenSettings, onLoginRequest }) {
  const [ui, setUi] = useState(UI_DEFAULTS);
  const [uiLoaded, setUiLoaded] = useState(false);
  const [aiState, setAiState] = useState(null);
  const [stateError, setStateError] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [special, setSpecial] = useState(null);
  const [visual, setVisual] = useState("idle");
  const [workTitle, setWorkTitle] = useState(null);

  // ── Ajustes locales (no secretos) ───────────────────────────────────────
  useEffect(() => { (async () => { const s = await readStorage(LOCAL_KEY); if (s) setUi((p) => ({ ...p, ...pickUi(s) })); setUiLoaded(true); })(); }, []);
  const persistLocal = useCallback((next) => writeStorage(LOCAL_KEY, pickUi(next)), []);

  // ── Estado del servidor ────────────────────────────────────────────────
  const refreshState = useCallback(async () => {
    if (!user) { setAiState(null); return null; }
    try { const s = await aiApi.state(); setAiState(s); setStateError(null); persistLocal(s.settings); return s; }
    catch (e) { setStateError(e.message); return null; }
  }, [user, persistLocal]);
  useEffect(() => { refreshState(); }, [refreshState]);

  const settings = useMemo(() => ({ ...ui, ...(aiState?.settings ? pickUi(aiState.settings) : {}) }), [ui, aiState]);

  const updateSettings = useCallback(async (patch) => {
    const uiPatch = pickUi(patch);
    if (Object.keys(uiPatch).length) setUi((p) => { const n = { ...p, ...uiPatch }; persistLocal(n); return n; });
    if (!user) return null;
    const prev = aiState;
    if (prev) setAiState({ ...prev, settings: deepMerge(prev.settings, patch) });   // optimista
    try { const s = await aiApi.updateSettings(patch); setAiState(s); return s; }
    catch (e) { if (prev) setAiState(prev); throw e; }
  }, [user, aiState, persistLocal]);

  // ── Estados visuales ───────────────────────────────────────────────────
  const machine = useRef(createStateMachine());
  const timer = useRef(null);
  const refreshVisual = useCallback(() => {
    clearTimeout(timer.current);
    const now = Date.now();
    setVisual(machine.current.current(now));
    const wake = machine.current.nextWakeup(now);
    if (wake) timer.current = setTimeout(refreshVisual, wake);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = useCallback((state, opts) => { machine.current.set(state, opts); refreshVisual(); }, [refreshVisual]);
  const hold = useCallback((token, state) => { machine.current.hold(token, state); refreshVisual(); }, [refreshVisual]);
  const release = useCallback((token) => { machine.current.release(token); refreshVisual(); }, [refreshVisual]);
  useEffect(() => { if (settings.enabled) { const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200)); idle(() => preloadStates(["avatar", "greeting", "thinking"])); } }, [settings.enabled]);

  // ── Pantallas especiales ───────────────────────────────────────────────
  const showSpecial = useCallback((kind, opts = {}) => { setSpecial({ kind, ...opts }); hold("special", kind); }, [hold]);
  const closeSpecial = useCallback(() => { setSpecial(null); release("special"); }, [release]);

  // ── Contexto de página para Lyria ─────────────────────────────────────
  useEffect(() => {
    let alive = true;
    if (page === "reader") { setWorkTitle(readerTarget?.mangaTitle || null); return; }
    if (page === "manga" && mangaId != null) { getMangaById(mangaId).then((m) => alive && setWorkTitle(m.title)).catch(() => alive && setWorkTitle(null)); } else setWorkTitle(null);
    return () => { alive = false; };
  }, [page, mangaId, readerTarget]);
  const clientContext = useMemo(() => ({ page, mangaTitle: workTitle || undefined }), [page, workTitle]);

  // ── Ejecución de acciones validadas por el servidor ────────────────────
  const depsRef = useRef({});
  depsRef.current = { nav, goBack, setLibraryTab, openSettings: () => onOpenSettings?.("lyriaAi"), getChapters, library, user };
  const executeAction = useCallback(async (action) => {
    const res = await runAction(action, depsRef.current);
    if (res.ok) {
      if (res.success) flash("celebrating"); else flash("success");
      if (!res.success && window.matchMedia?.("(max-width: 640px)").matches) setChatOpen(false);   // en móvil, deja ver el resultado
    } else flash("apologizing");
    return res;
  }, [flash]);

  const value = useMemo(() => ({
    user, settings, uiLoaded, aiState, stateError, refreshState, updateSettings, canUse: Boolean(user),
    enabled: settings.enabled, chatOpen, setChatOpen, visual, flash, hold, release,
    special, showSpecial, closeSpecial, clientContext, executeAction, onLoginRequest, page,
    capabilities: aiState?.effective?.capabilities || null, unavailable: aiState?.effective?.unavailable || {},
  }), [user, settings, uiLoaded, aiState, stateError, refreshState, updateSettings, chatOpen, visual, flash, hold, release, special, showSpecial, closeSpecial, clientContext, executeAction, onLoginRequest, page]);

  return <LyriaAIContext.Provider value={value}>{children}</LyriaAIContext.Provider>;
}

function deepMerge(a, b) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return b;
  const out = { ...(a || {}) };
  for (const [k, v] of Object.entries(b)) out[k] = v && typeof v === "object" && !Array.isArray(v) ? deepMerge(a?.[k], v) : v;
  return out;
}
