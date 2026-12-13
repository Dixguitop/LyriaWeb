import { useState, useCallback, useEffect } from "react";
import { consumeLibraryTab, subscribeLibraryTab } from "../lyria-ai/hooks/libraryTabBus.js";
import { useAuth } from "../contexts/AuthContext.js";
import { useTheme } from "../contexts/ThemeContext.js";
import LoginPrompt from "../components/common/LoginPrompt.jsx";
import LibraryTabs from "../components/library/LibraryTabs.jsx";
import HistoryList from "../components/library/HistoryList.jsx";
import LibraryList from "../components/library/LibraryList.jsx";
import LibraryGrid from "../components/library/LibraryGrid.jsx";
import LibraryEmpty from "../components/library/LibraryEmpty.jsx";

export default function LibraryPage({ library, history, nav, onLoginRequest }) {
  const { user } = useAuth();
  const { libraryView, coverSize } = useTheme();
  const [tab, setTab] = useState(() => consumeLibraryTab() || "favoritos");

  // Lyria AI puede abrir directamente Favoritos o Historial (sin tocar el sistema de rutas).
  useEffect(() => { const apply = () => { const t = consumeLibraryTab(); if (t) setTab(t); }; apply(); return subscribeLibraryTab(apply); }, []);

  const openManga = useCallback((id) => nav("manga", id), [nav]);
  const explore = useCallback(() => nav("search"), [nav]);
  const resume = useCallback((h) => nav("reader", { mangaId: h.mangaId, chapterId: h.chapterId, mangaTitle: h.mangaTitle, cover: h.cover }), [nav]);

  if (!user) {
    return <LoginPrompt message="Inicia sesión para guardar tu biblioteca, favoritos e historial." onLoginRequest={onLoginRequest} />;
  }

  const size = coverSize || "md";
  const ListComponent = libraryView === "list" ? LibraryList : LibraryGrid;

  return (
    <div className="pt-3 pb-8">
      <h1 className="px-4 font-bold text-lg mb-3">Mi biblioteca</h1>
      <LibraryTabs active={tab} onChange={setTab} />
      {tab === "historial"
        ? (history.length === 0 ? <LibraryEmpty tab="historial" onExplore={explore} /> : <HistoryList history={history} onOpenManga={openManga} onResume={resume} />)
        : library.lib[tab].length === 0
          ? <LibraryEmpty tab={tab === "favoritos" ? "favoritos" : "lista"} onExplore={explore} />
          : <ListComponent items={library.lib[tab]} coverSize={size} onOpenManga={openManga} />}
    </div>
  );
}
