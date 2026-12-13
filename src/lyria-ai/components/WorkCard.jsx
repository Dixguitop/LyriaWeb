import ProxyImg from "../../components/common/ProxyImg.jsx";
import { statusLabel } from "../../utils/format.js";
import { ExternalLink } from "lucide-react";
import { useLyriaAI } from "../hooks/LyriaAIContext.js";

// Tarjeta de obra con DATOS REALES del catálogo (portada, nombre, info y botón para abrirla).
export default function WorkCard({ card }) {
  const ai = useLyriaAI();
  const canOpen = ai.capabilities?.openWork !== false;
  const approx = typeof card.score === "number" && card.score < 0.9;
  return (
    <div className="ly-work">
      <div className="ly-work__cover">
        {card.cover ? <ProxyImg src={card.cover} className="ly-work__img" alt={card.title} /> : <span className="ly-work__nocover">Sin portada</span>}
      </div>
      <div className="ly-work__body">
        <p className="ly-work__title">{card.title}</p>
        <p className="ly-work__meta">{[card.origin && ({ ko: "Manhwa", ja: "Manga", zh: "Manhua" }[card.origin] || card.origin), card.status && statusLabel(card.status), card.lastChapter != null && `Cap. ${card.lastChapter}`].filter(Boolean).join(" · ")}</p>
        {card.author && card.author !== "Desconocido" && <p className="ly-work__meta">{card.author}{card.year ? ` · ${card.year}` : ""}</p>}
        {approx && <p className="ly-work__approx">Coincidencia aproximada</p>}
        {canOpen && (
          <button className="ly-btn ly-btn--small" onClick={() => ai.executeAction({ type: "open_work", workId: card.id, title: card.title, cover: card.cover })}>
            <ExternalLink size={13} /> Abrir obra
          </button>
        )}
      </div>
    </div>
  );
}
