import { ShieldCheck, Check, X, Loader2 } from "lucide-react";
import { describeAction } from "../services/uiActions.js";

// Petición de confirmación: toda acción que modifique la cuenta (o que el usuario eligió confirmar) espera aquí.
export default function ConfirmCard({ item, onResolve }) {
  const done = item.status !== "pending";
  return (
    <div className={`ly-confirm ly-confirm--${item.status}`} role="group" aria-label="Confirmación de acción">
      <div className="ly-confirm__head"><ShieldCheck size={15} /> <span>{done ? { confirmed: "Hecho", rejected: "Rechazado", failed: "No se pudo completar", working: "Aplicando…" }[item.status] : "Lyria pide tu confirmación"}</span></div>
      <p className="ly-confirm__text">{describeAction(item.action)}</p>
      {item.note && <p className="ly-confirm__note">{item.note}</p>}
      {!done && (
        <div className="ly-confirm__actions">
          <button className="ly-btn ly-btn--ghost" onClick={() => onResolve(false)}><X size={14} /> Cancelar</button>
          <button className="ly-btn" onClick={() => onResolve(true)}><Check size={14} /> Confirmar</button>
        </div>
      )}
      {item.status === "working" && <Loader2 size={14} className="ly-spin" />}
    </div>
  );
}
