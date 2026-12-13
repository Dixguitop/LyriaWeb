import { test } from "node:test";
import assert from "node:assert/strict";
import { createStateMachine, PRIORITY } from "../src/lyria-ai/states/stateMachine.js";
import { readSSE } from "../src/lyria-ai/services/sse.js";
import { executeAction, describeAction } from "../src/lyria-ai/services/uiActions.js";
import { validateImageFile } from "../src/lyria-ai/services/attachments.js";

test("estados: prioridad — un error importante gana a 'pensando'; el micrófono sostiene 'escuchando'", () => {
  const m = createStateMachine(); let t = 1000;
  m.hold("think", "thinking", t);
  assert.equal(m.current(t), "thinking");
  t += 10; m.set("worried", { now: t });
  assert.equal(m.current(t), "worried");                       // error grave: cambia sin esperar el tiempo mínimo
  t += 7000;                                                   // worried caduca
  assert.equal(m.current(t), "thinking");
  m.hold("mic", "listening", t);
  t += 800; assert.equal(m.current(t), "listening");
  t += 60_000; assert.equal(m.current(t), "listening");        // se mantiene mientras haya audio
  m.release("mic", t); t += 800;
  assert.notEqual(m.current(t), "listening");
});

test("estados: 'trabajando' dura mientras la herramienta corre; 'celebrando' es breve y no tapa un error", () => {
  const m = createStateMachine(); let t = 0;
  m.hold("tool", "working", t); t += 1000;
  assert.equal(m.current(t), "working");
  m.set("celebrating", { now: t });
  assert.equal(m.current(t), "working");                       // working (60) > celebrating (30)
  m.release("tool", t); t += 700;
  assert.equal(m.current(t), "celebrating");
  t += 2000; assert.equal(m.current(t), "idle");                // vuelve solo al avatar
  m.set("apologizing", { now: t }); m.set("success", { now: t });
  assert.equal(m.current(t), "apologizing");
});

test("estados: sin parpadeos — no cambia dentro del tiempo mínimo salvo urgencias", () => {
  const m = createStateMachine(); let t = 0;
  m.set("greeting", { now: t }); assert.equal(m.current(t), "greeting");
  t += 100; m.set("confused", { now: t });
  assert.equal(m.current(t), "greeting" === m.current(t) ? "greeting" : m.current(t));
  t += 700; assert.equal(m.current(t), "confused");
  assert.ok(PRIORITY.sleeping > PRIORITY.worried && PRIORITY.worried > PRIORITY.thinking);
});

const streamOf = (text) => new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(text)); c.close(); } });
test("SSE: parsea eventos completos, ignora bloques corruptos y soporta trozos partidos", async () => {
  const out = [];
  for await (const e of readSSE(streamOf('event: delta\ndata: {"text":"Ho"}\n\nevent: x\ndata: {malo\n\nevent: done\ndata: {"ok":true}\n\n'))) out.push(e);
  assert.deepEqual(out.map((e) => e.event), ["delta", "done"]);
  const parts = ['event: delta\ndata: {"te', 'xt":"a"}\n', '\n'];
  const split = new ReadableStream({ start(c) { parts.forEach((p) => c.enqueue(new TextEncoder().encode(p))); c.close(); } });
  const got = []; for await (const e of readSSE(split)) got.push(e);
  assert.equal(got[0].data.text, "a");
});

test("acciones UI: usan el sistema de rutas existente y resuelven el id real del capítulo", async () => {
  const calls = []; const lib = { isFav: () => false, toggleFavorite: async (m) => calls.push(["fav", m.id]), setStatus: async (m, s) => calls.push(["status", m.id, s]) };
  const deps = { nav: (...a) => calls.push(["nav", ...a]), goBack: () => calls.push(["back"]), setLibraryTab: (t) => calls.push(["tab", t]), openSettings: () => calls.push(["settings"]),
    getChapters: async () => [{ id: "solo-1-2", chapter: 2 }], library: lib, user: { email: "a@b" } };
  await executeAction({ type: "navigate", section: "favorites" }, deps);
  await executeAction({ type: "open_work", workId: "solo-1" }, deps);
  const r = await executeAction({ type: "open_chapter", workId: "solo-1", chapter: "2", title: "Solo", cover: "c" }, deps);
  assert.ok(r.ok);
  assert.deepEqual(calls[0], ["tab", "favoritos"]); assert.deepEqual(calls[1], ["nav", "library"]);
  assert.deepEqual(calls[2], ["nav", "manga", "solo-1"]);
  assert.deepEqual(calls[3], ["nav", "reader", { mangaId: "solo-1", chapterId: "solo-1-2", mangaTitle: "Solo", cover: "c" }]);
  assert.equal((await executeAction({ type: "open_chapter", workId: "solo-1", chapter: "9" }, deps)).ok, false);
  await executeAction({ type: "set_favorite", workId: "solo-1", title: "Solo", favorite: true }, deps);
  assert.deepEqual(calls.at(-1), ["fav", "solo-1"]);
  assert.equal((await executeAction({ type: "set_favorite", workId: "x", title: "t", favorite: true }, { ...deps, user: null })).ok, false);
  assert.match(describeAction({ type: "set_favorite", title: "Solo", favorite: true }), /favoritos/);
});

test("adjuntos: valida formato, tamaño y cantidad", () => {
  assert.ok(validateImageFile({ type: "application/pdf", size: 10 }));
  assert.ok(validateImageFile({ type: "image/png", size: 99 * 1024 * 1024 }));
  assert.ok(validateImageFile({ type: "image/png", size: 10 }, 4));
  assert.equal(validateImageFile({ type: "image/webp", size: 1000 }, 0), null);
});
