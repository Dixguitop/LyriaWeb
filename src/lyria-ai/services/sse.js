// Lector de Server-Sent Events sobre fetch (POST). Devuelve objetos {event, data}.
// Los comentarios SSE (": ping", los latidos del servidor) no traen `data:` y se ignoran, pero `onChunk` se invoca con cada
// fragmento recibido para que quien llama pueda vigilar la inactividad.
export async function* readSSE(body, onChunk) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      onChunk?.();
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.search(/\r?\n\r?\n/)) !== -1) {
        const block = buf.slice(0, idx);
        buf = buf.slice(idx).replace(/^\r?\n\r?\n/, "");
        let event = "message"; const data = [];
        for (const line of block.split(/\r?\n/)) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
        }
        if (data.length) { try { yield { event, data: JSON.parse(data.join("\n")) }; } catch { /* bloque corrupto: se ignora */ } }
      }
    }
  } finally { reader.releaseLock?.(); }
}
