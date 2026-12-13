import { useState, useEffect } from "react";
import { Compass, Palette, Settings, Info, Sparkles } from "lucide-react";
import { useT } from "../../hooks/useT.js";
import { SETTING_SCREENS, SCREEN_PARENTS } from "./drawerScreens.js";
import DrawerMenu from "./DrawerMenu.jsx";
import DrawerScreen from "./DrawerScreen.jsx";
import MenuList from "../settings/MenuList.jsx";
import TextInfoModal from "../modals/TextInfoModal.jsx";
import ReportModal from "../modals/ReportModal.jsx";
import SuggestionModal from "../modals/SuggestionModal.jsx";

export default function SideDrawer({ open, onClose, nav, onLoginRequest, initialView = null }) {
  const t = useT();
  const [view, setView] = useState(null);
  const [infoModal, setInfoModal] = useState(null);

  useEffect(() => {
    // Al abrir: vista inicial pedida (p. ej. Lyria AI desde el asistente) o menú principal. Al cerrar: se limpia.
    setView(open ? initialView : null);
  }, [open, initialView]);

  const go = (page, arg) => {
    onClose();
    setView(null);
    nav(page, arg);
  };

  const openInfo = (modal) => {
    onClose();
    setView(null);
    setInfoModal(modal);
  };

  const login = () => {
    onClose();
    setView(null);
    onLoginRequest();
  };

  const menuScreens = {
    explore: {
      title: t("explore"),
      Icon: Compass,
      items: [
        { label: t("allTitles"), action: () => go("search", {}) },
        { label: t("manga"), action: () => go("search", { origin: "ja" }) },
        { label: t("manhwa"), action: () => go("search", { origin: "ko" }) },
        { label: t("manhua"), action: () => go("search", { origin: "zh" }) },
        { label: t("novels"), action: () => go("search", { q: "novel" }) },
        { label: t("genres"), action: () => go("search", {}) },
      ],
    },
    personalization: {
      title: "Personalización",
      Icon: Palette,
      items: [
        { label: t("appearance"), action: () => setView("appearance") },
        { label: t("reader"), action: () => setView("reader") },
      ],
    },
    config: {
      title: t("settings"),
      Icon: Settings,
      items: [
        { label: t("language"), action: () => setView("language") },
        { label: t("notifications"), action: () => setView("notifications") },
      ],
    },
    lyriaAi: {
      title: "Lyria AI",
      Icon: Sparkles,
      items: [
        { label: "Asistente", action: () => setView("lyriaAssistant") },
        { label: "Capacidades", action: () => setView("lyriaCapabilities") },
        { label: "Proveedor de IA", action: () => setView("lyriaProvider") },
        { label: "Voz", action: () => setView("lyriaVoice") },
        { label: "Privacidad", action: () => setView("lyriaPrivacy") },
        { label: "Historial de acciones", action: () => setView("lyriaActions") },
      ],
    },
    info: {
      title: t("information"),
      Icon: Info,
      items: [
        { label: t("about"), action: () => openInfo("about") },
        { label: t("contact"), action: () => openInfo("contact") },
        { label: t("reportProblem"), action: () => openInfo("report") },
        { label: t("suggestion"), action: () => openInfo("suggestion") },
      ],
    },
  };

  const back = () => setView(SCREEN_PARENTS[view] || null);
  const closeInfo = () => setInfoModal(null);

  if (!open && !infoModal) return null;

  const menuScreen = menuScreens[view];
  const SettingScreen = SETTING_SCREENS[view];

  return (
    <>
      {open && !view && (
        <DrawerMenu
          categories={Object.entries(menuScreens).map(([id, { title, Icon }]) => ({ id, title, Icon }))}
          onClose={onClose}
          onSelectCategory={setView}
          onOpenProfile={() => go("profile")}
          onLogin={login}
        />
      )}

      {open && menuScreen && (
        <DrawerScreen title={menuScreen.title} icon={menuScreen.Icon} onBack={back} onClose={onClose}>
          <MenuList items={menuScreen.items} />
        </DrawerScreen>
      )}

      {open && SettingScreen && <SettingScreen onBack={back} onClose={onClose} setView={setView} />}

      {infoModal === "about" && <TextInfoModal titleKey="about" textKey="aboutText" onClose={closeInfo} />}
      {infoModal === "contact" && <TextInfoModal titleKey="contact" textKey="contactText" onClose={closeInfo} />}
      {infoModal === "report" && <ReportModal onClose={closeInfo} />}
      {infoModal === "suggestion" && <SuggestionModal onClose={closeInfo} />}
    </>
  );
}
