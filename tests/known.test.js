import test from "node:test"; import assert from "node:assert/strict";
import { knownSteps } from "../js/core/known.js"; import { LESSONS } from "../js/content/course.js"; import { byId, scoreOf, PIECES } from "../js/content/pieces.js";
import { buildPlan, begun, pieceStage, pickPiece } from "../js/core/plan.js"; import { partsOf, record } from "../js/core/parts.js"; import { fresh, setSkill } from "../js/core/state.js";
const now = new Date(2027, 0, 4, 18).getTime(), DAY = 864e5, L = (id) => LESSONS.find((l) => l.id === id), know = (l, pieces) => knownSteps(l, pieces, scoreOf, (id) => byId[id], now);
const songs = LESSONS.filter((l) => l.steps.some((x) => x.t === "play" && typeof x.def === "string")), full = (id) => byId[id].full || id;
/** Твір зіграно повністю в розділі «Твори»: темп rate, точність s. */
const learn = (id, s = 0.95, rate = 1, at = now) => { const sc = scoreOf(id), last = sc.bars.length - 1, rep = { mode: "tempo", score: s, stops: [], bars: sc.bars.map((_, bar) => ({ bar, n: 20, bad: Math.round((1 - s) * 20), off: 0 })) }; let p = { on: true, last: at }; p = { ...p, ...record(sc, p, rep, { hand: "both", from: 0, to: last, bpm: sc.tempo * rate }), both: s }; if (s >= 0.85) p.tempo = rate; if (s >= 0.88 && rate >= 0.95) p.solo = true; return p; };
const all = (l, f) => Object.fromEntries(l.steps.filter((x) => typeof x.def === "string").map((x) => [full(x.def), f(full(x.def))]));

