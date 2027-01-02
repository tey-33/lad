// Тренажери. Кожен малює себе в екран вправи s і викликає done({acc, text}) наприкінці.
import { h, put, icon, pct, seg, plural } from "./dom.js";
import { stage, tempoCtl, resultCard, doneNotes, sourceDialog, reveal, shiftBox } from "./stage.js";
import { Run, paperOf, lagNow, learnLag } from "./run.js";
import { packPlay } from "../core/tape.js";
import { link } from "../audio/link.js";
import { keyboard, fitRange } from "./keyboard.js";
import { parsePitch, spell, noteName, rng, mod, isBlack, midi as M } from "../core/theory.js";
import { finish as finishScore, parseScore, select } from "../core/score.js";
import { rhythmSheet, sightSheet, phrase } from "../core/generator.js";
import { earItem, harmonyItem, chordMatch, seqScore } from "../core/assess.js";
import { judge } from "../core/evaluate.js";
import { review, pickNext } from "../core/srs.js";
import { nudge, skill } from "../core/state.js";
import { allowed } from "../core/teach.js";
import { lessonById } from "../content/course.js";
import { openLesson } from "./lesson.js";
import { partOf, keepPart, dropPart } from "../core/part.js";
import { S, save, track, local, keepPlay } from "../core/store.js";
import { listen, expect, input, muteFor, hasPiano, pc } from "../audio/input.js";
import { audio, heard, click, note, sequence, load, hush } from "../audio/sound.js";
import { getScore, metaOf } from "./repo.js";
import { touchDrill } from "./touch.js"; import { singDrill } from "./sing.js"; import { owe } from "../core/owe.js";
import { jamTask, tradeDrill, symbolDrill, jazzEarDrill, techDrill } from "./jazz.js";

export const lvl = (k, d = 1.5) => Math.max(1, Math.min(8, Math.round(skill(S, k) ?? d)));
/** Рівень вправи, обмежений пройденим. Чого бракує для вищого, скажемо наприкінці. */
export const taught = (s, kind, want) => { const a = allowed(S, kind, want); if (a.need) s.need = a.need; return a.level; };
const cap = (t) => t[0].toUpperCase() + t.slice(1);
export const nm = (m, f = 0) => cap(noteName(typeof m === "number" ? spell(m, f) : m, local.names));
/** Назва посеред речення: «до», але C лишається великою. */
export const low = (t) => (local.names === "en" ? t : t.toLowerCase());

/** Одна або кілька нот на стані: для карток і завдань. */
export function staff(notes, clef, fifths = 0) {
  const keys = { 0: "C", 1: "G", 2: "D", 3: "A", 4: "E", "-1": "F", "-2": "Bb", "-3": "Eb", "-4": "Ab" }, hands = { R: [], L: [] };
  hands[clef] = [{ t: 0, d: 1920, dur: { base: "w", dots: 0, trip: 0 }, hand: clef, notes: notes.map((n) => ({ ...n, finger: 0 })), rest: false, tie: false }];
  const box = paperOf(finishScore({ title: "Нота", key: keys[fifths] || "C", num: 4, den: 4, barLen: 1920, pickup: 0, hands, total: 1920 }), { fingers: false }); box.style.maxWidth = "300px"; box.style.marginInline = "auto"; return box;
}
export function board(s, lo, hi, tall) { const kb = keyboard({ ...fitRange(lo, hi, matchMedia("(max-width: 760px)").matches ? 14 : 24) }); put(s.kb, kb.el); kb.el.style.height = "100%"; if (tall) s.kb.classList.add("tall"); s.once.push(() => kb.destroy()); const off = listen((e) => { kb.down(e.midi, e.type === "on"); if (e.type === "on") s.beat(); if (e.src === "mic") setTimeout(() => kb.down(e.midi, false), 250); }); s.once.push(off); return kb; }
export const every = (s, fn) => { const off = listen((e) => e.type === "on" && fn(e)); s.once.push(off); return off; };
export const timer = (s) => { const ids = new Set(), stop = () => { ids.forEach(clearTimeout); ids.clear(); }; s.once.push(stop); const go = (f, ms) => { const id = setTimeout(() => { ids.delete(id); f(); }, ms); ids.add(id); return id; }; go.stop = stop; return go; };

