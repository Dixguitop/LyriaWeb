import { lazy, Suspense, useState, useCallback, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext.js";
import { useNavigation } from "../../hooks/useNavigation.js";
import { useLibrary } from "../../hooks/useLibrary.js";
import { useHistory } from "../../hooks/useHistory.js";
import TopBar from "./TopBar.jsx";
import BottomNav from "./BottomNav.jsx";
import FloatingButtons from "./FloatingButtons.jsx";
import TabPages from "./TabPages.jsx";
import AuthModals from "../modals/AuthModals.jsx";
import SocialModal from "../modals/SocialModal.jsx";
import LyriaLoader from "../lyria/LyriaLoader.jsx";
import OfflineBanner from "../lyria/OfflineBanner.jsx";
import MaintenanceScreen from "../lyria/MaintenanceScreen.jsx";
import { useMaintenance } from "../../hooks/useMaintenance.js";
import { warmScenes } from "../../constants/illustrations.js";
import LyriaAIProvider from "../../lyria-ai/hooks/LyriaAIProvider.jsx";
import LyriaAssistant from "../../lyria-ai/components/LyriaAssistant.jsx";

const MangaPage = lazy(() => import("../../pages/MangaPage.jsx"));
const ReaderPage = lazy(() => import("../../pages/ReaderPage.jsx"));
const AdminPage = lazy(() => import("../../pages/AdminPage.jsx"));
const NotFoundPage = lazy(() => import("../../pages/NotFoundPage.jsx"));
const SideDrawer = lazy(() => import("../navigation/SideDrawer.jsx"));

const BOTTOM_NAV_HEIGHT = 64;

export default function AppLayout() {
  const auth = useAuth();
  const { page, mangaId, readerTarget, searchParam, visited, canGoBack, nav, goBack, resolving, resolveError, retryResolve } = useNavigation();
  const [authModal, setAuthModal] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerRequested, setDrawerRequested] = useState(false);
  const [drawerView, setDrawerView] = useState(null);
  const [socialOpen, setSocialOpen] = useState(false);
  const library = useLibrary(auth.user?.email);
  const history = useHistory(auth.user?.email, auth);
  const maintenance = useMaintenance();

  // La ilustración de error debe estar en caché antes de que se caiga la red.
  useEffect(() => {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
    idle(() => warmScenes(["error", "avatar"]));
  }, []);

  const requestLogin = useCallback(() => setAuthModal("login"), []);
  const openMenu = useCallback(() => { setDrawerRequested(true); setMenuOpen(true); }, []);
  const closeMenu = useCallback(() => { setMenuOpen(false); setDrawerView(null); }, []);
  // Lyria AI puede abrir el menú de ajustes directamente en su sección.
  const openSettings = useCallback((view) => { setDrawerView(view || null); setDrawerRequested(true); setMenuOpen(true); }, []);
  const openSocial = useCallback(() => setSocialOpen(true), []);
  const closeSocial = useCallback(() => setSocialOpen(false), []);

  if (maintenance) return <MaintenanceScreen />;
  if (!auth.ready) return <LyriaLoader variant="screen" />;

  const isReader = page === "reader" && !resolving;

  return (
    <LyriaAIProvider nav={nav} goBack={goBack} library={library} user={auth.user} page={page} readerTarget={readerTarget} mangaId={mangaId} onOpenSettings={openSettings} onLoginRequest={requestLogin}>
    <div className="max-w-lg mx-auto min-h-screen relative" style={{ paddingBottom: isReader ? 0 : BOTTOM_NAV_HEIGHT }}>
      {!isReader && <TopBar nav={nav} onLoginRequest={requestLogin} canGoBack={canGoBack} goBack={goBack} onMenu={openMenu} />}

      {drawerRequested && (
        <Suspense fallback={null}>
          <SideDrawer open={menuOpen} onClose={closeMenu} nav={nav} onLoginRequest={requestLogin} initialView={drawerView} />
        </Suspense>
      )}

      <Suspense fallback={<LyriaLoader variant="page" />}>
        {resolving ? (
          resolveError ? <NotFoundPage nav={nav} variant="error" onRetry={retryResolve} /> : <LyriaLoader variant="page" />
        ) : (
          <>
            <TabPages page={page} visited={visited} nav={nav} searchParam={searchParam} library={library} history={history.history} onLoginRequest={requestLogin} />
            {page === "manga" && <MangaPage id={mangaId} nav={nav} library={library} onLoginRequest={requestLogin} />}
            {isReader && <ReaderPage key={readerTarget?.chapterId} target={readerTarget} nav={nav} history={history} goBack={canGoBack ? goBack : null} />}
            {page === "admin" && <AdminPage nav={nav} onLoginRequest={requestLogin} />}
            {page === "notfound" && <NotFoundPage nav={nav} />}
          </>
        )}
      </Suspense>

      <OfflineBanner />
      {!isReader && <BottomNav page={page} nav={nav} />}
      {!isReader && <FloatingButtons onOpenSocial={openSocial} />}
      <SocialModal open={socialOpen} onClose={closeSocial} />
      <AuthModals authModal={authModal} setAuthModal={setAuthModal} />
      <LyriaAssistant hidden={isReader} onOpenSettings={openSettings} />
    </div>
    </LyriaAIProvider>
  );
}
