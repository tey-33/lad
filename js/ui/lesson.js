// Програвач уроку: веде по кроках і повертає до невдалих перевірок.
import { h, put, icon, pct, dialog, toast } from "./dom.js";
import { stage, tempoCtl, resultCard, doneNotes, reveal, shiftBox, wrongText } from "./stage.js";
import { Run, paperOf } from "./run.js";
import { keyboard, fitRange } from "./keyboard.js";
import { lessonById } from "../content/course.js";
import { nextLesson } from "./path.js";
import { parseScore, barNo } from "../core/score.js";
import { rng } from "../core/theory.js";
import { weakSpot } from "../core/evaluate.js";
import { S, save, track } from "../core/store.js";
import { nudge } from "../core/state.js";
import { dayKey } from "../core/srs.js";
import { lessonAt } from "../core/part.js";
import { getScore, fit, fullOf, creditLesson, knownIn } from "./repo.js";
import { piece, runCoach } from "./practice.js";
import { choice, echoTask, buildTask, notesDrill, rhythmTask, earDrill, sightTask, mentalTask } from "./drills.js";
import { jamTask, tradeTask, symbolDrill, jazzEarDrill, techScore } from "./jazz.js";
import { bandFor } from "../core/jazz.js"; import { playBand } from "../audio/band.js"; 
import { owe } from "../core/owe.js"; import { hasPiano } from "../audio/input.js";
import { audio, hush, sequence, load, note } from "../audio/sound.js";

export const scoreOf = (d) => (typeof d === "string" ? getScore(d) : fit(d.tech ? techScore(...d.tech) : parseScore({ id: "x", title: "Вправа", tempo: 72, ...d })));

const KIND = { say: "Пояснення", quiz: "Запитання", find: "Знайти клавішу", play: "Гра", rhythm: "Ритм", echo: "Повторити почуте", notes: "Ноти на швидкість", ear: "Слух", jam: "Гра із супроводом", trade: "Перекличка", sym: "Акорди за назвою", jear: "Джаз на слух", sight: "Читання з листа", mental: "Гра подумки" };
/**
 * only: лише ці кроки, коли надолужуємо пропущене. redo: один крок на вибір, після нього урок іде далі з місця st {i, res, sk}.
 * list: одразу показати перелік кроків.
 */
