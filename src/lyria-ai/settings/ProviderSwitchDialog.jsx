import { useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, Loader2 } from "lucide-react";
import { aiApi } from "../services/aiApi.js";
import { Banner } from "./shared.jsx";

const POINTS = [
  ["Costos", "El nuevo proveedor puede cobrar por el uso de su API. Las tarifas, los límites gratuitos y las condiciones dependen de cada proveedor."],
  ["Calidad y comportamiento", "Las respuestas, la velocidad, la precisión, los límites de contexto y el comportamiento de Lyria pueden variar según el modelo. Su personalidad y su memoria se mantienen."],
  ["Límites de uso", "Cada proveedor puede imponer cuotas, restricciones y límites diferentes."],
];

/**
 * Diálogo de confirmación explícita antes de cambiar de proveedor/modelo. NO se cambia nada hasta pulsar «Confirmar cambio».
 * Antes se comprueba (servidor) clave, conexión, modelo y capacidades; si algo falla se explica y se conserva el proveedor anterior.
 */
export default function ProviderSwitchDialog({ aiState, toProvider, toModel, conversationId, onClose, onDone }) {
  const cur = aiState.active;
  const curInfo = aiState.providers.find((p) => p.id === cur.provider);
  const toInfo = aiState.providers.find((p) => p.id === toProvider);
  const [pre, setPre] = useState(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [result, setResult] = useState(null);
  const [key, setKey] = useState(""); const [keyBusy, setKeyBusy] = useState(false); const [keyErr, setKeyErr] = useState(null);

  const check = async () => { setLoading(true); try { setPre(await aiApi.preflight(toProvider, toModel)); } catch (e) { setPre({ ok: false, problem: { message: e.message } }); } finally { setLoading(false); } };
  useEffect(() => { check(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const saveKey = async () => { setKeyBusy(true); setKeyErr(null); try { await aiApi.saveKey(toProvider, key.trim()); setKey(""); await check(); } catch (e) { setKeyErr(e.message); } finally { setKeyBusy(false); } };
  const confirm = async () => {
    setSwitching(true);
    try {
      const out = await aiApi.switchProvider(toProvider, pre?.model || toModel, conversationId);
      if (out.switched) { setResult(out); onDone?.(out); } else setPre(out.preflight);
    } catch (e) { setPre({ ok: false, problem: { message: e.message } }); } finally { setSwitching(false); }
  };

  const same = cur.provider === toProvider;
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3" style={{ background: "rgba(0,0,0,.7)" }} role="dialog" aria-modal="true" aria-label="Confirmar cambio de proveedor">
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl p-4" style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}>
        <div className="flex items-center gap-2 mb-3"><AlertTriangle size={18} style={{ color: "#fbbf24" }} /><h2 className="font-bold text-base">{same ? "Cambiar de modelo" : "Cambiar de proveedor de IA"}</h2></div>

        <div className="grid grid-cols-2 gap-2 mb-3 text-xs">
          <div className="p-2.5 rounded-lg" style={{ background: "var(--surface)" }}><p style={{ color: "var(--muted)" }}>Actual</p><b>{curInfo?.label}</b><p className="break-all">{cur.model}</p></div>
          <div className="p-2.5 rounded-lg" style={{ background: "var(--surface)", border: "1px solid var(--accent)" }}><p style={{ color: "var(--muted)" }}>Nuevo</p><b>{toInfo?.label}</b><p className="break-all">{pre?.model || toModel || toInfo?.selectedModel}</p></div>
        </div>

        {loading && <p className="text-xs flex items-center gap-2 mb-3"><Loader2 size={14} className="ly-spin" /> Comprobando clave, modelo y capacidades…</p>}

        {!loading && pre && (
          <>
            {pre.problem && <Banner kind="error">{pre.problem.message} No se hará ningún cambio: seguirás con {curInfo?.label}.</Banner>}
            {pre.needsKey && (
              <div className="my-2 p-3 rounded-lg" style={{ background: "var(--surface)" }}>
                <p className="text-xs mb-2">Pega tu API key de {toInfo?.label}. Se valida con el proveedor y se guarda cifrada en el servidor; no se almacena en tu navegador.</p>
                <input className="ly-field" type="password" autoComplete="off" spellCheck={false} placeholder="API key" value={key} onChange={(e) => setKey(e.target.value)} />
                {keyErr && <p className="ly-error">{keyErr}</p>}
                <button className="ly-btn ly-btn--small mt-2" disabled={keyBusy || key.length < 12} onClick={saveKey}>{keyBusy ? "Validando…" : "Validar y guardar"}</button>
              </div>
            )}
            {pre.ok && <ul className="text-xs space-y-2 mb-3">
              <li><b>API Key:</b> {pre.keySource === "user" ? "se usará tu propia clave." : "se usará la clave predeterminada del propietario, sujeta a los límites y condiciones que él configure."} <b>Quién asume los costos:</b> {pre.whoPays}.</li>
              <li><b>Funciones que podrían dejar de estar disponibles o funcionar diferente:</b>{pre.lost.length ? <ul className="list-disc pl-5 mt-1">{pre.lost.map((l) => <li key={l.key}>{l.label}: {l.reason}</li>)}</ul> : " ninguna según las comprobaciones actuales (pueden variar en calidad o velocidad)."}<span className="block mt-1" style={{ color: "var(--muted)" }}>Se desactivan solo temporalmente: tu configuración se conserva y vuelven al regresar a un proveedor compatible.</span></li>
              {POINTS.map(([t, d]) => <li key={t}><b>{t}:</b> {d}</li>)}
              <li><b>Privacidad:</b> {toInfo?.dataNotice} A partir de ahora tus mensajes, imágenes adjuntas y datos de la conversación que se envíen a la IA los procesará <b>{toInfo?.label}</b>.{" "}
                <a className="underline inline-flex items-center gap-0.5" href={toInfo?.privacyUrl} target="_blank" rel="noopener noreferrer">Política de privacidad <ExternalLink size={11} /></a>{" · "}
                <a className="underline inline-flex items-center gap-0.5" href={toInfo?.pricingUrl} target="_blank" rel="noopener noreferrer">Precios <ExternalLink size={11} /></a></li>
              <li style={{ color: "var(--muted)" }}>Tu historial, memoria, familiaridad, preferencias, permisos, historial de acciones y las configuraciones de los demás proveedores NO se borran ni se reinician.</li>
            </ul>}
            {pre.warnings?.map((w) => <Banner key={w}>{w}</Banner>)}
          </>
        )}

        {result && <Banner kind="ok">Listo: ahora usas {toInfo?.label}. {result.inFlight ? "La respuesta que se estaba generando termina con el proveedor anterior." : ""}</Banner>}

        <div className="flex justify-end gap-2 mt-4">
          <button className="ly-btn ly-btn--ghost" onClick={onClose}>{result ? "Cerrar" : "Cancelar"}</button>
          {!result && <button className="ly-btn" disabled={loading || switching || !pre?.ok} onClick={confirm}>{switching ? "Cambiando…" : "Confirmar cambio"}</button>}
        </div>
      </div>
    </div>
  );
}
