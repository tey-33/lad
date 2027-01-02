// Джазові екрани: джем із супроводом, запис і розбір соло, перекличка, знаки акордів, джазовий слух, гами.
import { h, put, icon, seg, dialog, pct, toast } from "./dom.js";
import { tempoCtl, resultCard, doneNotes, reveal, shiftBox } from "./stage.js";
import { Run } from "./run.js";
import { taught, low, board, every, timer, choice, buildTask, lvl } from "./drills.js";
import { tunesOf, readTune, guessKey, tuneForm } from "../core/tunes.js";
import { formBy, allForms, setOwn, formOf, lick, lickCount, judgeTrade, TECH, techScore } from "../core/jam.js";
import { KEYS12, STYLES, swung, swingFrac, bandEvents, analyzeSolo, analyzeComp, scaleOf, voicing, guides, symbolItem, jazzEarItem } from "../core/jazz.js";
import { rng, noteName, mod, parseKey } from "../core/theory.js";
import { nudge, skill } from "../core/state.js";
import { GRADES, techGoal } from "../core/grades.js";
import { touchOfScale } from "../core/touch.js"; import { settle } from "../core/owe.js";
import { S, save, saveLocal, track, local } from "../core/store.js";
import { expect, input, muteFor, unmute, listen } from "../audio/input.js";
import { audio, heard, click, note, load, hush, snd } from "../audio/sound.js";
import { playBand, hitDrum } from "../audio/band.js";

const cap = (t) => t[0].toUpperCase() + t.slice(1), keyText = (F) => `${cap(noteName(F.tn, local.names))} ${F.minor ? "мінор" : "мажор"}`, keyLabel = (k, m) => `${cap(noteName(parseKey(m ? `${k}m` : k).tonic, local.names))}${local.names === "en" ? "" : ` (${k.replace("b", "♭").replace("#", "♯")})`}`;
/** «Мажорна гама, соль»: назва вправи для плану. */
export const techTitle = (kind, key) => TECH[kind].tt?.[key] || `${TECH[kind].t}${TECH[kind].keys.length > 1 ? `, ${local.names === "en" ? keyLabel(key, TECH[kind].minor) : noteName(parseKey(TECH[kind].minor ? `${key}m` : key).tonic, "ua")}` : ""}`;
export const HANDS = { R: "Права рука", L: "Ліва рука", both: "Обидві руки" };
/** Через динамік мікрофон чує супровід, тому тоді гру не розбираємо. */
const micBlind = () => input.source === "mic" && !local.phones;
const phonesBtn = (redraw) => input.source !== "mic" ? null : h("button.btn", { "aria-pressed": String(!!local.phones), onclick: () => { local.phones = !local.phones; saveLocal(); toast(local.phones ? "Тепер у навушниках гратимуть бас, ударні й акорди. Це супровід, повторювати його не треба." : "Супровід вимкнено.", 6000); redraw(); } }, local.phones ? "Прибрати супровід" : "Є навушники? Додати супровід");
const clock = () => heard() - (input.source === "mic" ? (local.micLag || 0) / 1000 : 0);

/* ---------- Власні акорди ---------- */
setOwn(() => tunesOf(S));
const EXAMPLE = "Dm7 | G7 | Cmaj7 | A7";
/** Список власних форм і редактор. play(id) відкриває джем. */
export function tunesDialog(play) {
  const box = h("div.stack"); let d; const put1 = (id, v) => { S.prefs[id] = { v, u: Math.max(Date.now(), (S.prefs[id]?.u || 0) + 1) }; save(true); };
  const list = () => { const a = Object.entries(tunesOf(S)); put(box, h("p", "Запиши акорди будь-якої пісні чи стандарту й грай під них. Їх можна перенести в кожну тональність."), a.length ? h("ul.list", a.map(([id, x]) => h("li", h("div.item", h("div", h("b", x.t), h("span.soft", `${x.src.split("|").length} тактів, темп ${x.bpm}`)), h("button.btn", { onclick: () => edit(id) }, "Змінити"), h("button.btn.main", { onclick: () => { d.close(); play(id); } }, "Грати"))))) : null, h("div.row", h("button.btn", { class: a.length ? "" : "main", onclick: () => edit() }, "Додати акорди"))); };
  const edit = (id = `tune.${Date.now().toString(36)}`) => {
    const v = { t: "", text: "", key: null, minor: false, style: "swing", bpm: 110, beats: 4, ...S.prefs[id]?.v }, old = !!S.prefs[id]?.v, view = h("div.stack"), ok = h("button.btn.main", "Зберегти й грати"); let R = null;
    const fld = (l, el, k = `t${Math.random().toString(36).slice(2, 7)}`) => { el.id = k; return h("div.field", h("label", { for: k }, l), el); }, sel = (o, c, f) => h("select", { onchange: (e) => f(e.target.value) }, o.map(([k, t]) => h("option", { value: k, selected: k === c }, t)));
    const name = h("input", { type: "text", maxLength: 60, value: v.t, oninput: (e) => { v.t = e.target.value; } }), txt = h("textarea", { rows: 4, spellcheck: false, autocapitalize: "off", placeholder: EXAMPLE, oninput: (e) => { v.text = e.target.value; check(); } }); txt.value = v.text;
    const opts = h("div.stack"), drawOpts = (g) => put(opts, fld("Тональність", sel(KEYS12.flatMap((k) => [[`${k}`, `${keyLabel(k)} мажор`], [`${k}m`, `${keyLabel({ Ab: "G#", Db: "C#", Gb: "F#" }[k] || k, true)} мінор`]]), `${v.key || g?.key || "C"}${(v.key ? v.minor : g?.minor) ? "m" : ""}`, (x) => { v.minor = x.endsWith("m"); v.key = x.replace("m", ""); })), fld("Стиль", sel(Object.entries(STYLES).filter(([k]) => (k === "waltz") === (v.beats === 3)), v.style, (x) => { v.style = x; })), h("div", h("p.soft.small", "Долей у такті"), seg([[4, "4"], [3, "3"]], v.beats, (x) => { v.beats = x; v.style = x === 3 ? "waltz" : "swing"; drawOpts(R && guessKey(R.src)); }, "Долей у такті")), tempoCtl(() => v.bpm, (x) => { v.bpm = x; }, 240));
    const check = () => { try { R = readTune(v.text); const g = guessKey(R.src), F = formOf(tuneForm({ ...v, src: R.src, key: v.key || g.key, minor: v.key ? v.minor : g.minor }), v.key || g.key, 1); put(view, h("div.chart.wide", { role: "img", "aria-label": `Акорди: ${R.src}` }, Array.from({ length: F.bars }, (_, i) => h("div.cell", F.base.filter((x) => x.bar === i).map((x) => h("span", x.ch.nice))))), R.lost.length ? h("p.soft.small", `Спрощено: ${R.lost.map(([a, b]) => `${a} стане ${b}`).join(", ")}.`) : null); drawOpts(g); } catch (e) { R = null; put(view, v.text.trim() ? h("p.msg.bad", e.message) : null); } ok.disabled = !R; };
    ok.addEventListener("click", () => { if (!R) return; const g = guessKey(R.src); put1(id, { ...v, t: v.t.trim() || "Мої акорди", text: v.text.slice(0, 3000), src: R.src, key: v.key || g.key, minor: v.key ? v.minor : g.minor }); d.close(); play(id); });
    put(box, fld("Назва", name), fld("Акорди. Такти розділяй рискою |, повтор такту %", txt), view, opts, h("div.row", h("button.btn", { onclick: list }, "Назад"), ok, old ? h("button.btn.quiet.danger", { onclick: () => { put1(id, null); list(); } }, "Вилучити") : null)); drawOpts(); check();
  };
  list(); d = dialog("Мої акорди", box);
}

