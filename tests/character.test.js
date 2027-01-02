import test from "node:test"; import assert from "node:assert/strict";
import { PIECES } from "../js/content/pieces.js"; import { parseScore, select, Q } from "../js/core/score.js"; import { judge } from "../js/core/evaluate.js"; import { characterOf, judgeCharacter, shape, usualOf } from "../js/core/character.js";
import { rng } from "../js/core/theory.js"; import { owe, settle, debts, oldest, needOf, canNow, oweKey } from "../js/core/owe.js"; import { fresh, merge } from "../js/core/state.js"; import { buildPlan } from "../js/core/plan.js"; import { techScore, TECH } from "../js/core/jam.js"; import { touchOfScale } from "../js/core/touch.js"; import { LESSONS } from "../js/content/course.js"; import { engrave } from "../js/core/engrave.js"; import { shiftOf, shiftTitle, shiftText } from "../js/core/shift.js"; import { mudOf } from "../js/core/character.js";

/** Зіграти через «кабель»: f задає силу 0–1 і частку тривалості кожної ноти. */
function perform(s, f, bpm = s.tempo, r = rng(3)) {
  const sel = select(s, {}), k = 60 / bpm / Q, pl = [], offs = []; for (const st of sel.steps) for (const n of st.notes) { const t = (st.t - sel.t0) * k + (r.int(0, 20) - 10) / 1000, z = f(n, st); pl.push({ midi: n.midi, t, vel: z.vel }); offs.push({ midi: n.midi, on: t, t: t + n.d * k * z.len + 0.005 }); }
  for (const o of offs) for (const q of pl) if (q.midi === o.midi && q.t > o.on && q.t - 0.02 < o.t) o.t = q.t - 0.02; // ту саму клавішу спершу відпускають
  offs.sort((a, b) => a.t - b.t); const rep = judge(sel, pl, { bpm, offs }); rep.cable = true; rep.from = sel.t0; rep.pedal = []; for (const n of rep.notes) if (n.vel) n.vel = Math.round(n.vel * 127); return rep;
}
test("характер: є опис кожного твору; приклад учителя проходить власну перевірку", () => {
  for (const p of PIECES) { assert.ok(characterOf(p.id), p.id); const s = parseScore(p), r = rng(7), rep = perform(s, (n, st) => { const z = shape(p.id, s, n, st.bar, st.t); return { ...z, vel: z.vel + (r.int(0, 6) - 3) / 127 }; }), c = judgeCharacter(p.id, rep, s, { usual: 79 }); assert.ok(c, p.id); assert.ok(c.items.length, p.id); assert.ok(c.ok, `${p.id} ${JSON.stringify(c.items.filter((x) => !x.ok))}`); }
});
test("характер: рівна механічна гра не проходить там, де потрібні відтінки", () => {
  let n = 0; for (const p of PIECES) { const c = characterOf(p.id); if (!(c.s || c.g || c.b || c.m === "R")) continue; const s = parseScore(p), r = rng(9); if (!s.usesL && !c.s && !c.g && !c.b) continue; const j = judgeCharacter(p.id, perform(s, () => ({ vel: 0.62 + (r.int(0, 4) - 2) / 127, len: 0.9 })), s); assert.ok(j && !j.ok && j.score < 0.95, p.id); assert.ok(j.say.length > 20 && !/undefined|NaN/.test(j.say)); n++; } assert.ok(n > 50);
});
test("характер: дірки в легато видно, педаль їх закриває, без кабелю мовчимо", () => {
  const s = parseScore(PIECES.find((p) => p.id === "ode1")), v = () => ({ vel: 0.6 + Math.random() * 0.05, len: 0.6 }), rep = perform(s, v, 60); assert.ok(!judgeCharacter("ode1", rep, s).ok); rep.pedal = [[-1, Infinity]]; assert.ok(judgeCharacter("ode1", rep, s).ok); rep.cable = false; assert.equal(judgeCharacter("ode1", rep, s), null);
  assert.equal(usualOf({ a: 70, b: 80 }), null); assert.equal(usualOf({ a: 70, b: 80, c: 90, x: 10 }, "x"), 80);
});
test("гами з грейдів: розбіжна хроматична, септакорд, уривчаста з крапками", () => {
  for (const key of ["D", "Gb"]) { const s = techScore("chromc", key, "both"), R = s.hands.R.filter((e) => !e.rest).map((e) => e.notes[0].midi), L = s.hands.L.filter((e) => !e.rest).map((e) => e.notes[0].midi); assert.equal(R.length, L.length); R.slice(1).forEach((m, i) => assert.equal(Math.abs(m - R[i]), 1)); R.forEach((m, i) => assert.equal(m - R[0], L[0] - L[i])); assert.ok(Math.min(...L) >= 36 && Math.max(...R) <= 96); }
  const g = techScore("chromc", "Gb", "both"); assert.deepEqual([g.hands.L[0].notes[0].midi % 12, g.hands.R[0].notes[0].midi % 12], [6, 10]);
  const d = techScore("dim7", "B", "R").hands.R.filter((e) => !e.rest).map((e) => e.notes[0]); assert.deepEqual(d.slice(0, 5).map((n) => n.midi - d[0].midi), [0, 3, 6, 9, 12]); assert.deepEqual([d[3].step, d[3].alter], [5, -1]);
  const st = techScore("stacc", "Ab", "R"), flat = techScore("scale", "Ab", "R"), dots = (s) => engrave(s, { width: 900 }).svg.split('class="dot"').length; assert.ok(dots(st) >= dots(flat) + 29); assert.ok(!/NaN|undefined/.test(engrave(st, { width: 340 }).svg));
  const sh = perform(st, () => ({ vel: 0.6, len: 0.4 }), 120), lg = perform(st, () => ({ vel: 0.6, len: 0.95 }), 120); assert.ok(touchOfScale(sh.notes, "sta").ok); assert.ok(!touchOfScale(lg.notes, "sta").ok); assert.ok(touchOfScale(lg.notes).ok); assert.ok(!touchOfScale(sh.notes).ok);
});
test("відпрацювати: пропущене живе, доки не зроблене, і план його повертає", () => {
  const a = fresh(), now = new Date(2027, 2, 10, 12).getTime(), b = { id: "tech", kind: "tech", tech: { kind: "scale", key: "G", hand: "R" }, title: "Гама", min: 4, why: "x" }; owe(a, b, "piano", now - 3 * 864e5); owe(a, b, "piano", now - 864e5); assert.equal(debts(a).length, 1); assert.equal(debts(a)[0].at, now - 3 * 864e5); assert.equal(debts(a)[0].b.why, undefined); assert.equal(oweKey(b), "tech:scale.G.R");
  owe(a, { id: "lesson:u1.2", kind: "lesson", lesson: "u1.2", steps: [2], title: "Урок", min: 3 }, "piano", now); assert.equal(debts(a).length, 2); assert.equal(oldest(a, now).k, "tech:scale.G.R"); const c = JSON.parse(JSON.stringify(a)); assert.ok(settle(c, "tech:scale.G.R", now + 5)); assert.ok(!settle(c, "нема", now)); assert.equal(debts(merge(a, c)).length, 1); assert.equal(debts(merge(c, a)).length, 1);
  const s = fresh(); s.lessons["u1.1"] = { done: now - 864e5, acc: 1, n: 1 }; const pl = buildPlan(s, { minutes: 20, lessons: LESSONS, owed: { ...b, why: "Надолужимо." }, now }); assert.ok(pl.blocks.some((x) => x.owed && x.id === "tech")); assert.equal(pl.blocks.filter((x) => x.id === "tech").length, 1); assert.ok(!buildPlan(s, { minutes: 10, lessons: LESSONS, owed: b, now }).blocks.some((x) => x.owed));
  assert.equal(needOf({ kind: "touch" }), "cable"); assert.equal(needOf({ kind: "rhythm" }), null); assert.ok(!canNow({ need: "cable" }, { piano: true, cable: false })); assert.ok([0, 1].some((i) => buildPlan(s, { minutes: 35, lessons: LESSONS, sing: true, now: now + i * 864e5 }).blocks.some((x) => x.kind === "sing")));
});

