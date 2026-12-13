import { lazy, Suspense, useState, useRef, useEffect } from "react";
import LyriaFab from "./LyriaFab.jsx";
import SpecialScreen from "./SpecialScreen.jsx";
import { useLyriaAI } from "../hooks/LyriaAIContext.js";

const LyriaChat = lazy(() => import("./LyriaChat.jsx"));

/** Raíz visual: botón flotante + chat (carga diferida) + pantallas especiales. Si Lyria está desactivada no renderiza NADA. */
export default function LyriaAssistant({ hidden = false, onOpenSettings }) {
  const ai = useLyriaAI();
  const [busy, setBusy] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { if (ai.chatOpen) setMounted(true); }, [ai.chatOpen]);
  if (!ai.enabled) return null;
  const retryFromSpecial = () => { ai.closeSpecial(); };
  return (
    <>
      {!hidden && <LyriaFab busy={busy} />}
      {mounted && <Suspense fallback={null}><LyriaChat onBusyChange={setBusy} /></Suspense>}
      {ai.special && (
        <SpecialScreen kind={ai.special.kind} message={ai.special.message} text={ai.special.text} onClose={ai.closeSpecial}
          onRetry={ai.special.kind === "worried" ? retryFromSpecial : undefined}
          onSettings={ai.special.kind === "worried" ? () => { ai.closeSpecial(); onOpenSettings?.("lyriaAi"); } : undefined} />
      )}
    </>
  );
}