/* ---------- Записи ---------- */
const TK = "lad.takes";
export const takes = () => { try { return JSON.parse(localStorage.getItem(TK)) || []; } catch { return []; } };
const keepTake = (t) => { const a = takes().filter((x) => x.u !== t.u); a.push(t); a.sort((x, y) => x.u - y.u); try { localStorage.setItem(TK, JSON.stringify(a.slice(-12))); } catch { /* немає місця: запис лишається до виходу */ } };
const dropTake = (u) => localStorage.setItem(TK, JSON.stringify(takes().filter((x) => x.u !== u)));
const events = (F, t) => bandEvents(F.segs, { beats: F.beats, total: F.total, style: t.style, frac: swingFrac(t.bpm), parts: t.parts, seed: t.seed });
/** Програти запис разом із супроводом. Повертає час початку й секунди на долю. */
function playTake(t) { const F = formOf(t.own || t.form, t.key, t.cho), spb = 60 / t.bpm, t0 = audio().currentTime + 0.25; muteFor(F.total * spb + 0.5); playBand(events(F, t), { t0, spb }); for (const [m, b, d, v] of t.notes) note(m, { at: t0 + b * spb, dur: Math.max(0.12, d * spb), vel: v }); return { F, t0, spb }; }

/* ---------- Джем ---------- */
const GUIDES = [["scale", "Гама"], ["chord", "Ноти акорду"], ["guide", "Терція й септима"], ["none", "Без підказок"]];
const GOALS = ["Більше пауз", "Повторити вдалу фразу", "Менше нот", "Влучати в терції", "Виразніший свінг"];
export function jamTask(s, cfg = {}, done) {
  s.clear(); load(); const st = { form: "cblues", key: formBy(cfg.form || "cblues")?.home || "C", mode: "solo", guide: null, notes: null, parts: {}, ...cfg }; if (!formBy(st.form)) st.form = "cblues"; const f0 = formBy(st.form); st.bpm ??= f0.bpm; st.style ??= f0.style; st.cho ??= f0.cho; if (st.mode === "comp") st.guide ??= "voicing"; else st.guide ??= f0.blues ? "scale" : "chord";
  let F, on = null, rec = [], held = new Map(), take = null, seg0 = -1, tick, stopped = true; const go = timer(s), head = h("div"), chart = h("div.chart", { role: "img" }), msg = h("p.msg"), out = h("div"), lo = st.mode === "comp" ? 45 : 57, kb = board(s, lo, lo + (st.mode === "comp" ? 24 : 24), true);
  put(s.body, head, chart, msg, out); const comp = st.mode === "comp"; s.legend.text(comp ? { hR: "Сині: натисни разом" } : { tip: "Рожеві: звучать добре, грай будь-яку", hR: "Сині: звучать найкраще, грай будь-яку" }); s.help(comp ? "comp" : "jam", true);
  const cells = []; const setup = () => { F = formOf(st.form, st.key, st.cho); cells.length = 0; chart.setAttribute("aria-label", `Акорди: ${F.src}`); chart.classList.toggle("wide", F.bars > 8); put(chart, Array.from({ length: F.bars }, (_, i) => { const c = h("div.cell", F.base.filter((x) => x.bar === i).map((x) => h("span", x.ch.nice))); cells.push(c); return c; })); put(head, h("div.row.between", h("div", h("h2", st.h || `${F.t}, ${low(keyText(F))}`), h("p.soft", st.p || F.about)), local.jamGoal && st.mode === "solo" ? h("span.tag", `Мета: ${local.jamGoal.toLowerCase()}`) : null)); marks(F.segs[0]); };
  const marks = (sg) => {
    kb.clear(); if (!sg) return; const all = (pcs, cls) => { for (let m = kb.lo; m <= kb.hi; m++) if (pcs.includes(mod(m, 12))) kb.mark(m, cls); };
    if (st.notes) return all(st.notes.map((x) => mod(x + F.tonic, 12)), "tip"); if (st.guide === "none") return;
    if (st.guide === "voicing" || st.guide === "shell") { const i = F.segs.indexOf(sg), v = (F.vs ||= F.segs.reduce((a, x) => { a.push((st.guide === "shell" ? guides : voicing)(x.ch, a[a.length - 1] || null, 50, st.guide === "shell" ? 65 : 70)); return a; }, []))[i]; kb.ensure(v); return v.forEach((m) => kb.mark(m, "hR")); }
    if (st.guide === "scale") { all(scaleOf(sg.ch, F.blues), "tip"); if (F.blues === null) all(sg.ch.pcs, "hR"); } if (st.guide === "chord") all(sg.ch.pcs, "hR"); if (st.guide === "guide") all([sg.ch.third, sg.ch.seventh].filter((x) => x !== null), "hR");
  };
  const follow = (t0, spb, fin) => { clearInterval(tick); seg0 = -1; tick = setInterval(() => { const b = (heard() - t0) / spb; if (b >= F.total) { clearInterval(tick); return fin(); } const bar = Math.floor(Math.max(0, b) / F.beats) % F.bars; cells.forEach((c, i) => c.classList.toggle("now", b >= -0.05 && i === bar)); const i = F.segs.findIndex((x) => b + 0.35 < x.b + x.d); if (i !== seg0) { seg0 = i; marks(F.segs[i]); } if (b > 0 && Math.floor(b / F.one) !== Math.floor((b - 0.3) / F.one) && F.cho > 1) msg.textContent = `Коло ${Math.floor(b / F.one) + 1} з ${F.cho}`; }, 50); };
  const halt = () => { stopped = true; on = null; msg.textContent = ""; clearInterval(tick); hush(); unmute(); cells.forEach((c) => c.classList.remove("now")); }; s.once.push(halt);
  every(s, (e) => { if (!on) return; const b = (e.t - on.t0) / on.spb; if (b < -0.4) return; const n = [e.midi, b, 0.5, e.vel ?? 0.7]; rec.push(n); held.set(e.midi, n); });
  s.once.push(listenOff((e) => { const n = held.get(e.midi); if (n && on) { n[2] = Math.max(0.1, (e.t - on.t0) / on.spb - n[1]); held.delete(e.midi); } }));
  const start = () => {
    halt(); stopped = false; put(out); F.vs = null; const ctx = audio(), spb = 60 / st.bpm, cnt = F.beats, tA = ctx.currentTime + 0.35, t0 = tA + cnt * spb, seed = Date.now() % 1e6; rec = []; held.clear(); expect([]);
    take = { u: Date.now(), form: st.form, own: st.form.startsWith("tune.") ? formBy(st.form) : undefined, key: st.key, bpm: st.bpm, style: st.style, cho: F.cho, seed, mode: st.mode, parts: { ...st.parts, ...(st.mode === "comp" ? { comp: false } : {}) } };
    for (let i = 0; i < cnt; i++) { click(tA + i * spb, i === 0); go(() => { if (!stopped) { msg.className = "msg"; msg.textContent = i + 1; } }, (0.35 + i * spb) * 1000); } go(() => { if (!stopped) msg.textContent = st.mode === "comp" ? "Грай акорди" : st.mode === "free" ? "" : "Твоє соло"; }, (0.35 + cnt * spb) * 1000);
    playBand(events(F, take), { t0, spb }); if (!micBlind()) on = { t0, spb }; s.jam = { F, rec, end: finish, t0, spb }; follow(t0, spb, finish);
    put(s.tools, h("button.btn", { onclick: () => (rec.length > 7 ? finish() : (halt(), idle())) }, icon("stop"), "Досить"));
  };
  const finish = () => {
    if (stopped) return; const ns = rec.slice(), blind = micBlind(); halt(); s.beat(); if (blind || ns.length > 7) s.credit?.(); marks(F.segs[0]); msg.textContent = ""; s.jam = null;
    if (st.mode === "free" || blind) { track({ did: "jam" }); put(out, h("div.panel.stack", h("h3", "Коло зіграно"), h("p", blind ? "Без навушників мікрофон чує супровід разом із тобою, тому розбору немає. Надягни навушники й увімкни «Я в навушниках», або під'єднай кабель." : "Ще раз, або далі."))); return idle(true, 1); }
    const last = ns.length ? Math.min(F.total, Math.ceil((Math.max(...ns.map((n) => n[1])) + 0.5) / F.beats) * F.beats) : F.total, total = Math.max(F.beats * 2, last); take.notes = ns.map(([m, b, d, v]) => [m, Math.round(b * 1000) / 1000, Math.round(d * 100) / 100, Math.round(v * 100) / 100]); track({ notes: ns.length, ok: ns.length, did: "jam" });
    const notes = ns.map(([m, b]) => ({ midi: m, b }));
    if (st.mode === "comp") { const a = analyzeComp(notes, F.segs.filter((x) => x.b < total)); nudge(S, "jazz", Math.max(1, lvl("jazz")), a.score); save(); put(out, h("div.res.panel", h("h2", a.score > 0.9 ? "Гармонія звучить" : a.score > 0.6 ? "Більшість акордів на місці" : "Поки уривками"), h("div.scores", h("div", h("b.num", `${a.ok} з ${a.chords}`), h("span", "акордів з терцією й септимою"))), h("ul.tips", a.tips.map((t) => h("li", t))))); reveal(out); return idle(true, a.score); }
    const a = analyzeSolo(notes, F.segs.filter((x) => x.b < total), { beats: F.beats, total, blues: F.blues, swing: swung(st.style) }); take.score = a.score; if (ns.length > 3) keepTake(take);
    if (a.n < 4) { put(out, h("div.panel.stack", h("h3", "Майже тиша"), h("p", a.tips[0]))); return idle(true, 0.3); }
    nudge(S, "jazz", Math.max(1, lvl("jazz")), a.score); save();
    const rate = h("div.stack"), more = h("div.stack"), show = () => { put(more, h("div.scores", a.strong === null ? null : stat(pct(a.strong), "сильних долей на нотах акорду"), a.target === null || a.moves < 3 ? null : stat(pct(a.target), "змін акорду на терції чи септимі"), stat(String(a.phrases), "фраз"), stat(pct(a.quiet), "тиші"), a.ratio ? stat(`${a.ratio.toFixed(1).replace(".", ",")} : 1`, "свінг") : null), h("ul.tips", a.tips.map((t) => h("li", t))), h("p.soft.small", "Числа описують ноти й час. Чи це гарна музика, вирішує твоє вухо.")); reveal(out); };
    put(rate, h("p", "Спершу послухай себе, тоді оціни. Розбір з'явиться після оцінки."), seg([[1, "Ще не те"], [2, "Є вдалі місця"], [3, "Подобається"]], null, (v) => { take.rate = v; keepTake(take); if (!more.firstChild) show(); put(goals, h("p", "Що спробуєш наступного разу?"), h("div.row", GOALS.map((g) => h("button.btn", { onclick: () => { local.jamGoal = g; saveLocal(); setup(); put(goals, h("p.soft", `Мета на наступне коло: ${g.toLowerCase()}.`)); } }, g)))); reveal(out); }, "Як тобі це соло"));
    const goals = h("div.stack"); put(out, h("div.res.panel", h("h2", "Соло записано"), rate, more, goals)); reveal(out); idle(true, a.score, true);
  };
  const stat = (b, t) => h("div", h("b.num", b), h("span", t));
  const replay = () => { halt(); stopped = false; const p = playTake(take); follow(p.t0, p.spb, () => { halt(); idle(true, take.score, true); }); put(s.tools, h("button.btn", { onclick: () => { halt(); idle(true, take.score, true); } }, icon("stop"), "Стоп")); };
  const idle = (after = false, acc = 0, solo = false) => { const fin = () => { halt(); done({ acc, text: st.mode === "solo" ? "Соло збережено в записах на цьому пристрої." : "Акомпанемент зіграно." }); };
    put(s.tools, solo ? h("button.btn.main", { onclick: replay }, icon("ear"), "Послухати себе") : null, h("button.btn", { class: after ? "" : "main", onclick: start }, icon("play"), after ? "Ще коло" : "Грати"), h("button.btn", { onclick: setts }, st.lock ? `Темп ${st.bpm}` : `${F.keyName.replace("b", "♭").replace("#", "♯")}, темп ${st.bpm}`), phonesBtn(() => idle(after, acc, solo)), after || cfg.skip ? h("button.btn", { class: after && !solo ? "main" : "", onclick: fin }, "Далі") : null); };
  const setts = () => {
    const sel = (l, opts, v, f) => { const id = `j${Math.random().toString(36).slice(2, 7)}`; return h("div.field", h("label", { for: id }, l), h("select", { id, onchange: (e) => f(e.target.value) }, opts.map(([k, t]) => h("option", { value: k, selected: k === v }, t)))); };
    const box = h("div.stack"), draw = () => put(box,
      st.lock ? null : [sel("Форма", Object.entries(allForms()).map(([k, x]) => [k, x.t]), st.form, (v) => { st.form = v; const x = formBy(v); st.key = x.home || "C"; st.bpm = x.bpm; st.style = x.style; st.cho = x.cho; if (st.mode === "solo") st.guide = x.blues ? "scale" : "chord"; draw(); }), sel("Тональність", KEYS12.map((k) => [k, keyLabel(k)]), st.key, (v) => { st.key = v; }), sel("Стиль", Object.entries(STYLES).filter(([k]) => (k === "waltz") === (formBy(st.form).beats === 3)), st.style, (v) => { st.style = v; })],
      tempoCtl(() => st.bpm, (v) => { st.bpm = v; }, 240), h("div", h("p.soft.small", "Скільки кіл"), seg([[1, "1"], [2, "2"], [3, "3"], [4, "4"], [8, "8"]], st.cho, (v) => { st.cho = v; }, "Кола")),
      st.mode === "comp" ? h("div", h("p.soft.small", "Підказки"), seg([["shell", "Дві ноти"], ["voicing", "Повні акорди"], ["none", "Без них"]], st.guide, (v) => { st.guide = v; }, "Підказки")) : st.notes ? null : h("div", h("p.soft.small", "Підсвічувати"), seg(GUIDES, st.guide, (v) => { st.guide = v; }, "Підказки")),
      h("div", h("p.soft.small", "Супровід"), h("div.row", [["drums", "Ударні"], ["bass", "Бас"], st.mode === "comp" ? null : ["comp", "Акорди"]].filter(Boolean).map(([k, t]) => h("label.row", h("input", { type: "checkbox", checked: st.parts[k] !== false, onchange: (e) => { st.parts = { ...st.parts, [k]: e.target.checked }; } }), t)))));
    draw(); const d = dialog("Налаштувати джем", box, h("button.btn.main", { onclick: () => d.close() }, "Готово")); d.addEventListener("close", () => { put(out); setup(); idle(); });
  };
  setup(); idle(); msg.textContent = st.mode === "comp" ? "Бас і ударні вже є. Твої лише акорди." : st.notes ? "Грай лише підсвічені ноти. Мовчати теж можна." : "Супровід іде по колу, ти граєш поверх нього.";
}
const listenOff = (f) => listen((e) => e.type === "off" && f(e));

