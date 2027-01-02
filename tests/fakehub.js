// Для перевірки link.js у двох вкладках: замість GitHub спільне сховище браузера, замість інструмента удавана клавіатура MIDI.
// У консолі сторінки з ?debug: await (await import("/tests/fakehub.js")).join(); на комп'ютері ще .piano()
const K = "fakehub:", enc = (o, s = 200) => new Response(JSON.stringify(o), { status: s }), real = window.fetch.bind(window);
export async function join() {
  window.fetch = async (url, opt = {}) => {
    const u = String(url?.url || url); if (!u.startsWith("https://api.github.com/")) return real(url, opt);
    const p = u.split("/contents/")[1]; if (!p) return enc({ private: true }); const cur = JSON.parse(localStorage.getItem(K + p) || "null");
    if (opt.method !== "PUT") return cur ? enc(cur) : enc({}, 404); const b = JSON.parse(opt.body); if ((cur?.sha || undefined) !== b.sha) return enc({}, 409);
    localStorage.setItem(K + p, JSON.stringify({ sha: Math.random().toString(36).slice(2), content: b.content })); return enc({}, 201);
  };
  const st = await import("../js/core/store.js"); await st.connect("удаваний-ключ", "test/test"); return st.sync.state;
}
export async function piano() {
  const port = { name: "Удаване піаніно", state: "connected" }; navigator.requestMIDIAccess = async () => ({ inputs: new Map([[1, port]]) });
  await (await import("../js/audio/input.js")).startMidi(); return (...data) => port.onmidimessage({ data, timeStamp: performance.now() });
}
export function leave() { for (const k of Object.keys(localStorage)) if (k.startsWith(K) || k === "lad.sync") localStorage.removeItem(k); }
