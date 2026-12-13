# Lyria AI — frontend (`src/lyria-ai/`)

```
lyria-ai/
  assets/{avatar,expressions,special-screens}/*.webp   ilustraciones oficiales (WebP SIN pérdida, píxeles idénticos a los PNG)
  assets/registry.js        ÚNICO registro estado → imagen (+ recursos pendientes → avatar)
  states/stateMachine.js    controlador de estados: prioridades, hold/release, ttl, tiempo mínimo
  hooks/                    LyriaAIProvider (ajustes + estados + acciones), useChat, libraryTabBus
  services/                 aiApi (REST+SSE), voiceClient (micrófono/PCM/WS + TTS), uiActions, attachments, sse
  components/               LyriaFab, LyriaChat, LyriaAssistant, SpecialScreen, WorkCard, ConfirmCard, VoicePanel, LyriaPortrait
  settings/                 pantallas Ajustes → Lyria AI + diálogo de cambio de proveedor
  lyria-ai.css
```

## Cambios en archivos existentes (reescritos completos)
`components/layout/AppLayout.jsx` (monta provider + asistente; abre ajustes de Lyria), `components/navigation/SideDrawer.jsx` (categoría «Lyria AI», `initialView`), `components/navigation/drawerScreens.js` (6 pantallas), `pages/LibraryPage.jsx` (pestaña inicial desde Lyria), `main.jsx` (CSS), `package.json` (script `test`).
No se tocó nada del sistema de rutas, auth, catálogo ni de la mascota/ilustraciones actuales del sitio.

## Estados ↔ cuándo cambian
`greeting` al abrir el chat · `thinking` hasta el primer texto · `working` mientras corre una herramienta · `reading` al consultar el catálogo · `confused` si no hay resultados · `success`/`celebrating` tras abrir/confirmar · `apologizing`/`worried` en errores · `listening` mientras el micrófono está activo · `sleeping` solo por botón (Modo descanso).
Pantallas completas: `worried` (automática solo en errores graves y si «Notificaciones visuales» está activo), `sleeping` / `reading` / `explaining` por acción del usuario (botones del chat). Todas se cierran con ✕, Escape o tocando el fondo.

## Notas
- Las API keys nunca se guardan en el navegador (solo se envían una vez al servidor).
- `npm test` ejecuta pruebas de la lógica pura (estados, SSE, acciones, adjuntos).
