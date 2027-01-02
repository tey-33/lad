// Екран вправи на все вікно та спільні блоки: темп, результат, вибір способу гри.
import { h, put, icon, pct, dialog, toast } from "./dom.js";
import { input, listen, startMidi, startMic, stopMic, midiSupported, onInputChange, setSens } from "../audio/input.js";
import { audio, awake } from "../audio/sound.js"; import { link, linkSupported, startHost, startGuest, unlink, routeSound } from "../audio/link.js";
import { track, local, saveLocal } from "../core/store.js";
import { advice } from "../core/evaluate.js"; import { judgeCharacter, usualOf } from "../core/character.js"; import { shiftTitle, shiftText, shiftHint } from "../core/shift.js"; import { barNo } from "../core/score.js"; import { noteName, spell } from "../core/theory.js";
import { legend, helpDialog, firstTime } from "./explain.js"; import { onMark } from "./keyboard.js";

let live = null;
/** Телефон: на весь екран і боком одним дотиком. iPhone цього не вміє, там досить повернути телефон. */
const wideBtn = () => (document.documentElement.requestFullscreen && matchMedia("(pointer: coarse)").matches ? h("button.gear", { "aria-label": "На весь екран, боком", onclick: async () => { try { if (document.fullscreenElement) return await document.exitFullscreen(); await document.documentElement.requestFullscreen(); await screen.orientation?.lock?.("landscape"); } catch {} } }, icon("wide")) : null);
export function stage({ title, exit, dots = 0, pos = 0, tall = false }) {
  closeStage(); document.body.classList.add("stage"); awake("stage", true);
  const el = document.getElementById("main"), t0 = Date.now();
  const s = { cleanup: [], t0, last: Date.now(), active: 0 };
  s.title = h("h1", title); s.dots = h("div.dots", { "aria-hidden": "true" }); s.setDots = (n, p) => put(s.dots, Array.from({ length: n }, (_, i) => h(`i${i < p ? ".d" : i === p ? ".c" : ""}`)));
  if (dots) s.setDots(dots, pos);
  s.src = h("button.chip", { onclick: () => sourceDialog(), "aria-label": "Спосіб гри" }); s.body = h("div.s-body"); s.tools = h("div.s-tools"); s.kb = h(`div.s-kb${tall ? ".tall" : ""}`);
  s.lgs = h("div.lgs.s-lg"); s.legend = legend(s.lgs); onMark(s.legend.add); s.cleanup.push(() => onMark(null)); let topic = null;
  /** Яку підказку показує «?»; auto: відкрити її першого разу. */
  s.help = (key, auto) => { topic = key; if (auto && !s.quiet) firstTime(key); };
  const src = () => chip(s.src); src(); s.cleanup.push(onInputChange(src));
  put(el, h("div.s-top", h("button.gear", { "aria-label": "Вийти", onclick: () => exit() }, icon("close")), s.title, dots ? s.dots : null, h("button.gear.ask-h", { "aria-label": "Що тут робити", onclick: () => helpDialog(topic) }, "?"), wideBtn(), s.src), s.body, s.tools, s.lgs, s.kb, h("div.s-foot"));
  // час занять рахуємо лише поки людина щось робить
  const beat = () => { s.active = Date.now(); }; for (const e of ["pointerdown", "keydown", "wheel"]) { addEventListener(e, beat); s.cleanup.push(() => removeEventListener(e, beat)); } s.beat = beat; beat();
  s.cleanup.push(listen((e) => { if (e.type === "on") beat(); })); // довга гра без дотиків до екрана теж рахується
  const tm = setInterval(() => { const now = Date.now(); if (!document.hidden && now - s.active < 45000) s.acc = (s.acc || 0) + Math.min(2, (now - s.last) / 1000); // телефон спав: його сон не заняття
    s.last = now; if (s.acc >= 15) { track({ sec: Math.round(s.acc) }); s.acc = 0; } }, 1000);
  // вкладку можуть закрити будь-якої миті: дописуємо час і рівні, щойно вона зникає з очей
  const flush = () => { const sec = Math.round(s.acc || 0); s.acc = 0; track(sec ? { sec } : {}); }, hide = () => { if (document.hidden) flush(); };
  addEventListener("pagehide", flush); document.addEventListener("visibilitychange", hide); s.cleanup.push(() => { clearInterval(tm); removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", hide); if (s.acc >= 1) flush(); });
  let wl; navigator.wakeLock?.request("screen").then((w) => { wl = w; }).catch(() => {}); s.cleanup.push(() => wl?.release?.().catch?.(() => {}));
  s.clear = () => { put(s.body); put(s.tools); put(s.kb); s.legend.clear(); s.run?.destroy(); s.run = null; for (const f of s.once || []) f(); s.once = []; s.tools.hidden = false; s.kb.hidden = false; };
  s.once = []; live = s; return s;
}
export function closeStage() { if (!live) return; const s = live; live = null; s.run?.destroy(); for (const f of [...(s.once || []), ...s.cleanup]) f(); document.body.classList.remove("stage"); awake("stage", false); }
export const liveStage = () => live;

const SRC = { midi: ["plug", "MIDI"], mic: ["mic", "Мікрофон"], touch: ["keys", "Екран"] };
export function chip(b) { const look = link.role === "guest" && link.state === "wait", [i, t] = look ? ["plug", "Шукаю ПК"] : input.remote ? ["plug", "Через ПК"] : SRC[input.source]; return put(b, h(`span.led${look ? ".err" : input.source !== "touch" ? ".on" : ""}`), icon(i), h("span", t)); }
const wayText = () => (link.way === null ? "" : ` Натискання доходить за ${link.way < 1 ? "1" : Math.round(link.way)} мс.${link.way > 25 ? " Це забагато: підійди ближче до роутера або ввімкни Wi-Fi 5 ГГц." : ""}`);
/** Комп'ютер із кабелем віддає екран телефонові. Поки вікно відкрите, натискання йдуть туди. */
export function hostDialog() {
  const st = h("p"), d = dialog("Екран на телефоні", h("div.row.linkst", h("span.led"), st),
    h("ol.tips", h("li", "Відкрий «Лад» на телефоні в тій самій мережі Wi-Fi."), h("li", "Натисни там кнопку вгорі праворуч."), h("li", "У рядку «Кабель через комп'ютер» натисни «Під'єднати».")),
    h("p.soft.small", "Не закривай це вікно й кришку ноутбука. Звук твоєї гри вибирають на телефоні: його може давати інструмент або цей комп'ютер."));
  let wl; navigator.wakeLock?.request("screen").then((w) => { wl = w; }).catch(() => {});
  const led = d.querySelector(".led"), draw = () => { led.className = `led${link.state === "on" ? " on" : link.error ? " err" : ""}`; st.textContent = link.error || (link.state === "on" ? `Телефон під'єднано.${wayText()}` : "Чекаю на телефон"); };
  const un = onInputChange(draw), id = setInterval(draw, 1000); startHost(); draw();
  d.addEventListener("close", () => { un(); clearInterval(id); wl?.release?.().catch?.(() => {}); unlink(); });
}

export function sourceDialog(after) {
  const list = h("div.stack"), droid = /Android/.test(navigator.userAgent), ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); let raf, d;
  const pcT = () => link.error || (input.remote ? `Під'єднано.${wayText()}` : link.role === "guest" ? "Шукаю комп'ютер. Там має бути відкрито вікно «Екран на телефоні»." : "Кабель у ноутбуці, а екран тут. На ноутбуці відкрий «Лад», натисни «MIDI» вгорі, потім «Показувати на телефоні».");
  const draw = () => {
    const micT = { off: "Для акустичного піаніно й будь-якого синтезатора. Звук обробляється на пристрої й нікуди не надсилається.", asking: "Дозволь доступ до мікрофона у вікні браузера.", denied: "Браузер не дав доступу. Дозволь мікрофон для цього сайту в налаштуваннях браузера й спробуй знову.", unsupported: "Цей браузер не дає доступу до мікрофона.", error: "Мікрофон не запустився. Можливо, його зайняв інший застосунок.", on: "Слухає. Зіграй ноту: смужка має рухатися." }[input.micState];
    const midiT = !midiSupported() ? (ios ? "iPhone та iPad кабелю не приймають. Під'єднай його до комп'ютера й вибери «Кабель через комп'ютер» нижче." : "Цей браузер не підтримує MIDI. Підійдуть Chrome або Edge.") : { idle: `Найточніший спосіб: видно силу й тривалість кожної ноти. Під'єднай інструмент кабелем USB.${droid ? " Телефон теж може прийняти кабель: через перехідник USB-C (OTG)." : ""}`, none: "Дозвіл є, але інструмента не видно. Увімкни його й під'єднай кабель.", denied: "Браузер не дав доступу до MIDI. Дозволь його в налаштуваннях сайту.", on: `Під'єднано: ${input.midiNames.join(", ")}.` }[input.midiState];
    const row = (k, name, text, btn) => h("div.set", h("div", h("h3", name, (input.remote ? "pcmidi" : input.source) === k ? h("span.tag", { style: { "margin-left": "8px" } }, "зараз") : null), h("p.soft.small", text)), btn);
    put(list,
      input.remote ? null : row("midi", "Кабель USB (MIDI)", midiT, midiSupported() ? h("button.btn", { onclick: async () => { audio(); if (link.role) unlink(true); if (input.midiState === "on") { input.source = "midi"; draw(); } else { await startMidi(); draw(); } } }, input.midiState === "on" ? "Вибрати" : "Під'єднати") : null),
      input.midiState === "on" && !input.remote ? h("div.set", h("div", h("h3", "Екран на телефоні"), h("p.soft.small", "Кабель лишається тут, а ноти й вправи видно на телефоні.")), h("button.btn", { onclick: () => { d.close(); hostDialog(); } }, "Показувати на телефоні")) : null,
      input.midiState !== "on" && linkSupported() ? row("pcmidi", "Кабель через комп'ютер", pcT(), h("button.btn", { disabled: link.role === "guest" && link.state === "wait", onclick: () => { audio(); if (input.remote) { unlink(true); return; } stopMic(); startGuest(); } }, input.remote ? "Від'єднати" : "Під'єднати")) : null,
      input.source === "midi" && !input.remote && input.midiState === "on" ? h("div.stack", h("div.row", h("span", "Твою гру озвучує"), h("div.seg", { role: "group", "aria-label": "Твою гру озвучує" }, [[false, "Інструмент"], [true, "Застосунок"]].map(([v, t]) => h("button", { "aria-pressed": String(!!local.ownSound === v), onclick: () => { local.ownSound = v; saveLocal(); draw(); } }, t)))),
        h("p.soft.small", local.ownSound ? "Навушники встроми в цей пристрій: почуєш і свою гру, і метроном, і приклади. Гучність синтезатора зведи до нуля, щоб звук не двоївся." : "Навушники встроми в інструмент: почуєш свою гру. Метроном і приклади гратиме цей пристрій.")) : null,
      input.remote ? h("div.stack", h("div", h("p", { style: { "margin-bottom": "6px" } }, "Твою гру озвучує"), h("div.seg.fit", { role: "group", "aria-label": "Твою гру озвучує" }, [[false, "Інструмент"], ["pc", "Комп'ютер"], [true, "Телефон"]].map(([v, t]) => h("button", { "aria-pressed": String((local.ownSound || false) === v), onclick: () => { local.ownSound = v; saveLocal(); routeSound(); draw(); } }, t)))),
        h("p.soft.small", { false: "Без жодної затримки. Навушники встроми в інструмент. Метроном і приклади гратиме телефон.", pc: "Навушники встроми в комп'ютер: там буде і твоя гра, і метроном, і приклади. Гучність синтезатора зведи до нуля.", true: "Навушники встроми в телефон, гучність синтезатора зведи до нуля. Тут затримка найбільша: телефони озвучують натискання повільніше за комп'ютер." }[String(local.ownSound || false)])) : null,
      row("mic", "Мікрофон", micT, h("button.btn", { onclick: async () => { audio(); if (link.role) unlink(true); if (input.micState === "on") stopMic(); else await startMic(); draw(); } }, input.micState === "on" ? "Вимкнути" : "Увімкнути")),
      input.micState === "on" ? h("div.stack", h("div.meter", h("i", { id: "lvl" })), h("label.row.small", "Чутливість", h("input", { type: "range", min: 0.5, max: 2.5, step: 0.1, value: local.sens, oninput: (e) => { local.sens = +e.target.value; setSens(local.sens); saveLocal(); } }))) : null,
      row("touch", "Клавіші на екрані", "Працює будь-де. На комп'ютері грай також літерами: A S D F G H J K, чорні W E T Y U.", h("button.btn", { onclick: () => { stopMic(); if (link.role) unlink(true); input.source = "touch"; draw(); d.close(); } }, "Вибрати")));
  };
  draw(); const un = onInputChange(draw); d = dialog("На чому граєш", list);
  const lv = () => { const e = document.getElementById("lvl"); if (e) e.style.width = `${Math.min(100, Math.sqrt(input.level) * 260)}%`; raf = requestAnimationFrame(lv); }; lv();
  d.addEventListener("close", () => { un(); cancelAnimationFrame(raf); after?.(); });
}

export function tempoCtl(get, set, max = 200) {
  const out = h("output", String(get())), inp = h("input", { type: "range", min: 30, max, step: 1, value: get(), "aria-label": "Темп, ударів на хвилину", oninput: (e) => { out.textContent = e.target.value; set(+e.target.value); } });
  const el = h("label.tempo", h("span.soft.small", "Темп"), inp, out); el.sync = () => { inp.value = get(); out.textContent = get(); }; return el;
}

/** Характер зіграного: рахуємо один раз і запам'ятовуємо звичну силу людини на цьому пристрої. */
export function soulOf(rep, score) {
  if (rep.soul !== undefined) return rep.soul; const id = score?.id; rep.soul = score ? judgeCharacter(id, rep, score, { usual: usualOf(local.loud, id) }) : null;
  if (rep.soul?.level) { const l = Object.entries({ ...local.loud, [id]: Math.round(rep.soul.level) }); local.loud = Object.fromEntries(l.slice(-20)); saveLocal(); } return rep.soul;
}
const soulBox = (c) => h("div.soul", h("h3", `Характер: ${c.w}`), c.items.length ? h("ul", c.items.map((x) => h(`li${x.ok ? ".ok" : ""}`, x.ok ? icon("check") : h("i"), h("span", x.t, h("span.sr", x.ok ? ", вийшло" : ", ще ні"))))) : null, h("p", c.say));
export function resultCard(rep, { title, extra, score } = {}) {
  const soul = soulOf(rep, score);
  const tips = advice(rep, score ? { bar: (b) => barNo(score, b), name: (m) => noteName(spell(m, score.keySig?.fifths || 0), local.names) } : {}), name = title || (rep.score >= 0.98 ? "Чисто" : rep.score >= 0.93 ? "Майже чисто" : rep.score >= 0.85 ? "Добре, лишилися дрібниці" : rep.score >= 0.65 ? "Основа є" : "Поки сиро");
  return h("div.res.panel", h("h2", name), h("div.scores", h("div", h("b.num", pct(rep.pitch)), h("span", "правильні ноти")), rep.rhythm !== null ? h("div", h("b.num", pct(rep.rhythm)), h("span", "вчасно")) : null,
    rep.spreadMs !== undefined && rep.total > 3 ? h("div", h("b.num", `${rep.spreadMs} мс`), h("span", "розкид у ритмі")) : null), tips.length ? h("ul.tips", tips.map((t) => h("li", t))) : null, soul ? soulBox(soul) : null, extra);
}
/** Усю гру зсунуто на кілька півтонів: це не помилки, тож пояснюємо й не рахуємо. */
export const shiftBox = (d) => h("div.res.panel.stack", h("h2", shiftTitle(d)), h("p", shiftText(d)));
export const wrongText = (r) => (r.shift ? shiftHint(r.shift) : r.kind === "octave" ? "Та сама нота, інша октава." : "Інша клавіша.");
/** Показати результат цілком, коли панель кнопок уже змінила висоту. */
export const reveal = (el) => requestAnimationFrame(() => el.scrollIntoView({ block: "end" }));
export const doneNotes = (rep) => track({ notes: rep.total, ok: Math.round(rep.total * rep.pitch) });
export { toast };