export function openLesson(id, exit, { only = null, redo = null, st = null, list = false } = {}) {
  const L = lessonById[id]; if (!L) return exit();
  // Твір, вивчений раніше, урок наново не вчить. Пройдений урок, відкритий навмисно, показує все.
  const was = S.lessons[id], known = redo === null && (!was?.done || (was.acc ?? 1) < 0.7 || only?.length) ? knownIn(L) : { skip: new Set(), from: new Map(), all: false }, skipped = known.skip; if (only?.some((k) => !skipped.has(k))) only = only.filter((k) => !skipped.has(k));
  const s = stage({ title: L.title, exit, dots: L.steps.length }), { i: i0, res } = only?.length ? { i: only[0], res: [] } : st ? { i: st.i, res: [...st.res] } : lessonAt(S.lessons[id], L.steps.length); let i = redo ?? i0, sure = false, at = 0, jump = null, told = false, said = false, sk = st ? [...st.sk] : i0 && !only?.length ? [...(S.lessons[id]?.sk || [])] : [];
  const save1 = (p) => { S.lessons[id] = { ...S.lessons[id], ...p, u: Date.now() }; save(); };
  const here = () => (redo === null ? { i, res: [...res], sk: [...sk] } : st), total = L.steps.length, num = h("button.step-b", { onclick: () => steps(), "aria-label": "Кроки уроку" }); if (!only?.length) s.title.after(num);
  const goTo = (k) => { const p = here(); hush(); openLesson(id, exit, k === p.i ? { st: p } : { redo: k, st: p }); };
  /** Перелік кроків: будь-який можна повторити чи подивитися наперед, місце в уроці не губиться. */
  const steps = () => { const p = here(), d = dialog("Кроки уроку", h("p.soft", "Вибери будь-який. Після нього урок продовжиться з того самого місця."), h("ol.list.steps", L.steps.map((x, k) => h("li", h("button.item", { onclick: () => { d.close(); goTo(k); }, "aria-current": k === i ? "step" : null }, h("span.mark" + (k < p.i && !p.sk.includes(k) ? ".ok" : ""), k < p.i && !p.sk.includes(k) ? icon("check") : String(k + 1)), h("div", h("b", x.h || x.q || KIND[x.t]), h("span.soft", p.sk.includes(k) ? "Пропущено" : skipped.has(k) ? "Вже вмієш" : k === p.i ? "Урок зупинився тут" : KIND[x.t]))))))); };
  const next = (acc = 1) => { if (redo !== null) { const r = [...st.res], skip = st.sk.filter((k) => k !== redo); if (redo < st.i) { r[redo] = Math.max(r[redo] ?? 0, acc); save1({ at: st.i, res: r, sk: skip, day: dayKey() }); } return openLesson(id, exit, { st: { i: st.i, res: r, sk: skip }, list: !st.i }); } if (only?.length) { res[i] = acc; i = only[++at] ?? L.steps.length; return step(); } res[i] = acc; if (jump !== null) { for (let k = jump; k < i; k++) res[k] ??= acc; jump = null; } i++; save1({ at: i, res: Array.from(res, (x) => Math.round((x ?? 1) * 100) / 100), sk, day: dayKey() }); step(); };
  const titleOf = (x) => getScore(fullOf(x.def || x.piece)).title;
  /** Крок без інструмента: урок іде далі, а сам крок чекає у списку «Відпрацювати». */
  const later = () => { if (only?.length) return exit("skip"); if (redo !== null) return openLesson(id, exit, { st }); if (!sk.includes(i)) sk.push(i); next(0.5); };
  const step = () => {
    while (i < total && ((sure && L.steps[i].t === "say") || (!only?.length && skipped.has(i)))) { if (skipped.has(i) && !told) told = titleOf(L.steps[i]); res[i] = 1; i++; } if (i >= L.steps.length) return end(); if (told && !said) { said = true; toast(`«${told}»: вивчене пропускаємо.`, 5000); } s.setDots(total, i); num.textContent = `${i + 1} з ${total}`; const x = L.steps[i];
    if (x.t === "say") return sayStep(x); if (x.t === "quiz") { const o = rng(id + i).shuffle(x.opts); return choice(s, { q: x.q, opts: o, right: o.indexOf(x.opts[0]), why: x.why, seq: x.seq, gap: x.gap }, next); }
    if (x.t === "echo") return echoTask(s, { seq: x.seq, h: x.h }, next); if (x.t === "notes") return notesDrill(s, { ids: x.ids, n: x.n, title: x.h }, (r) => next(r.acc));
    if (x.t === "rhythm") return rhythmTask(s, { score: scoreOf(x.def), h: x.h }, (r) => { nudge(S, "rhythm", L.level, r.acc); next(r.acc); });
    if (x.t === "find") return buildTask(s, x.any ? { q: x.q, answer: [x.keys[0]], anyOct: true, show: x.show } : { q: x.q, answer: x.keys, anyOct: !!x.chord, bass: !!x.bass, show: x.show }, next, { strict: !x.any });
    if (x.t === "ear") return earDrill(s, { n: x.n || 5, level: x.level }, (r) => { s.setDots(L.steps.length, i); next(r.acc); });
    if (x.t === "jam") return jamTask(s, { lock: true, ...x }, (r) => next(Math.max(0.6, r.acc))); if (x.t === "trade") return tradeTask(s, x, (r) => next(r.acc));
    if (x.t === "sym") return symbolDrill(s, x, (r) => { s.setDots(L.steps.length, i); next(r.acc); }); if (x.t === "jear") return jazzEarDrill(s, x, (r) => { s.setDots(L.steps.length, i); next(r.acc); });
    if (x.t === "sight") return sightTask(s, { level: x.level, h: x.h }, (r) => next(r.acc)); if (x.t === "mental") return mentalTask(s, x, (r) => next(r.acc));
    return playStep(known.from.has(i) ? { ...x, from: known.from.get(i), cont: true } : x);
  };
  const sayStep = (x) => {
    s.clear(); const sc = x.def ? scoreOf(x.def) : x.piece ? getScore(x.piece) : null, kids = [h("h2", x.h), h("p", x.p)];
    if (sc) kids.push(paperOf(sc)); put(s.body, h("div.mid.stack.lg", { style: { "max-width": x.piece ? "1080px" : "720px" } }, kids));
    let kb; if (x.keys) { kb = keyboard(fitRange(Math.min(...x.keys), Math.max(...x.keys), matchMedia("(max-width: 760px)").matches ? 14 : 24)); put(s.kb, kb.el); kb.el.style.height = "100%"; x.keys.forEach((m, j) => kb.mark(m, "hR", x.fing?.[j])); s.once.push(() => kb.destroy()); } else s.kb.hidden = true;
    const hear = () => { if (sc) { const k = 60 / sc.tempo / 480, t = 0.15; hush(); load(); if (sc.chg && sc.band) playBand(bandFor(sc, { to: Math.min(sc.bars.length - 1, Math.ceil(16 / k / sc.barLen) - 1) }, { comp: !sc.usesL }), { t0: audio().currentTime + t, spb: k * 480 }); { const c = audio().currentTime + t; sc.steps.filter((st) => st.t * k < 16).forEach((st) => st.notes.forEach((n) => note(n.midi, { at: c + st.t * k, dur: n.d * k * 0.95, vel: n.hand === "L" ? 0.45 : 0.7 }))); } } else if (x.seq) { hush(); load(); sequence(x.seq, { gap: 0.8 }); } else sequence(x.keys.map((m) => [m]), { gap: 0.5 }); };
    put(s.tools, L.theory && i === 0 ? h("button.btn.quiet", { onclick: () => { sure = true; step(); } }, "Уже знаю, лише запитання") : null, sc || x.keys ? h("button.btn", { onclick: hear }, icon("ear"), "Послухати") : null, h("button.btn.main", { onclick: () => next() }, "Зрозуміло"));
  };
  const playStep = (x) => {
    s.clear(); s.help(x.mode === "wait" ? "wait" : "tempo", true); const score = scoreOf(x.def), paper = h("div.paper"), msg = h("p.msg", x.mode === "wait" ? "Грай у своєму темпі." : `Спершу послухай удари, потім грай разом із ними. Зашвидко? Зменш темп.`), out = h("div"), pid = typeof x.def === "string" ? x.def : null; let tries = 0, bpm = x.bpm || 60, hints = x.hints; const exam = pid && x.mode === "wait" && redo === null && !only?.length && jump === null ? L.steps.findLastIndex((y, k) => k > i && y.def === pid && y.mode === "tempo") : -1;
    put(s.body, h("h2", x.h), x.cont ? h("p.soft", `Попереднє вже вивчено, тож починаємо з такту ${barNo(score, x.from)}.`) : null, msg, paper, out); const run = (s.run = new Run(paper, s.kb, { score, hand: x.hand || "both", from: x.from || 0, to: x.to ?? score.bars.length - 1, hints, fingers: x.mode === "wait" || hints > 0 }));
    const cb = { count: (n) => { msg.className = "msg"; msg.textContent = n || ""; }, wrong: (r) => { s.beat(); msg.className = "msg bad"; msg.textContent = wrongText(r); }, step: () => { s.beat(); msg.textContent = ""; }, done: (rep) => {
      s.beat(); if (rep.shift) { msg.className = "msg"; msg.textContent = ""; put(out, shiftBox(rep.shift)); idle(); return reveal(out); } doneNotes(rep); tries++; const good = rep.score >= (x.mode === "wait" ? 0.75 : 0.8) && (rep.stops?.length || 0) < 2; msg.className = "msg"; msg.textContent = "";
      if (x.mode === "tempo") nudge(S, "play", L.level, rep.score);
      if (pid) creditLesson(pid, rep, { hand: score.usesL && score.usesR ? x.hand || "both" : "both", from: x.from || 0, to: x.to ?? score.bars.length - 1, bpm });
      const w = !good && x.mode === "tempo" ? weakSpot(rep, score.bars.length) : null;
      put(out, resultCard(rep, { score })); reveal(out);
      put(s.tools, h("button.btn", { class: good ? "" : "main", onclick: () => { if (!good && x.mode === "tempo") { bpm = Math.max(40, Math.round(bpm * 0.85)); hints = 2; run.set({ hints }); } go(); } }, good ? "Ще раз" : x.mode === "tempo" ? "Ще раз, повільніше й з підказками" : "Ще раз"), w ? h("button.btn", { onclick: () => runCoach(s, { score, hand: x.hand || "both", from: w.from, to: w.to, target: bpm, done: () => playStep(x), back: () => playStep(x) }) }, "Відпрацювати складне місце") : null, h("button.btn", { class: good ? "main" : "", onclick: () => next(rep.score) }, good ? "Далі" : "Далі, повернусь пізніше"), jump !== null && !good ? h("button.btn", { onclick: () => { i = jump; jump = null; step(); } }, "Вчити по кроках") : null);
    } };
    const go = () => { put(out); if (x.mode === "wait") { run.wait(cb); msg.className = "msg"; msg.textContent = "Застосунок чекає на тебе."; } else run.tempo(bpm, cb); put(s.tools, h("button.btn", { onclick: () => { run.stop(); idle(); } }, icon("stop"), "Стоп")); };
    const idle = () => put(s.tools, h("button.btn.main", { onclick: go }, icon("play"), "Грати"), h("button.btn", { onclick: () => run.demo(bpm === 60 && x.mode === "wait" ? Math.round(score.tempo * 0.85) : bpm) }, icon("ear"), "Приклад"), x.mode === "tempo" ? tempoCtl(() => bpm, (v) => { bpm = v; }, Math.max(120, x.bpm)) : null, tries ? null : [exam > i ? h("button.btn.quiet", { onclick: () => { jump = i; i = exam; step(); } }, "Я вже граю цей твір") : null, h("button.btn.quiet", { onclick: later }, "Пропустити")]);
    idle(); if (x.cont) setTimeout(() => { const m = run.svg?.querySelector(`.mbar[data-bar="${x.from}"]`), box = paper.closest(".s-body"); if (m && box) { box.scrollTop += m.getBoundingClientRect().top - box.getBoundingClientRect().top - 90; paper.scrollLeft += m.getBoundingClientRect().left - paper.getBoundingClientRect().left - 12; } }, 60);
  };
  const end = () => {
    num.remove();
    if (only?.length) { const a = only.map((k) => res[k] ?? 0), acc = a.reduce((x, y) => x + y, 0) / a.length, old = S.lessons[id] || {}; track({ did: `lesson:${id}`, blocks: 1 }); save1({ acc: Math.max(old.acc || 0, Math.min(1, (old.acc || 0) + (acc - 0.5) * (a.length / L.steps.length))) }); s.clear(); s.kb.hidden = true;
      put(s.body, h("div.mid.panel.stack", { style: { "max-width": "600px" } }, h("h2", "Відпрацьовано"), h("p", `Пропущене з уроку «${L.title}» тепер зіграно, точність ${pct(acc)}.`))); return put(s.tools, h("button.btn.main", { onclick: () => exit() }, "Готово")); }
    const graded = res.filter((_, j) => L.steps[j]?.t !== "say"), acc = graded.length ? graded.reduce((a, b) => a + (b ?? 1), 0) / graded.length : 1; const old = S.lessons[id] || {}, same = old.done && dayKey(old.done) === dayKey(); save1({ done: Date.now(), n: (old.n || 0) + (same ? 0 : 1), at: 0, res: [], sk: [], acc: same ? Math.max(old.acc || 0, acc) : acc }); track({ did: `lesson:${id}`, blocks: 1 }); if (sk.length) { owe(S, { id: `lesson:${id}`, kind: "lesson", lesson: id, steps: sk, title: L.title, min: Math.max(2, sk.length * 2) }, hasPiano() ? "time" : "piano"); save(); }
    s.clear(); s.kb.hidden = true; s.setDots(L.steps.length, L.steps.length); const nx = nextLesson(), pc = L.steps.find((x) => x.addPiece)?.addPiece, bad = L.steps.map((x, j) => [x, j]).filter(([x, j]) => x.t !== "say" && !sk.includes(j) && (res[j] ?? 1) < 0.7);
    put(s.body, h("div.mid.panel.stack", { style: { "max-width": "600px" } }, h("h2", L.theory ? "Тему пройдено" : "Урок пройдено"), h("p", L.theory ? `Правильних відповідей ${pct(acc)}. Тепер вправи питатимуть і про це.` : L.steps.some((x, j) => x.t !== "say" && !(told && skipped.has(j))) ? `Точність уроку ${pct(acc)}.` : "Нових вправ у ньому для тебе не було."), pc ? h("p", told && known.all ? `«${getScore(fullOf(pc)).title}» ти вже граєш, тож урок не вчив цього твору наново.` : fullOf(pc) !== pc ? `«${getScore(fullOf(pc)).title}» додано до твоїх творів, уже повністю. Далі заняття вестиме частинами.` : `«${getScore(pc).title}» додано до твоїх творів. ${piece(pc).card ? "Завтра план запропонує зіграти на холодну." : "Далі заняття допоможе довивчити."}`) : null, sk.length ? h("p", "Пропущені вправи чекають на головній у списку «Відпрацювати».") : null, bad.length ? h("p.soft", `Варто повторити: ${bad.map(([x]) => (x.h || x.q).replace(/[.?:]$/, "").replace(/^./, (c) => c.toLowerCase())).slice(0, 3).join("; ")}.`) : null));
    put(s.tools, bad.length ? h("button.btn", { onclick: () => { i = bad[0][1]; step(); } }, "Повторити слабке") : null, nx ? h("button.btn", { onclick: () => openLesson(nx.id, exit) }, `Далі: ${nx.title}`) : null, h("button.btn.main", { onclick: () => exit() }, "Готово"));
  };
  step(); if (list) steps();
}
