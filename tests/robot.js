// Робот для перевірки в браузері: сторінка з ?debug, потім (await import("./tests/robot.js")).go("#/lesson/u1.1")
// Проходить екран як учень: слухає підказку input.want, грає без помилок (або помиляється з імовірністю miss).
const st0 = window.setTimeout.bind(window), slp = (ms) => new Promise((r) => st0(r, ms)); let fast = false;
export function speed(k = 10) { if (!fast) { fast = true; window.setTimeout = (f, ms, ...a) => st0(f, (ms || 0) / k, ...a); } }
const hit = async (m) => { lad.press(m); await slp(8); lad.lift(m); };
export async function go(hash, { miss = 0, limit = 45000 } = {}) {
  const errs = [], onE = (e) => errs.push(e.message || String(e.reason)); addEventListener("error", onE); addEventListener("unhandledrejection", onE);
  const t0 = performance.now(), log = []; let seen = "", last = null; location.hash = hash; await slp(120);
  while (performance.now() - t0 < limit && lad.stage() && document.querySelector(".s-tools")) {
    const s = lad.stage(), run = s.run, Q = 480, title = document.querySelector(".s-body h1, .s-body h2, .s-body .big-q")?.textContent || ""; if (title !== seen) { seen = title; log.push(title); }
    if (/^(Заняття закінчено|На сьогодні досить|Урок пройдено|Дуже чисто|Добре попрацював|Складно, і це)/.test(title)) break; if (document.querySelector(".s-body .prof")) { log.push(document.querySelector(".s-body h1").textContent); break; }
    if (s.jam?.trade) { const j = s.jam; j.trade.notes.forEach((n) => { if (Math.random() >= miss) j.got.push({ midi: n.midi, b: n.b }); }); j.end(); await slp(20); continue; }
    if (s.jam) { const j = s.jam; j.F.segs.forEach((g) => { [g.ch.third, g.ch.seventh ?? g.ch.pcs[0]].forEach((p, i) => { if (Math.random() >= miss) j.rec.push([60 + p, g.b + (j.F.comp ? 0 : i), 0.8, 0.7]); }); }); j.end(); await slp(30); continue; }
    document.querySelectorAll("dialog[open]").forEach((d) => d.close()); const rate = document.querySelector(".s-body .res .seg button[aria-pressed=false]"); if (rate && !document.querySelector(".s-body .res .seg button[aria-pressed=true]")) { rate.click(); await slp(20); continue; }
    if (run?.state === "wait") { const x = run.m.expected[0]; if (Math.random() < miss) await hit(x.midi + 1); await hit(x.midi); await slp(4); continue; }
    if (run?.state === "tempo") { run.played = run.sel.steps.flatMap((q) => q.notes.filter(() => Math.random() >= miss).map((n) => ({ midi: n.midi, t: run.t0 + (q.t - run.sel.t0) * run.k, src: "midi" }))); run.finish(); await slp(20); continue; }
    if (run?.state === "demo") { run.stop(); continue; }
    const opt = [...document.querySelectorAll(".opts button")].filter((b) => !b.disabled); if (opt.length) { opt[Math.floor(Math.random() * opt.length)].click(); await slp(30); continue; }
    const w = lad.input.want; if (w?.length && w !== last && !s.kb.hidden && !run) { last = w; for (const m of w) { await hit(Math.random() < miss ? m + 1 : m); await slp(6); } await slp(60); continue; }
    const fwd = [...document.querySelectorAll(".s-tools .btn")].find((b) => b.textContent === "Далі" || (b.textContent === "Закінчити") || b.textContent === "Далі за планом"), main = fwd || document.querySelector(".s-tools .btn.main") || [...document.querySelectorAll(".s-tools .btn")].filter((b) => !/Ще раз|Показати|Не знаю|Послухати|Приклад|Ще коло|Темп|Стоп|навушник/.test(b.textContent)).at(-1); if (main && !main.disabled && !main.hidden && !document.querySelector(".s-tools").hidden) { main.click(); await slp(30); continue; } if (w === last && !run) last = null; await slp(60);
  }
  removeEventListener("error", onE); removeEventListener("unhandledrejection", onE); const over = document.documentElement.scrollWidth - innerWidth; return { hash, ok: performance.now() - t0 < limit, ms: Math.round(performance.now() - t0), errs, last: log.at(-1), n: log.length, over };
}
/** Ціле заняття дня з головної сторінки: лише кнопка «Почати заняття» і головні кнопки. */
export async function day(o = {}) {
  location.hash = "#/"; await slp(200); document.querySelector(".today .btn.main")?.click(); await slp(100); const log = [];
  for (let i = 0; i < 40 && lad.stage(); i++) { const r = await go("#/", o); log.push([document.querySelector(".s-top h1")?.textContent, r.last, r.ok, ...r.errs.filter((e) => !/ResizeObserver/.test(e))].join(" | ")); if (!r.ok || /^(Заняття закінчено|На сьогодні досить)/.test(r.last)) break; const b = document.querySelector(".s-tools .btn.main"); b?.click(); await slp(100); }
  return log;
}