/* ---------- Картки з нотами ---------- */
const SETS = { 1: [["R", "C4", "G4"]], 2: [["R", "C4", "G5"], ["L", "F3", "C4"]], 3: [["R", "C4", "G5"], ["L", "G2", "C4"]], 4: [["R", "A3", "A5"], ["L", "E2", "C4"]], 5: [["R", "A3", "C6", 1], ["L", "C2", "E4", 1]] };
export function noteIds(level) { return (SETS[Math.min(5, level)] || SETS[5]).flatMap(([c, a, b, ch]) => { const o = []; for (let m = M(a); m <= M(b); m++) if (ch || !isBlack(m)) o.push(c + m); return o; }); }
/** Найменший рівень, у якому є всі ці ноти. */
const notesLevel = (ids) => [1, 2, 3, 4, 5].find((l) => { const a = new Set(noteIds(l)); return ids.every((x) => a.has(x)); }) || 5;
export function notesDrill(s, { ids = noteIds(taught(s, "notes", lvl("reading"))), n = 20, title = "Натисни цю ноту", part } = {}, done) {
  s.clear(); s.help("notes"); const ms = ids.map((x) => +x.slice(1)), kb = board(s, Math.min(...ms), Math.max(...ms)), q = h("p.big-q", title), box = h("div.mid.stack"), msg = h("p.msg"), go = timer(s);
  put(s.body, box); s.tools.hidden = true; let i = part?.i || 0, last = null, t0 = 0, ok = part?.sum || 0, miss = false, lock = true, times = []; const recent = [];
  const next = () => {
    if (i >= n) { const acc = ok / n; nudge(S, "reading", Math.min(notesLevel(ids), lvl("reading") + 1), acc); save(); times.sort((a, b) => a - b); const med = times[times.length >> 1] || 0; return done({ acc, text: `${ok} з ${n} з першого разу. Звичайна швидкість: ${(med / 1000).toFixed(1).replace(".", ",")} с на ноту.` }); }
    last = pickNext(ids, S.cards, { last, recent }); recent.push(last); i++; miss = false; lock = false; const m = +last.slice(1); kb.clear(); kb.ensure([m]); expect([m]); s.setDots(n, i - 1);
    put(box, q, staff([spell(m)], last[0]), msg); msg.textContent = ""; msg.className = "msg"; t0 = performance.now();
  };
  every(s, (e) => {
    if (lock) return; const m = +last.slice(1);
    if (e.midi === m) { const ms = performance.now() - t0; lock = true; if (!miss) { ok++; times.push(ms); } S.cards[last] = review(S.cards[last], miss ? 0 : ms < 1800 ? 3 : ms < 4500 ? 2 : 1, Date.now(), ms); part?.keep(i, ok); track({ notes: 1, ok: miss ? 0 : 1 }); kb.mark(m, "good"); msg.textContent = nm(m); msg.className = "msg ok"; go(next, miss ? 900 : 380); }
    else { miss = true; kb.flash(e.midi, "wrong"); kb.mark(m, "tip"); msg.className = "msg bad"; msg.textContent = mod(e.midi - m, 12) === 0 ? `Це теж ${low(nm(m))}, але інша октава.` : `Натиснуто ${low(nm(e.midi))}, а тут ${low(nm(m))}.`; }
  });
  load(); next();
}

