import AppearanceScreen from "../settings/screens/AppearanceScreen.jsx";
import ThemeScreen from "../settings/screens/ThemeScreen.jsx";
import FontScreen from "../settings/screens/FontScreen.jsx";
import WallpaperScreen from "../settings/screens/WallpaperScreen.jsx";
import AccentScreen from "../settings/screens/AccentScreen.jsx";
import DensityScreen from "../settings/screens/DensityScreen.jsx";
import AmoledScreen from "../settings/screens/AmoledScreen.jsx";
import LibraryViewScreen from "../settings/screens/LibraryViewScreen.jsx";
import TabOrderScreen from "../settings/screens/TabOrderScreen.jsx";
import ReaderPrefsScreen from "../settings/screens/ReaderPrefsScreen.jsx";
import LanguageScreen from "../settings/screens/LanguageScreen.jsx";
import NotificationsScreen from "../settings/screens/NotificationsScreen.jsx";
import { LyriaAssistantScreen, LyriaCapabilitiesScreen, LyriaProviderScreen, LyriaVoiceScreen, LyriaPrivacyScreen, LyriaActionsScreen } from "../../lyria-ai/settings/LyriaSettingsScreens.jsx";

export const SETTING_SCREENS = {
  appearance: AppearanceScreen,
  theme: ThemeScreen,
  font: FontScreen,
  wallpaper: WallpaperScreen,
  accent: AccentScreen,
  density: DensityScreen,
  amoled: AmoledScreen,
  libraryView: LibraryViewScreen,
  tabOrder: TabOrderScreen,
  reader: ReaderPrefsScreen,
  language: LanguageScreen,
  notifications: NotificationsScreen,
  lyriaAssistant: LyriaAssistantScreen,
  lyriaCapabilities: LyriaCapabilitiesScreen,
  lyriaProvider: LyriaProviderScreen,
  lyriaVoice: LyriaVoiceScreen,
  lyriaPrivacy: LyriaPrivacyScreen,
  lyriaActions: LyriaActionsScreen,
};

export const SCREEN_PARENTS = {
  appearance: "personalization",
  reader: "personalization",
  language: "config",
  notifications: "config",
  theme: "appearance",
  font: "appearance",
  wallpaper: "appearance",
  accent: "appearance",
  density: "appearance",
  amoled: "appearance",
  libraryView: "appearance",
  tabOrder: "appearance",
  lyriaAssistant: "lyriaAi",
  lyriaCapabilities: "lyriaAi",
  lyriaProvider: "lyriaAi",
  lyriaVoice: "lyriaAi",
  lyriaPrivacy: "lyriaAi",
  lyriaActions: "lyriaAi",
};
