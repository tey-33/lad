// Екран вправи на все вікно та спільні блоки: темп, результат, вибір способу гри.
import { h, put, icon, pct, dialog, toast } from "./dom.js";
import { input, startMidi, startMic, stopMic, midiSupported, onInputChange, setSens } from "../audio/input.js";
import { audio } from "../audio/sound.js";
import { track, local, saveLocal } from "../core/store.js";
import { advice } from "../core/evaluate.js";
import { legend, helpDialog, firstTime } from "./explain.js"; import { onMark } from "./keyboard.js";

let live = null;
export function stage({ title, exit, dots = 0, pos = 0, tall = false }) {
  closeStage(); document.body.classList.add("stage");
  const el = document.getElementById("main"), t0 = Date.now();
  const s = { cleanup: [], t0, last: Date.now(), active: 0 };
  s.title = h("h1", title); s.dots = h("div.dots", { "aria-hidden": "true" }); s.setDots = (n, p) => put(s.dots, Array.from({ length: n }, (_, i) => h(`i${i < p ? ".d" : i === p ? ".c" : ""}`)));
  if (dots) s.setDots(dots, pos);
  s.src = h("button.chip", { onclick: () => sourceDialog(), "aria-label": "Спосіб гри" }); s.body = h("div.s-body"); s.tools = h("div.s-tools"); s.kb = h(`div.s-kb${tall ? ".tall" : ""}`);
  s.lgs = h("div.lgs.s-lg"); s.legend = legend(s.lgs); onMark(s.legend.add); s.cleanup.push(() => onMark(null)); let topic = null;
  /** Яку підказку показує «?»; auto: відкрити її першого разу. */
  s.help = (key, auto) => { topic = key; if (auto && !s.quiet) firstTime(key); };
  const src = () => chip(s.src); src(); s.cleanup.push(onInputChange(src));
  put(el, h("div.s-top", h("button.gear", { "aria-label": "Вийти", onclick: () => exit() }, icon("close")), s.title, dots ? s.dots : null, h("button.gear.ask-h", { "aria-label": "Що тут робити", onclick: () => helpDialog(topic) }, "?"), s.src), s.body, s.tools, s.lgs, s.kb, h("div.s-foot"));
  // час занять рахуємо лише поки людина щось робить
  const beat = () => { s.active = Date.now(); }; for (const e of ["pointerdown", "keydown"]) { addEventListener(e, beat); s.cleanup.push(() => removeEventListener(e, beat)); } s.beat = beat; beat();
  const tm = setInterval(() => { const now = Date.now(); if (!document.hidden && now - s.active < 45000) s.acc = (s.acc || 0) + (now - s.last) / 1000; s.last = now; if (s.acc >= 15) { track({ sec: Math.round(s.acc) }); s.acc = 0; } }, 1000);
  // вкладку можуть закрити будь-якої миті: дописуємо час і рівні, щойно вона зникає з очей
  const flush = () => { const sec = Math.round(s.acc || 0); s.acc = 0; track(sec ? { sec } : {}); }, hide = () => { if (document.hidden) flush(); };
  addEventListener("pagehide", flush); document.addEventListener("visibilitychange", hide); s.cleanup.push(() => { clearInterval(tm); removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", hide); if (s.acc >= 1) flush(); });
  let wl; navigator.wakeLock?.request("screen").then((w) => { wl = w; }).catch(() => {}); s.cleanup.push(() => wl?.release?.().catch?.(() => {}));
  s.clear = () => { put(s.body); put(s.tools); put(s.kb); s.legend.clear(); s.run?.destroy(); s.run = null; for (const f of s.once || []) f(); s.once = []; s.tools.hidden = false; s.kb.hidden = false; };
  s.once = []; live = s; return s;
}
export function closeStage() { if (!live) return; const s = live; live = null; s.run?.destroy(); for (const f of [...(s.once || []), ...s.cleanup]) f(); document.body.classList.remove("stage"); }
export const liveStage = () => live;

const SRC = { midi: ["plug", "MIDI"], mic: ["mic", "Мікрофон"], touch: ["keys", "Екран"] };
export function chip(b) { const [i, t] = SRC[input.source]; return put(b, h(`span.led${input.source !== "touch" ? ".on" : ""}`), icon(i), h("span", t)); }

export function sourceDialog(after) {
  const list = h("div.stack"), ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); let raf, d;
  const draw = () => {
    const micT = { off: "Для акустичного піаніно й будь-якого синтезатора. Звук обробляється на пристрої й нікуди не надсилається.", asking: "Дозволь доступ до мікрофона у вікні браузера.", denied: "Браузер не дав доступу. Дозволь мікрофон для цього сайту в налаштуваннях браузера й спробуй знову.", unsupported: "Цей браузер не дає доступу до мікрофона.", error: "Мікрофон не запустився. Можливо, його зайняв інший застосунок.", on: "Слухає. Зіграй ноту: смужка має рухатися." }[input.micState];
    const midiT = !midiSupported() ? (ios ? "На iPhone та iPad Safari не підтримує MIDI. Увімкни мікрофон або грай з комп'ютера чи Android." : "Цей браузер не підтримує MIDI. Підійдуть Chrome або Edge.") : { idle: "Найточніший спосіб: видно силу й тривалість кожної ноти. Під'єднай інструмент кабелем USB.", none: "Дозвіл є, але інструмента не видно. Увімкни його й під'єднай кабель.", denied: "Браузер не дав доступу до MIDI. Дозволь його в налаштуваннях сайту.", on: `Під'єднано: ${input.midiNames.join(", ")}.` }[input.midiState];
    const row = (k, name, text, btn) => h("div.set", h("div", h("h3", name, input.source === k ? h("span.tag", { style: { "margin-left": "8px" } }, "зараз") : null), h("p.soft.small", text)), btn);
    put(list,
      row("midi", "Кабель USB (MIDI)", midiT, midiSupported() ? h("button.btn", { onclick: async () => { audio(); if (input.midiState === "on") { input.source = "midi"; draw(); } else { await startMidi(); draw(); } } }, input.midiState === "on" ? "Вибрати" : "Під'єднати") : null),
      input.midiState === "on" && input.source === "midi" ? h("div.stack", h("div.row", h("span", "Твою гру озвучує"), h("div.seg", { role: "group", "aria-label": "Твою гру озвучує" }, [[false, "Інструмент"], [true, "Застосунок"]].map(([v, t]) => h("button", { "aria-pressed": String(!!local.ownSound === v), onclick: () => { local.ownSound = v; saveLocal(); draw(); } }, t)))),
        h("p.soft.small", local.ownSound ? "Навушники встроми в цей пристрій: почуєш і свою гру, і метроном, і приклади. Гучність синтезатора зведи до нуля, щоб звук не двоївся." : "Навушники встроми в інструмент: почуєш свою гру. Метроном і приклади гратиме цей пристрій.")) : null,
      row("mic", "Мікрофон", micT, h("button.btn", { onclick: async () => { audio(); if (input.micState === "on") stopMic(); else await startMic(); draw(); } }, input.micState === "on" ? "Вимкнути" : "Увімкнути")),
      input.micState === "on" ? h("div.stack", h("div.meter", h("i", { id: "lvl" })), h("label.row.small", "Чутливість", h("input", { type: "range", min: 0.5, max: 2.5, step: 0.1, value: local.sens, oninput: (e) => { local.sens = +e.target.value; setSens(local.sens); saveLocal(); } }))) : null,
      row("touch", "Клавіші на екрані", "Працює будь-де. На комп'ютері грай також літерами: A S D F G H J K, чорні W E T Y U.", h("button.btn", { onclick: () => { stopMic(); input.source = "touch"; draw(); d.close(); } }, "Вибрати")));
  };
  draw(); const un = onInputChange(draw); d = dialog("На чому граєш", list);
  const lv = () => { const e = document.getElementById("lvl"); if (e) e.style.width = `${Math.min(100, Math.sqrt(input.level) * 260)}%`; raf = requestAnimationFrame(lv); }; lv();
  d.addEventListener("close", () => { un(); cancelAnimationFrame(raf); after?.(); });
}

export function tempoCtl(get, set, max = 200) {
  const out = h("output", String(get())), inp = h("input", { type: "range", min: 30, max, step: 1, value: get(), "aria-label": "Темп, ударів на хвилину", oninput: (e) => { out.textContent = e.target.value; set(+e.target.value); } });
  const el = h("label.tempo", h("span.soft.small", "Темп"), inp, out); el.sync = () => { inp.value = get(); out.textContent = get(); }; return el;
}

export function resultCard(rep, { title, extra } = {}) {
  const tips = advice(rep), name = title || (rep.score >= 0.98 ? "Чисто" : rep.score >= 0.93 ? "Майже чисто" : rep.score >= 0.85 ? "Добре, лишилися дрібниці" : rep.score >= 0.65 ? "Основа є" : "Поки сиро");
  return h("div.res.panel", h("h2", name), h("div.scores", h("div", h("b.num", pct(rep.pitch)), h("span", "правильні ноти")), rep.rhythm !== null ? h("div", h("b.num", pct(rep.rhythm)), h("span", "вчасно")) : null,
    rep.spreadMs !== undefined && rep.total > 3 ? h("div", h("b.num", `${rep.spreadMs} мс`), h("span", "розкид у ритмі")) : null), tips.length ? h("ul.tips", tips.map((t) => h("li", t))) : null, extra);
}
/** Показати результат цілком, коли панель кнопок уже змінила висоту. */
export const reveal = (el) => requestAnimationFrame(() => el.scrollIntoView({ block: "end" }));
export const doneNotes = (rep) => track({ notes: rep.total, ok: Math.round(rep.total * rep.pitch) });
export { toast };