/* ---------- Ритм ---------- */
export function rhythmTask(s, { score, h: head = "Простукай ритм", tries = 3 }, done) {
  s.clear(); s.help("rhythm", true); let bpm = score.tempo; const two = score.usesL, paper = paperOf(score, { fingers: false }), msg = h("p.msg", two ? "Лівою рукою нижній рядок, правою верхній." : "Торкайся кнопки внизу щоразу, коли світиться нота. Можна пробілом або будь-якою клавішею."), out = h("div"), go = timer(s); let on = false, taps = [], t0 = 0, best = 0, k = 0, pad0 = -9;
  put(s.body, h("p.big-q", head), paper, msg, out);
  const tap = (hand, t = heard()) => { s.beat(); pad0 = t; const a = audio(); note(hand === "L" ? 48 : 72, { dur: 0.09, vel: 0.35, at: a.currentTime }); if (on) taps.push({ midi: hand === "L" ? 50 : 71, t: t - t0 }); };
  const pad = (hand, label) => { const b = h("button.pad", { type: "button" }, label); b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.classList.add("down"); tap(hand); }); for (const x of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(x, () => b.classList.remove("down")); return b; };
  const pads = h("div.pads", { style: { height: "100%" } }, two ? pad("L", "Ліва (F)") : null, pad("R", two ? "Права (J)" : "Торкайся тут")); put(s.kb, pads);
  const key = (e) => { if (e.repeat) return; if (e.code === "Space") { e.preventDefault(); tap("R"); } else if (two ? e.code === "KeyF" || e.code === "KeyJ" : /^Key/.test(e.code)) tap(e.code === "KeyF" && two ? "L" : "R"); }; addEventListener("keydown", key); pc.on = false; s.once.push(() => { removeEventListener("keydown", key); pc.on = true; });
  every(s, (e) => { if (e.src === "pc" || (e.src === "mic" && Math.abs(e.t - pad0) < 0.25)) return; if (on) taps.push({ midi: two && e.midi < 60 ? 50 : 71, t: e.t - t0 }); });
  const start = () => {
    go.stop(); hush(); const ctx = audio(), beat = 60 / bpm, unit = score.den === 8 ? beat / 2 : beat, num = score.num, tA = ctx.currentTime + 0.35; t0 = tA + num * unit; taps = []; on = true; k++; put(out); paper.querySelectorAll(".note").forEach((n) => n.classList.remove("ok", "bad", "off")); put(s.tools, h("p.soft", "Слухай вступ і починай на «раз»."));
    const total = score.total / 480 * beat; for (let i = 0; i < num + total / unit - 0.01; i++) { click(tA + i * unit, i % num === 0); if (i < num) go(() => { msg.className = "msg"; msg.textContent = tries > 1 ? `Ще не стукай: ${i + 1}` : i + 1; }, (0.35 + i * unit) * 1000); } glow(0.35 + num * unit, beat); go(() => { msg.textContent = "Грай"; }, (0.35 + num * unit) * 1000);
    expect([]); go(finish, (0.35 + num * unit + total + 0.25) * 1000);
  };
  const finish = () => {
    on = false; lit(null); const sel = select(score, {}), lag = lagNow(), hits = taps.map((x) => ({ ...x, t: x.t - lag })), rep = judge(sel, hits, { bpm, strict: true, debias: input.source === "mic" }); learnLag(rep, lag); if (hits.length) keepPlay(packPlay({ sel, played: hits, bpm, mode: "tap", source: input.source, way: link.state === "on" ? link.way : null, lag, rep, title: head })); doneNotes(rep); const sc = Math.max(0, rep.pitch) * (0.35 + 0.65 * rep.rhythm); best = Math.max(best, sc); const less = tries > 1 && sc < 0.75 && k < tries; if (less) bpm = Math.max(40, Math.round(bpm * 0.82));
    const els = new Map([...paper.querySelectorAll(".note")].map((n) => [n.dataset.ref, n])); rep.notes.forEach((n) => els.get(n.ref)?.classList.add(n.state === "ok" ? "ok" : n.state === "missed" ? "bad" : "off"));
    msg.className = `msg ${sc > 0.8 ? "ok" : ""}`; msg.textContent = sc > 0.9 ? "Точно." : sc > 0.75 ? "Добре. Жовті ноти трохи збоку." : !taps.length ? "Не почув жодного удару." : rep.driftMs < -50 ? "Пришвидшуєшся. Слухай метроном." : less ? `Ще раз, повільніше: темп ${bpm}.` : "Порахуй уголос і спробуй ще раз.";
    put(s.tools, sc < 0.9 && k < tries ? h("button.btn", { class: sc < 0.75 ? "main" : "", onclick: start }, "Ще раз") : null, h("button.btn", { onclick: hear }, icon("ear"), "Як має бути"), h("button.btn", { class: sc >= 0.75 || k >= tries ? "main" : "", onclick: () => done({ acc: best, tries: k }) }, "Далі"));
  };
  // нота засвічується саме тоді, коли треба торкнутися; у діагностиці підказки немає
  const lit = (refs) => paper.querySelectorAll(".note").forEach((x) => x.classList.toggle("next", !!refs?.includes(x.dataset.ref))), glow = (from, beat) => { if (tries > 1) for (const st of score.steps) if (st.notes.length) go(() => lit(st.notes.map((x) => x.ref)), (from + st.t / 480 * beat) * 1000); };
  const hear = () => { const ctx = audio(), beat = 60 / bpm, t = ctx.currentTime + 0.2; go.stop(); paper.querySelectorAll(".note").forEach((x) => x.classList.remove("ok", "bad", "off")); glow(0.2, beat); go(() => lit(null), (0.2 + score.total / 480 * beat) * 1000); muteFor(score.total / 480 * beat); for (const st of score.steps) for (const n of st.notes) note(n.midi, { at: t + st.t / 480 * beat, dur: 0.12, vel: 0.5 }); for (let i = 0; i < score.total / 480; i++) click(t + i * beat, i % score.num === 0); };
  put(s.tools, h("button.btn.main", { onclick: start }, icon("play"), "Почати"), h("button.btn", { onclick: hear }, icon("ear"), "Послухати"), tries > 1 ? tempoCtl(() => bpm, (v) => { bpm = v; }, Math.max(120, score.tempo)) : null);
}
export function rhythmDrill(s, { n = 4, two = false, part } = {}, done) {
  let i = part?.i || 0, sum = part?.sum || 0, L = taught(s, "rhythm", lvl("rhythm")); const step = () => { if (i >= n) { save(); return done({ acc: sum / n, text: `Середня точність ${pct(sum / n)}.` }); } s.setDots(n, i); rhythmTask(s, { score: rhythmSheet(L, Date.now() + i, { two: two || (L >= 3 && i % 2 === 1) }), h: i ? "Наступний ритм" : "Простукай ритм" }, (r) => { sum += r.acc; i++; part?.keep(i, sum); nudge(S, "rhythm", L, r.acc); L = taught(s, "rhythm", lvl("rhythm")); step(); }); }; step();
}

