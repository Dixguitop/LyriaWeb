// Traduce acciones validadas por el servidor (ui_action) a llamadas del sistema de rutas EXISTENTE (nav/goBack…).
// Lógica pura: recibe las dependencias, no importa React. El servidor ya comprobó permisos y existencia; aquí solo se ejecuta.
export const SECTION_LABEL = { home: "Inicio", catalog: "Catálogo", search: "Búsqueda", library: "Biblioteca", favorites: "Favoritos", history: "Historial", calendar: "Calendario", profile: "Perfil", settings: "Ajustes de Lyria AI", back: "Volver" };

export function describeAction(a) {
  switch (a.type) {
    case "navigate": return `Ir a ${SECTION_LABEL[a.section] || a.section}${a.query ? ` («${a.query}»)` : ""}`;
    case "open_work": return `Abrir «${a.title}»`;
    case "open_chapter": return `Abrir el capítulo ${a.chapter} de «${a.title}»`;
    case "set_favorite": return `${a.favorite ? "Añadir a favoritos" : "Quitar de favoritos"}: «${a.title}»`;
    case "set_reading_status": return a.status === "none" ? `Quitar «${a.title}» de tus listas` : `Marcar «${a.title}» como «${a.status}»`;
    default: return "Acción";
  }
}

/**
 * @param deps { nav, goBack, setLibraryTab, openSettings, getChapters, library, user, notify }
 * @returns {Promise<{ok:boolean, message?:string, success?:boolean}>}
 */
export async function executeAction(action, deps) {
  const { nav, goBack, setLibraryTab, openSettings, getChapters, library, user } = deps;
  switch (action.type) {
    case "navigate": {
      switch (action.section) {
        case "home": nav("home"); break;
        case "catalog": nav("search", {}); break;
        case "search": nav("search", action.query ? { q: action.query } : {}); break;
        case "library": nav("library"); break;
        case "favorites": setLibraryTab("favoritos"); nav("library"); break;
        case "history": setLibraryTab("historial"); nav("library"); break;
        case "calendar": nav("calendar"); break;
        case "profile": nav("profile"); break;
        case "settings": openSettings(); break;
        case "back": goBack(); break;
        default: return { ok: false, message: "Sección desconocida." };
      }
      return { ok: true };
    }
    case "open_work": nav("manga", action.workId); return { ok: true };
    case "open_chapter": {
      const chapters = await getChapters(action.workId);
      const wanted = String(action.chapter);
      const found = chapters.find((c) => String(c.chapter) === wanted) || chapters.find((c) => wanted !== "" && Number(c.chapter) === Number(wanted));
      if (!found) return { ok: false, message: `El capítulo ${wanted} no está disponible.` };
      nav("reader", { mangaId: action.workId, chapterId: found.id, mangaTitle: action.title, cover: action.cover });
      return { ok: true };
    }
    case "set_favorite": {
      if (!user) return { ok: false, message: "Inicia sesión para usar tu biblioteca." };
      const manga = { id: action.workId, title: action.title, cover: action.cover };
      if (library.isFav(manga.id) !== action.favorite) await library.toggleFavorite(manga);
      return { ok: true, success: true };
    }
    case "set_reading_status": {
      if (!user) return { ok: false, message: "Inicia sesión para usar tu biblioteca." };
      await library.setStatus({ id: action.workId, title: action.title, cover: action.cover }, action.status === "none" ? null : action.status);
      return { ok: true, success: true };
    }
    default: return { ok: false, message: "Acción no soportada." };
  }
}