test("зсув: Transpose видно в кожному творі, чиста й просто погана гра його не дають", () => {
  for (const p of PIECES) { const s = parseScore(p), sel = select(s, {}), r = rng(5), all = sel.steps.flatMap((st, i) => r.shuffle(st.notes).map((n, j) => ({ midi: n.midi, t: i * 0.3 + j * 0.01 }))); if (all.length < 8) continue;
    assert.equal(shiftOf(sel.steps, all), 0, p.id); for (const d of [-12, -3, 2, 7]) assert.equal(shiftOf(sel.steps, all.filter(() => r.int(0, 19) > 0).map((n) => ({ ...n, midi: n.midi + d }))), d, `${p.id} ${d}`);
    assert.equal(shiftOf(sel.steps, all.map((n) => ({ ...n, midi: n.midi + r.int(-4, 4) }))), 0, p.id); assert.equal(shiftOf(sel.steps, all.slice(0, 4)), 0); }
  assert.equal(shiftTitle(2), "Усе звучить на 2 півтони вище, ніж у нотах"); assert.ok(/октаву нижче/.test(shiftTitle(-12))); assert.ok(/рука/.test(shiftText(7)));
});
test("педаль: вчасна зміна чиста, затримана змішує акорди, без педалі мовчимо", () => {
  const s = parseScore(PIECES.find((p) => p.id === "canon")), rep = perform(s, (n, st) => { const z = shape("canon", s, n, st.bar, st.t); return z; }), ns = rep.notes.filter((n) => n.state !== "missed"), starts = [...new Set(ns.map((n) => n.bar))].map((b) => Math.min(...ns.filter((n) => n.bar === b).map((n) => n.pt)));
  assert.equal(mudOf(ns, []), null); const good = starts.map((t, i) => [t + 0.2, (starts[i + 1] ?? 1e9) + 0.15]), a = mudOf(ns, good); assert.ok(a.all >= 2); assert.equal(a.mud.length, 0); const b = mudOf(ns, [[-1, Infinity]]); assert.equal(b.mud.length, b.all);
  rep.pedal = [[-1, Infinity]]; const c = judgeCharacter("canon", rep, s), it = c.items.find((x) => x.k === "ped"); assert.ok(!it.ok && /такти \d/.test(it.say), JSON.stringify(it)); rep.pedal = good; assert.ok(judgeCharacter("canon", rep, s).items.find((x) => x.k === "ped").ok);
  for (const p of PIECES) { const q = parseScore(p), rp = perform(q, () => ({ vel: 0.6, len: 0.95 })), n1 = rp.notes.filter((n) => n.state !== "missed"), n2 = n1.some((n) => n.hand === "L") ? n1.filter((n) => n.hand === "L") : n1, t = [...new Set(n2.map((n) => n.bar))].map((x) => Math.min(...n2.filter((n) => n.bar === x).map((n) => n.pt))), m = mudOf(n1, t.map((x, i) => [x + 0.2, (t[i + 1] ?? 1e9) + 0.1])); assert.ok(!m || !m.mud.length, p.id); }
});