/* ---------- Запитання з варіантами ---------- */
export function choice(s, { q, opts, right, why, seq, quick, gap = 0.75, hear: own }, done) {
  s.clear(); s.help("choice"); s.kb.hidden = true; const go = timer(s), msg = h("p.msg"), hear = own || (() => { muteFor(4); hush(); sequence(seq, { gap }); }), sound = seq || own;
  const bs = opts.map((o, i) => h("button.btn", { onclick: () => { s.beat(); bs.forEach((b) => { b.disabled = true; }); bs[right].classList.add("right"); if (i !== right) bs[i].classList.add("wrongo"); msg.className = `msg ${i === right ? "ok" : "bad"}`; msg.textContent = i === right ? "Так." : `Правильно: ${opts[right]}.`; const w = why && h("p", { style: { "text-align": "center", "margin-inline": "auto" } }, why); if (w) msg.after(w);
    if (quick || (i === right && !why)) go(() => done(i === right ? 1 : 0), i === right ? 550 : 1400); else put(s.tools, h("button.btn.main", { onclick: () => done(i === right ? 1 : 0) }, "Далі")); } }, o));
  put(s.body, h("div.mid.stack.lg", h("p.big-q", q), sound ? h("div.row", { style: { "justify-content": "center" } }, h("button.btn", { onclick: hear }, icon("ear"), "Ще раз")) : null, h("div.opts", { style: { "margin-inline": "auto" } }, bs), msg)); if (sound) { load(); go(hear, 250); }
}
/** Повторити послідовність на клавішах. */
export function echoTask(s, { seq, h: head = "Повтори на клавішах", hintFirst = true, tries = 2, silent = false }, done) {
  s.clear(); s.help("echo"); const kb = board(s, Math.min(...seq), Math.max(...seq)), go = timer(s), msg = h("p.msg"), dots = h("div.streak", { style: { "justify-content": "center" }, "aria-hidden": "true" }); let got = [], on = false, k = 0, best = 0;
  const draw = () => put(dots, seq.map((_, i) => h(`i${i < got.length ? ".f" : ""}`)));
  const ready = () => { got = []; on = true; draw(); expect(seq); if (hintFirst) kb.mark(seq[0], "tip"); };
  let tid; const hear = () => { on = false; hush(); clearTimeout(tid); const d = 0.55; muteFor(seq.length * d); sequence(seq.map((m) => [m]), { gap: d }); msg.textContent = "Слухай"; msg.className = "msg"; tid = go(() => { msg.textContent = "Тепер ти"; ready(); }, (seq.length * d + 0.2) * 1000); };
  every(s, (e) => { if (!on) return; got.push(e.midi); kb.clear("tip"); draw(); if (got.length < seq.length) return; on = false; const sc = seqScore(seq, got); best = Math.max(best, sc); k++; track({ notes: seq.length, ok: Math.round(sc * seq.length) }); msg.className = `msg ${sc === 1 ? "ok" : "bad"}`; msg.textContent = sc === 1 ? "Точно." : "Не зовсім.";
    if (sc === 1 || k >= tries) { if (sc < 1) { msg.textContent = "Ось як було:"; go(() => { muteFor(seq.length * 0.55); sequence(seq.map((m) => [m]), { gap: 0.55 }); seq.forEach((m, i) => go(() => kb.flash(m, "good", 420), i * 550 + 80)); }, 300); } go(() => done(best * (k > 1 && sc === 1 ? 0.8 : 1)), sc === 1 ? 700 : seq.length * 550 + 1100); } else go(hear, 900); });
  put(s.body, h("div.mid.stack.lg", h("p.big-q", head), dots, msg)); put(s.tools, silent ? null : h("button.btn", { onclick: hear }, icon("ear"), "Ще раз")); draw(); load(); if (silent) { msg.textContent = "Зіграй"; ready(); } else go(hear, 350);
}
const earOne = (s, L, done) => { const it = earItem(L, rng(Date.now())); const end = (a) => done(a, it.guess); if (it.echo) echoTask(s, { seq: it.echo, h: "Повтори мелодію на слух" }, end); else choice(s, { ...it, quick: true }, end); };
export function earDrill(s, { n = 8, level, part } = {}, done) { let i = part?.i || 0, sum = part?.sum || 0; const step = () => { if (i >= n) { save(); return done({ acc: sum / n, text: `Правильно ${Math.round(sum)} з ${n}.` }); } s.setDots(n, i); const L = level || taught(s, "ear", Math.max(1, Math.min(8, lvl("ear") + [0, 1, 0, -1][i % 4]))); earOne(s, L, (a, guess) => { sum += a; i++; part?.keep(i, sum); nudge(S, "ear", L, a, Date.now(), { quiz: true, guess }); step(); }); }; step(); }