/** Список збережених соло. */
export function takesDialog() {
  const list = h("ul.list"), box = h("div.stack", list), draw = () => { const a = takes().reverse(); put(list, a.length ? a.map((t) => { const F = formOf(t.own || t.form, t.key, 1); return h("li", h("div.item", h("div", h("b", `${F.t}, ${F.keyName.replace("b", "♭")}`), h("span.soft", `${new Date(t.u).toLocaleString("uk", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}. Темп ${t.bpm}${t.rate ? `. ${["", "Ще не те", "Є вдалі місця", "Подобається"][t.rate]}` : ""}`)), h("button.btn", { "aria-label": "Послухати", onclick: () => { hush(); load(); playTake(t); } }, icon("play")), h("button.btn.quiet.danger", { "aria-label": "Вилучити запис", onclick: () => { hush(); dropTake(t.u); draw(); } }, icon("close")))); }) : h("li", h("div.item", h("p.soft", "Записів ще немає. Зіграй соло в джемі, і воно з'явиться тут.")))); };
  draw(); const d = dialog("Мої соло", box, h("p.soft.small", "Останні дванадцять записів. Вони лежать лише на цьому пристрої.")); d.addEventListener("close", () => { hush(); unmute(); });
}

/* ---------- Перекличка ---------- */
/** Застосунок грає фразу, ти повторюєш її одразу, не зупиняючи ритму. Вдалося: нова, ні: та сама ще раз. */
export function tradeTask(s, { level = 1, key = "C", bpm = 92, n = 6, h: head, form = "one", part } = {}, done) {
  s.clear(); load(); const F = formOf(form, key, 1), kb = board(s, 57 + Math.min(0, F.tonic > 6 ? F.tonic - 12 : F.tonic), 79, false), go = timer(s), msg = h("p.msg"), dots = h("div.streak", { style: { "justify-content": "center" }, "aria-hidden": "true" }), r = rng(Date.now()), used = [];
  let easy = local.trade ? local.trade === "easy" : (skill(S, "jazz") ?? 0) < 3, slow = Math.min(60, bpm); s.help("trade", true); if (easy && !part?.i) n = Math.min(n, 4);
  let i = Math.min(part?.i || 0, n - 1), sum = part?.sum || 0, best = 0, tries = 0, idx, W, got = [], open = null, live = false; put(s.body, h("div.mid.stack.lg", h("p.big-q", head || "Перекличка на слух"), dots, msg));
  const pick = () => { let k; do k = r.int(0, lickCount(level) - 1); while (used.slice(-Math.min(4, lickCount(level) - 1)).includes(k)); used.push(k); return k; };
  const draw = () => put(dots, Array.from({ length: n }, (_, k) => h(`i${k < i ? ".f" : ""}`))), hint = () => { kb.clear(); const pcs = level <= 2 || tries ? new Set(W.notes.map((x) => x.midi)) : new Set([W.notes[0].midi]); pcs.forEach((m) => kb.mark(m, "tip")); };
  const halt = () => { live = false; open = null; hush(); unmute(); }; s.once.push(halt);
  every(s, (e) => { if (!open) return; const b = (e.t - open.t0) / open.spb; if (b > -0.45 && b < W.beats) got.push({ midi: e.midi, b }); });
  const start = () => {
    halt(); live = true; const spb = 60 / bpm, blind = micBlind(), t0 = audio().currentTime + 0.35 + 4 * spb; for (let k = 0; k < 4; k++) click(t0 - (4 - k) * spb, k === 0);
    if (!blind) playBand(bandEvents(F.segs, { beats: 4, total: F.total, style: "swing", frac: swingFrac(bpm), seed: 3 }), { t0, spb, loop: F.total, times: 200 });
    put(s.tools, h("button.btn", { onclick: () => { halt(); idle(); } }, icon("stop"), "Пауза")); idx ??= pick(); call(t0, spb, blind);
  };
  const call = (at, spb, blind) => {
    if (!live) return; W = lick(level, idx, { key, bpm }); got = []; open = null; const now = audio().currentTime, len = W.beats * spb; kb.clear(); msg.className = "msg"; msg.textContent = "Слухай"; muteFor(at - now + len - 0.35);
    for (const x of W.notes) note(x.midi, { at: at + x.b * spb, dur: x.d * spb * 0.92, vel: 0.85 }); if (blind) for (let b = 0; b < W.beats * 2; b++) if (b % 2) click(at + b * spb, false);
    go(() => { if (!live) return; hint(); expect(W.notes.map((x) => x.midi)); open = { t0: at + len, spb }; s.jam = { trade: W, got, end: judge, open }; msg.textContent = "Твоя черга"; }, (at - now + len - 0.42 * spb) * 1000);
    const z = at + 2 * len; let over = false; const judge = () => { if (over || !live) return; over = true; s.jam = null; s.beat(); const q = judgeTrade(W.notes, got), ok = q.score > 0.8; best = Math.max(best, q.score); tries++; track({ notes: W.notes.length, ok: Math.round(q.pitch * W.notes.length) }); msg.className = `msg ${ok ? "ok" : "bad"}`; msg.textContent = !got.length ? "Не чую відповіді. Ще раз." : ok ? "Є." : q.pitch > 0.8 ? "Ноти правильні, ритм інший." : "Ще раз те саме.";
      if (ok || tries >= 3) { sum += best * (tries > 1 ? 0.85 : 1); i++; part?.keep(i, sum); best = 0; tries = 0; idx = pick(); draw(); if (i >= n) { halt(); const acc = sum / n; nudge(S, "jazz", Math.min(8, level * 1.4), acc); if (level > 2) nudge(S, "ear", Math.min(8, level + 1), acc); /* нижче клавіші підсвічено, тож це ще не перевірка слуху */ save(); kb.clear(); return go(() => done({ acc, text: `Перегук на ${n} фраз, точність ${pct(acc)}.` }), 700); } }
      call(z, spb, blind); }; go(judge, (z - now - 0.16) * 1000);
  };
  /* Крок за кроком: послухати, знайти клавіші без поспіху, тоді раз зіграти під удари. Ніщо не рухається далі саме. */
  let want = null; every(s, (e) => want?.(e.midi)); const say = (t, c = "") => { msg.className = `msg ${c}`; msg.textContent = t; };
  const skipB = () => h("button.btn.quiet", { onclick: () => { quit(); i++; part?.keep(i, sum); i >= n ? over() : lesson(); } }, "Інша фраза"), quit = () => { want = null; halt(); go.stop(); s.jam = null; idx = pick(); draw(); };
  const over = () => { halt(); const acc = sum / n; nudge(S, "jazz", 1, acc); save(); kb.clear(); done({ acc, text: `Фраз розібрано: ${n}.` }); };
  const show = (then) => { want = null; go.stop(); kb.clear(); const spb = 60 / Math.min(slow, 60), t0 = audio().currentTime + 0.25; hush(); muteFor((W.beats + 0.5) * spb); say("Слухай і дивись на рожеві клавіші"); kb.ensure(W.notes.map((x) => x.midi));
    for (const x of W.notes) { note(x.midi, { at: t0 + x.b * spb, dur: x.d * spb * 0.9, vel: 0.85 }); go(() => { kb.clear(); kb.mark(x.midi, "tip"); }, (0.25 + x.b * spb) * 1000); go(() => kb.mark(x.midi, null), (0.25 + (x.b + x.d * 0.85) * spb) * 1000); } const z = W.notes.at(-1); go(then, (0.5 + (z.b + z.d) * spb) * 1000); };
  const learn = () => { let j = 0; unmute(); const next = () => { kb.clear(); if (j >= W.notes.length) { want = null; expect([]); s.beat(); say("Усі ноти знайдено. Тепер зіграй їх під удари.", "ok"); return tools(h("button.btn.main", { onclick: inTime }, icon("play"), "Спробувати під удари"), h("button.btn", { onclick: () => show(learn) }, icon("ear"), "Ще раз повільно")); } kb.mark(W.notes[j].midi, "tip"); expect([W.notes[j].midi]); say(`Натисни рожеву клавішу. Нота ${j + 1} з ${W.notes.length}, поспішати не треба.`); };
    want = (m) => { s.beat(); if (m === W.notes[j].midi) { j++; kb.flash(m, "good", 200); next(); } else kb.flash(m, "wrong", 300); }; next(); };
  const inTime = () => { want = null; halt(); const spb = 60 / slow, tA = audio().currentTime + 0.4, t0 = tA + 4 * spb; got = []; kb.clear(); tools(h("button.btn", { onclick: () => { halt(); go.stop(); s.jam = null; kb.clear(); learn(); } }, icon("stop"), "Зупинити"));
    for (let k = 0; k < 4 + W.beats; k++) click(tA + k * spb, k % 4 === 0); for (let k = 0; k < 4; k++) go(() => say(`Ще не грай: ${k + 1}`), (0.4 + k * spb) * 1000); expect(W.notes.map((x) => x.midi));
    go(() => { open = { t0, spb }; say("Грай"); }, (0.4 + 3.6 * spb) * 1000); for (const x of W.notes) go(() => { kb.clear(); kb.mark(x.midi, "tip"); }, Math.max(0, 0.4 + (4 + x.b) * spb - 0.2) * 1000), go(() => kb.clear(), (0.4 + (4 + x.b + x.d * 0.6) * spb - 0.2) * 1000); // гасне між нотами, щоб повтор тієї самої клавіші було видно
    let fin = false; const judge = () => { if (fin) return; fin = true; open = null; s.jam = null; go.stop(); hush(); kb.clear(); s.beat(); tries++; const q = judgeTrade(W.notes, got), ok = q.score > 0.7; best = Math.max(best, q.score, 0.6); track({ notes: W.notes.length, ok: Math.round(q.pitch * W.notes.length) }); if (!ok) slow = Math.max(36, Math.round(slow * 0.82));
      say(ok ? "Вийшло!" : !got.length ? "Не чую гри. Натисни клавіші після чотирьох ударів." : q.pitch > 0.8 ? "Ноти правильні. Далі буде повільніше, щоб устигати." : "Ще не все. Далі буде повільніше.", ok ? "ok" : "");
      const fwd = () => { sum += best; i++; part?.keep(i, sum); best = 0; tries = 0; quit(); i >= n ? over() : lesson(); }; tools(h("button.btn", { class: ok ? "main" : "", onclick: fwd }, i + 1 >= n ? "Закінчити" : "Наступна фраза"), h("button.btn", { class: ok ? "" : "main", onclick: inTime }, icon("play"), ok ? "Ще раз" : "Ще раз, повільніше"), h("button.btn", { onclick: () => show(learn) }, icon("ear"), "Показати ноти")); };
    s.jam = { trade: W, got, end: judge }; go(judge, (0.4 + (4 + W.beats) * spb + 0.3) * 1000); };
  const tools = (...b) => put(s.tools, b, skipB()), lesson = () => { idx ??= pick(); W = lick(level, idx, { key, bpm: slow }); tools(h("button.btn", { onclick: () => show(learn) }, icon("ear"), "Ще раз")); show(learn); };
  const modes = () => seg([[true, "Крок за кроком"], [false, "Без зупинок"]], easy, (v) => { easy = v; local.trade = v ? "easy" : "fast"; saveLocal(); idle(); }, "Режим");
  const idle = () => { say(easy ? "Послухаєш кілька нот, знайдеш їх без поспіху, тоді зіграєш під удари." : "Слухай такт і одразу повторюй. Ритм не зупиняється."); put(s.tools, h("button.btn.main", { onclick: easy ? () => { load(); lesson(); } : start }, icon("play"), i ? "Продовжити" : "Почати"), modes(), easy ? null : tempoCtl(() => bpm, (v) => { bpm = v; }, 180), easy ? null : phonesBtn(idle), h("button.btn.quiet", { onclick: () => { halt(); done({ acc: i ? sum / i : 0.5, text: "Перекличку зупинено раніше." }); } }, "Пропустити")); };
  draw(); idle();
}
const tradeLvl = () => Math.max(1, Math.min(5, Math.round(lvl("jazz") * 0.7)));
export function tradeDrill(s, { n = 6, part } = {}, done) { const d = Math.floor(Date.now() / 864e5); tradeTask(s, { level: tradeLvl(), n, part, key: lvl("jazz") < 3 ? "C" : ["C", "F", "G", "Bb"][d % 4], form: lvl("jazz") > 4 ? "cblues" : "one" }, done); }

