import { liveWsUrl } from "./aiApi.js";
import { readStorage } from "../../services/storageService.js";

// Voz bidireccional en tiempo real (Gemini Live a través del servidor de Lyria; la API key nunca llega al navegador).
// - El micrófono NO se activa hasta que el usuario pulsa el botón y concede el permiso.
// - Entrada: PCM 16-bit 16 kHz en streaming. Salida: PCM 24 kHz reproducido sin esperar a que termine la respuesta.
// - stop() libera micrófono, AudioContexts y WebSocket.
const WORKLET = `
class Pcm extends AudioWorkletProcessor {
  constructor(){ super(); this.buf = []; this.n = 0; }
  process(inputs){
    const ch = inputs[0] && inputs[0][0]; if(!ch) return true;
    this.buf.push(new Float32Array(ch)); this.n += ch.length;
    if(this.n >= 1600){
      const all = new Float32Array(this.n); let o = 0; for(const b of this.buf){ all.set(b,o); o += b.length; }
      this.buf = []; this.n = 0; this.port.postMessage(all, [all.buffer]);
    }
    return true;
  }
}
registerProcessor('pcm-capture', Pcm);`;

const toB64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));

function downsample(f32, from, to) {
  if (from === to) return f32;
  const ratio = from / to, len = Math.floor(f32.length / ratio), out = new Float32Array(len);
  for (let i = 0; i < len; i++) { const a = Math.floor(i * ratio), b = Math.min(f32.length, Math.floor((i + 1) * ratio)); let sum = 0; for (let j = a; j < b; j++) sum += f32[j]; out[i] = sum / Math.max(1, b - a); }
  return out;
}
const toPcm16 = (f32) => { const o = new Int16Array(f32.length); for (let i = 0; i < f32.length; i++) { const v = Math.max(-1, Math.min(1, f32[i])); o[i] = v < 0 ? v * 0x8000 : v * 0x7fff; } return new Uint8Array(o.buffer); };

/** @param handlers { onStatus(status), onEvent(msg), onLevel(0..1), onError(message) }  status: connecting|ready|listening|speaking|thinking|closed */
export async function startVoice({ clientContext, handlers }) {
  const session = await readStorage("session");
  if (!session?.token) throw new Error("Inicia sesión para usar la voz.");
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Tu navegador no permite usar el micrófono.");
  handlers.onStatus("connecting");

  // Permiso de micrófono: se pide aquí, tras el gesto del usuario.
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch { handlers.onStatus("closed"); throw new Error("No se concedió el permiso del micrófono."); }

  let closed = false, ws = null, inCtx = null, outCtx = null, node = null, srcNode = null, analyser = null, raf = 0, ready = false, muted = false;
  const playing = new Set(); let nextTime = 0;

  const cleanup = () => {
    if (closed) return; closed = true;
    cancelAnimationFrame(raf);
    try { node?.port && (node.port.onmessage = null); node?.disconnect(); srcNode?.disconnect(); } catch { /* */ }
    stream.getTracks().forEach((t) => t.stop());
    playing.forEach((s) => { try { s.stop(); } catch { /* */ } }); playing.clear();
    inCtx?.close().catch(() => {}); outCtx?.close().catch(() => {});
    try { ws?.readyState <= 1 && ws.close(); } catch { /* */ }
    handlers.onStatus("closed");
  };

  const stopPlayback = () => { playing.forEach((s) => { try { s.stop(); } catch { /* */ } }); playing.clear(); nextTime = 0; };

  const play = (b64) => {
    const bytes = fromB64(b64); const i16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
    const f32 = new Float32Array(i16.length); for (let i = 0; i < i16.length; i++) f32[i] = i16[i] / 0x8000;
    const buf = outCtx.createBuffer(1, f32.length, 24000); buf.copyToChannel(f32, 0);
    const src = outCtx.createBufferSource(); src.buffer = buf; src.connect(outCtx.destination);
    const at = Math.max(outCtx.currentTime + 0.02, nextTime); src.start(at); nextTime = at + buf.duration;
    playing.add(src); src.onended = () => { playing.delete(src); if (!playing.size && ready && !closed) handlers.onStatus("listening"); };
  };

  try {
    inCtx = new AudioContext({ sampleRate: 16000 }); outCtx = new AudioContext({ sampleRate: 24000 });
    await inCtx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" })));
    srcNode = inCtx.createMediaStreamSource(stream);
    node = new AudioWorkletNode(inCtx, "pcm-capture");
    analyser = inCtx.createAnalyser(); analyser.fftSize = 512;
    srcNode.connect(analyser); srcNode.connect(node);
  } catch { cleanup(); throw new Error("No se pudo iniciar el audio en este navegador."); }

  ws = new WebSocket(liveWsUrl());
  ws.onopen = () => ws.send(JSON.stringify({ type: "auth", token: session.token, clientContext }));
  ws.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch { return; }
    switch (m.type) {
      case "ready": ready = true; handlers.onStatus("listening"); break;
      case "audio": handlers.onStatus("speaking"); play(m.data); break;
      case "interrupted": stopPlayback(); handlers.onStatus("listening"); break;
      case "state": if (m.state === "thinking") handlers.onStatus("thinking"); break;
      case "error": handlers.onError(m.message || "Error de voz"); break;
      case "closed": cleanup(); break;
      default: handlers.onEvent?.(m);   // transcript, cards, ui_action, visual
    }
  };
  ws.onerror = () => handlers.onError("Se perdió la conexión con el servicio de voz.");
  ws.onclose = () => cleanup();

  node.port.onmessage = (e) => {
    if (!ready || muted || ws.readyState !== 1) return;
    const pcm = toPcm16(downsample(e.data, inCtx.sampleRate, 16000));
    ws.send(JSON.stringify({ type: "audio", data: toB64(pcm) }));
  };
  const data = new Uint8Array(analyser.fftSize);
  const tick = () => { if (closed) return; analyser.getByteTimeDomainData(data); let s = 0; for (const v of data) { const x = (v - 128) / 128; s += x * x; } handlers.onLevel?.(Math.min(1, Math.sqrt(s / data.length) * 4)); raf = requestAnimationFrame(tick); };
  tick();

  return {
    stop() { try { ws.readyState === 1 && ws.send(JSON.stringify({ type: "end" })); } catch { /* */ } cleanup(); },
    interrupt() { stopPlayback(); },         // corta la reproducción local de inmediato
    setMuted(v) { muted = v; },
    sendText(text) { if (ready && ws.readyState === 1) ws.send(JSON.stringify({ type: "text", text })); },
  };
}

// Respuestas habladas del chat de texto (Web Speech API del navegador: funciona con cualquier proveedor).
export const ttsSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;
export function speak(text, { voiceURI, rate = 1 } = {}) {
  if (!ttsSupported() || !text) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[*_`#>]/g, ""));
  u.rate = rate; u.lang = "es-ES";
  const v = voiceURI && window.speechSynthesis.getVoices().find((x) => x.voiceURI === voiceURI);
  if (v) { u.voice = v; u.lang = v.lang; }
  window.speechSynthesis.speak(u);
}
export const stopSpeaking = () => { if (ttsSupported()) window.speechSynthesis.cancel(); };