/* ---------- Акорди: набрати на клавіатурі ---------- */
export function buildTask(s, it, done, { strict = false } = {}) {
  if (it.opts) return choice(s, { ...it, quick: true }, done);
  s.clear(); s.help("build"); const lo = it.show || strict ? Math.min(...it.answer) : 57, kb = board(s, Math.min(lo, 57), Math.max(...it.answer, 76), true), go = timer(s), msg = h("p.msg"); let got = new Set(), miss = false, lock = false, t;
  const paint = () => { kb.clear(); if (it.show || miss) it.answer.forEach((m, i) => kb.mark(m, "tip", it.fing?.[i])); got.forEach((m) => kb.mark(m, "hR")); }; expect(it.answer); kb.ensure(it.answer);
  const pcs = (a) => new Set([...a].map((m) => mod(m, 12)));
  const check = () => { const g = [...got]; if (chordMatch(it, g)) { lock = true; g.forEach((m) => kb.mark(m, "good")); msg.className = "msg ok"; msg.textContent = "Так."; track({ notes: g.length, ok: miss ? 0 : g.length }); if (g.length > 1) { muteFor(1.2); g.forEach((m) => note(m, { dur: 1, vel: 0.5 })); } go(() => done(miss ? 0.3 : 1), 900); return; }
    if (pcs(g).size >= pcs(it.answer).size) { if (it.bass && pcs(g).size === pcs(it.answer).size && [...pcs(g)].every((x) => pcs(it.answer).has(x))) msg.textContent = `Ноти правильні, але внизу має бути ${low(nm(it.answer[0]))}.`; else msg.textContent = "Не той набір нот. Рожеві клавіші показують відповідь."; miss = true; if (it.tip) msg.textContent += ` ${it.tip}`; msg.className = "msg bad"; lock = true; g.filter((m) => !pcs(it.answer).has(mod(m, 12))).forEach((m) => kb.mark(m, "wrong")); go(() => { got = new Set(); lock = false; paint(); }, 1100); } };
  every(s, (e) => { if (lock) return; if (e.src !== "midi" && e.src !== "mic" && got.has(e.midi)) got.delete(e.midi); else got.add(e.midi); paint(); clearTimeout(t); check(); if (e.src === "midi" || e.src === "mic") t = go(() => { if (!lock) { got = new Set(); paint(); } }, 2500); });
  put(s.body, h("div.mid.stack.lg", h("p.big-q", it.q), h("p.soft", { style: { "text-align": "center", "margin-inline": "auto" } }, it.answer.length > 1 ? "Можна натискати по одній ноті. Повторний дотик знімає ноту." : ""), msg)); put(s.tools, h("button.btn.quiet", { onclick: () => { miss = true; if (it.tip) msg.textContent = it.tip; paint(); } }, "Показати")); paint();
}
export function chordDrill(s, { n = 8, part } = {}, done) { let i = part?.i || 0, sum = part?.sum || 0; const step = () => { if (i >= n) { save(); return done({ acc: sum / n, text: `Правильно ${Math.round(sum)} з ${n}.` }); } s.setDots(n, i); const L = taught(s, "chords", Math.max(1, Math.min(8, lvl("harmony") + [0, 1, -1, 0][i % 4]))), it = harmonyItem(L, rng(Date.now())); buildTask(s, it, (a) => { sum += a; i++; part?.keep(i, sum); nudge(S, "harmony", L, a, Date.now(), { quiz: true, guess: it.guess }); step(); }); }; step(); }