/* ---------- Знаки акордів і джазовий слух ---------- */
export function symbolDrill(s, { n = 8, level, part } = {}, done) { let i = part?.i || 0, sum = part?.sum || 0; const step = () => { if (i >= n) { save(); return done({ acc: sum / n, text: `Правильно ${Math.round(sum)} з ${n}.` }); } s.setDots(n, i); const L = level || taught(s, "symbols", Math.max(1, Math.min(8, lvl("jazz") + [0, 1, 0, -1][i % 4]))), it = symbolItem(L, rng(Date.now())); buildTask(s, it, (a) => { sum += a; i++; part?.keep(i, sum); nudge(S, "jazz", L, a, Date.now(), { quiz: true, guess: it.guess }); step(); }); }; step(); }
/** Послухати вісімки з ударними: відчути різницю між свінгом і рівним рухом. */
export function feel(frac) { const ctx = audio(), t = ctx.currentTime + 0.12, q = 0.5; load(); muteFor(4.4); [60, 63, 65, 66, 67, 70, 67, 65, 63, 65, 67, 63, 60, 63, 60].forEach((m, i) => { const k = i >> 1; note(m, { at: t + (k + (i % 2 ? frac : 0)) * q, dur: 0.22, vel: i % 2 ? 0.6 : 0.8 }); }); for (let k = 0; k < 8; k++) { hitDrum(ctx, snd.master, "ride", t + k * q, 0.5); if (k % 2) { hitDrum(ctx, snd.master, "hat", t + k * q, 0.5); hitDrum(ctx, snd.master, "ride", t + (k + frac) * q, 0.35); } } }
export function jazzEarDrill(s, { n = 8, level, part } = {}, done) { let i = part?.i || 0, sum = part?.sum || 0; const step = () => { if (i >= n) { save(); return done({ acc: sum / n, text: `Правильно ${Math.round(sum)} з ${n}.` }); } s.setDots(n, i); const L = level || taught(s, "jear", Math.max(1, Math.min(8, lvl("jazz") + [0, 1, 0, -1][i % 4]))), it = jazzEarItem(L, rng(Date.now())); choice(s, { ...it, hear: it.feel ? () => feel(it.feel) : null, quick: true }, (a) => { sum += a; i++; part?.keep(i, sum); nudge(S, "jazz", L, a, Date.now(), { quiz: true, guess: it.guess }); step(); }); }; step(); }