test("вивчене наперед: урок не вчить твір наново, лишає теорію й ритм", () => {
  assert.ok(songs.length > 15);
  for (const l of songs) {
    for (const f of [() => undefined, () => ({ on: true, u: now }), (id) => learn(id, 0.5)]) { const k = know(l, all(l, f)); assert.equal(k.skip.size + k.from.size, 0, l.id); assert.equal(k.all, false); }
    const k = know(l, all(l, learn)); assert.ok(k.all, l.id); l.steps.forEach((x, i) => assert.equal(k.skip.has(i), (x.t === "play" && typeof x.def === "string") || x.t === "mental", `${l.id} крок ${i}`));
    const o = know(l, all(l, (id) => learn(id, 0.95, 1, now - 30 * DAY))), ids = new Set(l.steps.filter((x) => typeof x.def === "string" && x.t === "play").map((x) => x.def)); assert.equal(k.skip.size - o.skip.size, ids.size, `${l.id}: давно не грали, лишається перевірка`);
  }
});
test("вивчене частково: урок продовжує з першого невивченого місця", () => {
  const k = know(L("u11.3"), { kozak: { on: true, last: now, parts: { 0: { R: 0.9, L: 0.9, B: 0.95, T: 0.9 } } } }); assert.deepEqual([...k.skip], [3]); assert.deepEqual([...k.from], [[1, 8], [2, 8]]); assert.equal(k.all, false);
  const g = L("u9.2"), r = know(g, { "greensleeves-full": { on: true, last: now, parts: Object.fromEntries(partsOf(scoreOf("greensleeves-full")).map((u) => [u.from, { R: 0.95 }])) } }); assert.deepEqual([...r.skip], [2], "права рука готова, далі разом");
  const slow = know(L("u1.4"), { mary: { on: true, last: now, both: 0.95, tempo: 0.5 } }); assert.deepEqual([...slow.skip], [3], "повільно вміє, темп лишається");
});
test("план: відкритий твір не стає завданням, готовий не вчиться знову", () => {
  const pieces = Object.fromEntries(PIECES.filter((p) => !p.full).map((p) => [p.id, { ...p, tag: "x" }])), lessons = songs.map((l) => ({ ...l, known: null })), s = fresh(); setSkill(s, "play", 2, now, { m: now });
  s.pieces["maple-full"] = { on: true, u: now }; assert.ok(!begun(s.pieces["maple-full"]));
  const o = { minutes: 35, lessons, pieces, now }, ids = (p) => p.blocks.filter((b) => b.kind === "piece").map((b) => b.piece); assert.ok(!ids(buildPlan(s, o)).includes("maple-full"));
  for (const id of Object.keys(pieces)) { s.pieces = { [id]: learn(id) }; assert.equal(pieceStage(s.pieces[id]), "ready", id); for (let d = 0; d < 8; d++) { assert.notEqual(pickPiece(s, pieces, "jazz", now + d * DAY), id); assert.ok(!ids(buildPlan(s, { ...o, now: now + d * DAY })).includes(id), id); } }
  const a = buildPlan(s, { ...o, lessons: [{ ...lessons[0], known: "all" }] }).blocks.find((b) => b.kind === "lesson"); assert.ok(a.min === 3 && /вже граєш/.test(a.why));
});
test("приватні пісні: зіпсований запис не ламає решти, твір стає на рівень плану", async () => {
  const { goodSongs } = await import("../js/core/songs.js"), { fromNotes } = await import("../js/core/score.js"), ok = { title: "Проба", by: "", genre: "pop", level: 2, key: "C", time: "4/4", tempo: 90, pickup: 0, notes: Array.from({ length: 40 }, (_, i) => [i * 480, 480, 60 + (i % 5), i % 4 ? 0 : 1]) };
  const g = goodSongs({ songs: { "s-a": ok, "s-b": { ...ok, notes: [[0, 480, 200, 0]] }, "s-c": { ...ok, tempo: 0 }, "s-d": null, "elise-full": ok, "s-e": { ...ok, notes: "x" } } }); assert.deepEqual(Object.keys(g), ["s-a"]); assert.deepEqual(goodSongs(null), {});
  const sc = fromNotes({ id: "s-a", ...ok }, ok.notes.map(([t, d, midi, h]) => ({ t, d, midi, hand: h ? "L" : "R" }))); assert.equal(sc.bars.length, 10); assert.ok(partsOf(sc).count >= 1);
});
test("бібліотека: незнайоме закриває твір, урок відкриває, поради лише з відкритого й різні", async () => {
  const { needsOf, missing, readiness, advise, NEEDS } = await import("../js/core/needs.js"), { lessonById } = await import("../js/content/course.js"), { THEORY } = await import("../js/content/theory.js"), ids = new Set([...Object.keys(lessonById), ...THEORY.map((t) => t.id)]);
  for (const x of Object.values(NEEDS)) for (const id of x[1].split("|")) assert.ok(ids.has(id), id);
  const s = fresh(), need = (id) => needsOf(scoreOf(id)); assert.deepEqual(need("mary"), []); assert.ok(need("jcareless").includes("sym") && need("jcareless").includes("swing"));
  assert.equal(readiness(s, need("jcareless"), 2).state, "locked"); for (const m of missing(s, need("jcareless"))) s.lessons[m.id] = { done: now }; assert.equal(readiness(s, need("jcareless"), 2).state, "open"); assert.equal(readiness(s, need("maple-full").filter(() => false), 8).state, "hard");
  const list = PIECES.filter((p) => !p.full).map((p) => ({ id: p.id, level: p.level, tag: p.jazz ? "jazz" : p.by, ...readiness(s, need(p.id), p.level) })), a = advise(s, list, 5); assert.ok(a.length > 1 && a.every((p) => p.state === "open")); assert.ok(new Set(a.map((p) => p.tag)).size > 1);
  const all = fresh(); for (const id of ids) all.lessons[id] = { done: now }; for (const p of list) assert.deepEqual(missing(all, need(p.id)), [], p.id);
  const pieces = Object.fromEntries(PIECES.filter((p) => !p.full).map((p) => [p.id, { ...p, tag: "x", locked: p.id !== "london" }])), st = fresh(); setSkill(st, "play", 1, now, { m: now }); assert.equal(pickPiece(st, pieces, "classic", now), "london");
});