/* ---------- Читання з листа ---------- */
export function sightTask(s, { level = taught(s, "sight", Math.max(1, Math.min(8, Math.round(Math.min(skill(S, "play") ?? 1.5, skill(S, "reading") ?? 1.5))))), seed = Date.now(), h: head = "Аркуш, якого ти не бачив" } = {}, done) {
  s.clear(); s.help("sight", true); const score = sightSheet(level, seed), paper = h("div.paper"), msg = h("p.msg", "Подивись пів хвилини: ключі, розмір, стрибки. Потім грай без зупинок."), out = h("div"); let bpm = score.tempo; put(s.body, h("h2", head), msg, paper, out);
  const run = (s.run = new Run(paper, s.kb, { score, hints: 0, fingers: false }));
  const start = () => { put(s.tools, h("p.soft", "Помилився? Іди далі, не повертайся.")); run.tempo(bpm, { count: (n) => { msg.textContent = n || ""; }, done: (rep) => { if (rep.shift) { msg.textContent = ""; put(out, shiftBox(rep.shift)); reveal(out); return put(s.tools, h("button.btn.main", { onclick: () => { put(out); start(); } }, icon("play"), "Ще раз")); } if (rep.missed < rep.total) s.beat(); doneNotes(rep); const acc = rep.score * Math.min(1, (bpm / score.tempo) * 1.05); nudge(S, "play", level, acc); nudge(S, "reading", Math.max(1, level), rep.pitch); save(); msg.textContent = ""; put(out, resultCard(rep, { score })); reveal(out); put(s.tools, h("button.btn", { onclick: () => run.demo(bpm) }, icon("ear"), "Як має звучати"), h("button.btn.main", { onclick: () => done({ acc, rep, text: `Рівень ${level}: ноти ${pct(rep.pitch)}, ритм ${pct(rep.rhythm)}.` }) }, "Далі")); } }); };
  put(s.tools, h("button.btn.main", { onclick: start }, icon("play"), "Грати"), seg([[0.75, "Повільніше"], [1, "Звичайно"], [1.2, "Швидше"]], 1, (v) => { bpm = Math.round(score.tempo * v); }, "Темп"));
}
export function sightDrill(s, { n = 3, part } = {}, done) { let i = part?.i || 0, sum = part?.sum || 0; const step = () => { if (i >= n) return done({ acc: sum / n, text: `Зіграно аркушів: ${n}. Точність ${pct(sum / n)}.` }); s.setDots(n, i); sightTask(s, { h: `Аркуш ${i + 1} з ${n}` }, (r) => { sum += r.acc; i++; part?.keep(i, sum); step(); }); }; step(); }