/* ---------- Гами й вправи з драбинкою темпу ---------- */
const HAND = [["L", "Ліва"], ["both", "Обидві"], ["R", "Права"]], bestOf = (id) => S.prefs[`tech.${id}`]?.v || 0;
export function techDrill(s, cfg = {}, done) {
  s.clear(); s.help("tech", true); const day = Math.floor(Date.now() / 864e5), jz = S.prefs.goal?.v !== "classic", kinds = Object.keys(TECH).filter((k) => jz || !TECH[k].jazz), easy = lvl("play") < 3, kind = cfg.kind || (easy ? ["scale", "blues", "hanon"][day % 3] : kinds[day % kinds.length]);
  const st = { kind: kinds.includes(kind) ? kind : "scale", key: cfg.key, hand: cfg.hand || (easy ? "R" : "both") }, info = h("p.msg"), stat = h("div.row.between.panel"), paper = h("div.paper"), box = h("div.row"), out = h("div"); st.key ||= TECH[st.kind].keys[easy ? 0 : Math.floor(day / kinds.length) % TECH[st.kind].keys.length];
  let run, bpm = 60, streak = 0, sum = 0, cnt = 0, paused = true, auto; put(s.body, box, stat, info, paper, out); s.once.push(() => clearTimeout(auto));
  const id = () => `${st.kind}.${st.key}.${st.hand}`;
  const pickers = () => { const sel = (l, o, v, f) => h("select.sel", { "aria-label": l, onchange: (e) => f(e.target.value) }, o.map(([k, t]) => h("option", { value: k, selected: k === v }, t))), ks = TECH[st.kind].keys; put(box, sel("Вправа", kinds.map((k) => [k, TECH[k].t]), st.kind, (v) => { st.kind = v; if (TECH[v].both) st.hand = "both"; if (!TECH[v].keys.includes(st.key)) st.key = TECH[v].keys[0]; reset(); }), ks.length > 1 ? sel("Тональність", ks.map((k) => [k, keyLabel(k, TECH[st.kind].minor)]), st.key, (v) => { st.key = v; reset(); }) : null, st.kind === "blues" || TECH[st.kind].both ? null : seg(HAND, st.hand, (v) => { st.hand = v; reset(); }, "Рука")); };
  const reset = () => { clearTimeout(auto); paused = true; if (st.kind === "blues") st.hand = "R"; bpm = Math.max(50, Math.round(bestOf(id()) * 0.85) || 60); streak = 0; run?.destroy(); const sc = techScore(st.kind, st.key, st.hand, bpm); run = s.run = new Run(paper, s.kb, { score: sc, hints: 1 }); info.className = "msg"; info.textContent = TECH[st.kind].art ? input.source === "midi" ? "Коротко й легко, але в тому самому темпі." : "Коротко й легко. Чи справді уривчасто, чує лише кабель, тому без нього до грейду це не зарахується." : "Повільно й рівно. Двічі чисто, і темп зросте."; put(out); pickers(); draw(); };
  const draw = () => { const b = bestOf(id()), gl = techGoal(S, st.kind, st.key, st.hand); put(stat, h("div", h("h3", `Темп ${bpm}`), h("p.soft.small", b ? `Найкраще чисто: ${b}.` : "Тут ще не було чистої спроби.", gl ? ` ${GRADES[gl.grade].name} просить ${gl.bpm}.` : "")), h("span.streak", { role: "img", "aria-label": `${streak} з 2` }, [0, 1].map((k) => h(`i${k < streak ? ".f" : ""}`))));
    put(s.tools, paused ? h("button.btn.main", { onclick: () => { paused = false; go(); } }, icon("play"), "Почати") : h("button.btn", { onclick: () => { paused = true; clearTimeout(auto); run.stop(); draw(); } }, icon("stop"), "Пауза"), paused ? h("button.btn", { onclick: () => run.demo(bpm) }, icon("ear"), "Приклад") : null, paused ? tempoCtl(() => bpm, (v) => { bpm = v; streak = 0; }, 200) : null, paused && cnt ? h("button.btn", { onclick: () => done({ acc: sum / cnt, text: `Спроб: ${cnt}. Найкращий чистий темп: ${bestOf(id()) || "ще попереду"}.` }) }, "Закінчити") : null); };
  const go = () => { draw(); put(out); if (st.kind === "blues") run.set({ score: techScore("blues", st.key, "R", bpm) }); run.set({ hints: streak ? 0 : 1 }); run.tempo(bpm, { count: (n) => { info.className = "msg"; info.textContent = n || ""; }, done: (rep) => {
    if (rep.shift) { paused = true; info.textContent = ""; put(out, shiftBox(rep.shift)); return draw(); }
    doneNotes(rep); if (rep.missed < rep.total) s.beat(); else { paused = true; info.textContent = "Не чую гри. Натисни «Почати», коли будеш напоготові."; return draw(); }
    cnt++; sum += rep.score; if (cnt === 3) s.credit?.(); const sta = TECH[st.kind].art, tf = rep.cable && st.kind !== "blues" && rep.pitch >= 0.9 ? touchOfScale(rep.notes, sta) : null, ok = rep.score >= 0.92 && !(sta && tf && !tf.ok); if (cnt === 3) settle(S, `tech:${id()}`); nudge(S, "play", Math.min(8, TECH[st.kind].lvl * Math.min(1.3, bpm / 80)), rep.score); if (ok) { streak++; if (bpm > bestOf(id()) && (!sta || tf)) S.prefs[`tech.${id()}`] = { v: bpm, u: Date.now() }; if (streak >= 2) { bpm = Math.min(200, Math.round(bpm * 1.08) + 1); streak = 0; } } else { streak = 0; if (rep.score < 0.75) bpm = Math.max(40, Math.round(bpm * 0.88)); }
    save(); info.className = `msg ${ok ? "ok" : "bad"}`; info.textContent = ok ? streak ? "Чисто. Ще раз так само." : `Чисто. Далі темп ${bpm}.` : rep.score < 0.75 ? `Сповільнимось до ${bpm}.` : rep.score >= 0.92 && tf ? tf.text : "Майже. Слухай, чи всі ноти однаково довгі."; if (ok && tf && !tf.ok) info.textContent += ` ${tf.text}`; if (!ok) put(out, resultCard(rep, { score: run.o.score })); draw(); auto = setTimeout(() => { if (!paused) go(); }, 1600);
  } }); };
  reset();
}
export { techScore };
