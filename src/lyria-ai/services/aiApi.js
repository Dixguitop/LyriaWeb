import { API_URL } from "../../constants/api.js";
import { authHeaders } from "../../services/api.js";
import { readSSE } from "./sse.js";

// Cliente HTTP de Lyria AI. La sesión (JWT) viaja en cabecera; las API keys NUNCA se guardan en el navegador:
// solo se envían una vez al servidor al guardarlas/validarlas y no se vuelven a recibir (solo versión enmascarada).
async function request(path, { method = "GET", body, signal } = {}) {
  const headers = { "Content-Type": "application/json", ...(await authHeaders()) };
  if (!headers.Authorization) { const e = new Error("Inicia sesión para usar Lyria AI."); e.code = "login_required"; throw e; }
  let res;
  try { res = await fetch(`${API_URL}/ai${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, signal }); }
  catch (err) { if (signal?.aborted) throw err; const e = new Error("No se pudo conectar con el servidor."); e.code = "network"; throw e; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || `Error ${res.status}`); e.status = res.status; e.code = data.code; e.data = data; throw e; }
  return data;
}

export const aiApi = {
  state: () => request("/state"),
  updateSettings: (settings) => request("/settings", { method: "PUT", body: { settings } }),
  validateKey: (provider, apiKey) => request("/keys/validate", { method: "POST", body: { provider, apiKey } }),
  saveKey: (provider, apiKey) => request(`/keys/${provider}`, { method: "PUT", body: { apiKey } }),
  deleteKey: (provider) => request(`/keys/${provider}`, { method: "DELETE" }),
  setKeyMode: (provider, mode) => request(`/keys/${provider}/mode`, { method: "PUT", body: { mode } }),
  models: (provider) => request(`/provider/models?provider=${encodeURIComponent(provider)}`),
  preflight: (provider, model) => request("/provider/preflight", { method: "POST", body: { provider, model } }),
  switchProvider: (provider, model, conversationId) => request("/provider/switch", { method: "POST", body: { provider, model, conversationId, confirm: true } }).catch((e) => { if (e.status === 409 && e.data?.preflight) return e.data; throw e; }),
  conversations: () => request("/conversations"),
  conversation: (id) => request(`/conversations/${id}`),
  renameConversation: (id, title) => request(`/conversations/${id}`, { method: "PATCH", body: { title } }),
  deleteConversation: (id) => request(`/conversations/${id}`, { method: "DELETE" }),
  deleteAllConversations: () => request("/conversations", { method: "DELETE" }),
  actions: () => request("/actions"),
  postAction: (type, description, status) => request("/actions", { method: "POST", body: { type, description, status } }),
  clearActions: () => request("/actions", { method: "DELETE" }),
  memory: () => request("/memory"),
  clearMemory: () => request("/memory", { method: "DELETE" }),
  resetFamiliarity: () => request("/familiarity/reset", { method: "POST" }),
};

// Chat con respuestas progresivas (SSE sobre POST). Cancelable con AbortController.
export async function* streamChat(body, signal) {
  const headers = { "Content-Type": "application/json", ...(await authHeaders()) };
  if (!headers.Authorization) { const e = new Error("Inicia sesión para usar Lyria AI."); e.code = "login_required"; throw e; }
  let res;
  try { res = await fetch(`${API_URL}/ai/chat`, { method: "POST", headers, body: JSON.stringify(body), signal }); }
  catch (err) { if (signal?.aborted) throw err; const e = new Error("No se pudo conectar con el servidor."); e.code = "network"; throw e; }
  if (!res.ok || !res.body) { const d = await res.json().catch(() => ({})); const e = new Error(d.error || `Error ${res.status}`); e.status = res.status; e.code = d.code; throw e; }
  for await (const ev of readSSE(res.body)) yield ev;
}

export const liveWsUrl = () => API_URL.replace(/^http/, "ws").replace(/\/?$/, "") + "/ai/live";