/* ---------- Гра подумки ---------- */
export function mentalTask(s, { piece, from = 0, to } = {}, done) {
  // без інструмента: розібрати → уявити під метроном → відтворити з пам'яті
  s.clear(); s.help("mental"); const go = timer(s); let score = piece && getScore(piece), title; if (score) { const p = S.pieces[piece] || {}; if (to === undefined) { const a = p.weak ? p.weak.from : (dayTurn() * 2) % Math.max(1, score.bars.length - 1); from = Math.min(a, Math.max(0, score.bars.length - 2)); to = Math.min(score.bars.length - 1, from + 1); } title = `${metaOf(piece).title}, такти ${from + 1}–${to + 1}`; }
  else { const L = lvl("memory"); score = sightSheet(taught(s, "sight", Math.min(4, Math.max(1, Math.round(L / 2) + 1))), Date.now(), { hands: "R" }); from = 0; to = L < 4 ? 1 : 2; title = "Новий уривок"; }
  const hand = score.usesR ? "R" : "L", sel = select(score, { from, to, hand }), seq = sel.steps.map((x) => Math.max(...x.notes.map((n) => n.midi))).slice(0, 12), paper = paperOf(score, { from, to, hand, fingers: true });
  const dir = seq.slice(1).map((m, i) => Math.sign(m - seq[i])), ups = dir.filter((x) => x > 0).length, downs = dir.filter((x) => x < 0).length, high = Math.max(...seq);
  const A = () => { s.kb.hidden = true; put(s.body, h("h2", title), h("p", "Подивись на ноти й почуй їх у голові, не граючи. Що вчиш подумки, краще робити малими шматками."), paper, h("div.panel.stack", h("h3", "Розбери уривок"), h("ul.tips", h("li", "Де мелодія йде кроками, а де стрибає?"), h("li", "Чи є зворот, що повторюється?"), h("li", "Яким пальцем почнеш і де рука зрушить?")))); put(s.tools, h("button.btn", { onclick: () => { muteFor(8); const c = audio().currentTime + 0.1, k = 60 / score.tempo / 480; sel.steps.forEach((st) => st.notes.forEach((n) => note(n.midi, { at: c + (st.t - sel.t0) * k, dur: n.d * k }))); } }, icon("ear"), "Послухати один раз"), h("button.btn.main", { onclick: Q1 }, "Розібрано")); };
  const Q1 = () => { hush(); const o = [ups > downs ? 0 : ups < downs ? 1 : 2]; choice(s, { q: "Не дивлячись: куди мелодія рухається частіше?", opts: ["Угору", "Униз", "Порівну"], right: o[0], quick: true }, B); };
  const B = () => { s.clear(); s.kb.hidden = true; const m = h("p.msg", "Стукай пальцями по столу й чуй кожну ноту всередині."); put(s.body, h("h2", "Зіграй подумки двічі"), paper, m); const beat = 60 / (score.tempo * 0.8), len = ((sel.end - sel.t0) / 480) * beat; const go2 = timer(s);
    put(s.tools, h("button.btn.main", { onclick: () => { const t = audio().currentTime + 0.3, N = score.den === 8 ? 3 : score.num; for (let i = 0; i < N + (2 * len) / beat; i++) click(t + i * beat, i % N === 0); put(s.tools, h("p.soft", "Метроном веде, музика лише в голові.")); go2(() => { m.textContent = "Ще раз, тепер намагайся не дивитися в ноти."; }, (0.3 + N * beat + len) * 1000); const iv = setInterval(() => s.beat(), 5000); s.once.push(() => clearInterval(iv)); go2(C, (0.3 + N * beat + 2 * len + 0.4) * 1000); } }, icon("play"), "Почати з метрономом"), h("button.btn.quiet", { onclick: C }, "Пропустити")); };
  const C = () => { echoTask(s, { seq, h: "Тепер з пам'яті: зіграй мелодію", silent: true, tries: 2 }, (a) => { nudge(S, "memory", Math.max(1, Math.min(8, seq.length * 0.8)), a); save(); void high; s.clear(); s.kb.hidden = true; put(s.body, h("div.mid.stack.lg", h("h2", a >= 0.95 ? "Уривок у голові" : a > 0.6 ? "Майже весь на місці" : "Ще не закріпилось"), paper, h("p", a >= 0.95 ? "Наступного разу за інструментом почни саме з нього." : "Подивись, де розійшлося. Наступного разу візьми менший шматок."))); put(s.tools, h("button.btn.main", { onclick: () => done({ acc: a, text: `З пам'яті: ${pct(a)}.` }) }, "Далі")); }); };
  void go; void hasPiano; void phrase; A();
}
const dayTurn = () => new Date().getDate();

/* ---------- Окремий запуск із підсумком ---------- */
const DR = { notes: ["Ноти на швидкість", notesDrill], rhythm: ["Ритм", rhythmDrill], ear: ["Слух", earDrill], chords: ["Акорди", chordDrill], sight: ["Читання з листа", sightDrill], mental: ["Гра подумки", mentalTask], jam: ["Джем", (s, o, d) => jamTask(s, { skip: true, ...o }, d)], comp: ["Акомпанемент", (s, o, d) => jamTask(s, { mode: "comp", form: "two5", ...o }, d)], trade: ["Перекличка", tradeDrill], symbols: ["Знаки акордів", symbolDrill], jear: ["Джазовий слух", jazzEarDrill], tech: ["Гами й вправи", techDrill], touch: ["Дотик", touchDrill], sing: ["Спів на слух", singDrill] };
export function openDrill(kind, opt, exit) {
  const [title, fn] = DR[kind], s = stage({ title, exit, dots: 1 }); if (["mental", "jam", "comp", "trade", "tech"].includes(kind)) s.dots.hidden = true;
  const did = opt?.piece ? `mental:${opt.piece}` : kind, whole = ["mental", "jam", "comp", "tech"].includes(kind), n = opt?.n || 0; let counted = false;
  // вправу, яку вже досить пограли, зараховуємо одразу: вихід хрестиком її не скасовує
  s.credit = () => { if (!counted) { counted = true; track({ did, blocks: 1 }); } };
  const part = () => { if (whole) return {}; const p = partOf(S, kind), q = p && p.n === n ? p : null; return { part: { i: q?.i, sum: q?.sum, keep: (i, sum) => { keepPart(S, kind, { i, sum, n }); save(true); } } }; };
  const run = () => fn(s, { ...opt, ...part() }, (r) => { if (r.skip) { dropPart(S, kind); owe(S, { id: did, kind, title, min: 4 }, r.need); save(); return exit("skip"); } const nd = lessonById[s.need]; dropPart(S, kind); s.credit(); s.clear(); s.kb.hidden = true; put(s.body, h("div.mid.panel.stack", { style: { "max-width": "560px" } }, h("h2", r.acc >= 0.9 ? "Дуже чисто" : r.acc >= 0.7 ? "Добре попрацював" : "Складно, і це нормально"), h("p", r.text), h("p.soft", r.acc >= 0.9 ? "Наступного разу завдання будуть трохи складніші." : r.acc >= 0.7 ? "Складність у самий раз: вчимося там, де виходить не все." : "Наступного разу почнемо з легшого."), nd ? h("p", `Щоб відкрити складніші завдання, пройди ${nd.theory ? "тему" : "урок"} «${nd.title}».`) : null)); put(s.tools, nd ? h("button.btn", { onclick: () => openLesson(nd.id, exit) }, nd.theory ? "Вивчити тему" : "Відкрити урок") : null, h("button.btn", { onclick: run }, "Ще раз"), h("button.btn.main", { onclick: exit }, "Готово")); });
  run();
}
export { parsePitch, parseScore, sourceDialog, plural };
