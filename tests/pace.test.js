import test from "node:test"; import assert from "node:assert/strict";
import { fresh, addDay, setSkill, merge } from "../js/core/state.js"; import { learnPace, secOf, minOf, sizeFor, newLessons, paceReport, SIZE } from "../js/core/pace.js";
import { buildPlan, extraBlock, teacherNote } from "../js/core/plan.js"; import { PassageCoach, slowest } from "../js/core/evaluate.js"; import { pathUnits } from "../js/content/course.js"; import { PIECES } from "../js/content/pieces.js"; import { rhythmOf } from "../js/core/needs.js";
const DAY = 864e5, now = new Date(2027, 0, 5, 12).getTime(), L = pathUnits().flatMap((u) => u.lessons), pieces = Object.fromEntries(PIECES.map((p) => [p.id, { ...p, tag: "x" }]));
const learner = (done = 7, tails = 0) => { const s = fresh(); L.slice(0, done).forEach((l, i) => { s.lessons[l.id] = { done: now - (i < done - 2 ? 2 : 1) * DAY, n: 1, acc: 0.95, u: 1 }; }); setSkill(s, "play", 2); setSkill(s, "rhythm", 2); ["mary", "macdonald", "twinkle"].slice(0, tails).forEach((id, i) => { s.pieces[id] = { on: true, last: now - DAY, both: 0.9 - i / 10, u: i + 1 }; }); addDay(s, "d", { did: "x", sec: 1800 }, now - DAY); return s; };
test("тривалість: вчиться зі справжніх занять, один дивний день її не ламає", () => {
  const s = fresh(), a = secOf(s, "ear"); for (let i = 0; i < 12; i++) learnPace(s, "ear", 8 * 9, 8, now + i); assert.ok(Math.abs(secOf(s, "ear") - 9) < 0.5, String(secOf(s, "ear")));
  const b = secOf(s, "ear"); learnPace(s, "ear", 9e5, 8); assert.ok(secOf(s, "ear") < b * 1.4); learnPace(s, "ear", 0, 8); learnPace(s, "нема", 60, 1); assert.ok(a > 0 && minOf(s, "ear", 8) >= 1); assert.ok(merge(s, fresh()).prefs["pace.ear"]);
  for (const k of Object.keys(SIZE)) { const n = sizeFor(s, k, 3); assert.ok(n >= SIZE[k][0] && n <= SIZE[k][1], k); } assert.equal(sizeFor(s, "touch", 3), 0);
});
test("план заповнює обраний час справжніми хвилинами", () => {
  for (const m of [10, 20, 35, 50]) for (let d = 0; d < 6; d++) { const p = buildPlan(learner(7, 1), { minutes: m, lessons: L, goal: "jazz", pieces, now: now + d * DAY }); assert.ok(p.minutes >= m * 0.75 && p.minutes <= m + 6, `${m}: ${p.minutes}`); assert.equal(new Set(p.blocks.map((b) => b.id)).size, p.blocks.length); }
});
test("нове чекає, коли назбиралося недовченого, але не два дні поспіль", () => {
  const s = learner(7, 3), o = { minutes: 35, lessons: L, goal: "jazz", pieces, now }, p = buildPlan(s, o); assert.ok(!p.blocks.some((b) => b.kind === "lesson")); assert.ok(p.blocks.filter((b) => b.kind === "piece").length >= 2); assert.match(teacherNote(s, p.blocks, now), /без нового уроку/);
  assert.ok(buildPlan(s, { ...o, now: now + DAY }).blocks.some((b) => b.kind === "lesson"), "наступного дня урок є"); assert.equal(extraBlock(s, p.blocks, o).kind, "lesson", "«Хочу ще» дає урок");
  assert.ok(buildPlan(s, { ...o, minutes: 10 }).blocks.some((b) => b.kind === "piece")); assert.equal(newLessons(learner(7, 1), { todo: L.slice(7), all: L, tails: 1, long: true, now }).n, 2); assert.equal(newLessons(learner(7, 2), { todo: L.slice(7), all: L, tails: 2, long: true, now }).n, 1);
  const w = learner(); setSkill(w, "rhythm", 0.5); assert.equal(newLessons(w, { todo: L.slice(7), all: L, now }).why, "level"); assert.equal(newLessons(w, { todo: [], all: L, now }).n, 0);
});
test("тренер не сповільнює до темпу, у якому рівно тримати ритм ще важче", () => {
  assert.equal(slowest(72), 45); assert.equal(slowest(72, 30), 30); assert.ok(slowest(50) <= 35); const c = new PassageCoach(54, 35, slowest(72)), bad = { missed: 2, extra: [], rhythm: 0.4 }; assert.equal(c.bpm, 45); for (let i = 0; i < 9; i++) c.result(bad); assert.equal(c.bpm, 45); assert.equal(rhythmOf([]), 1); assert.equal(rhythmOf(["eighth", "dot"]), 3);
});
test("звіт про темп: середнє на день і прогноз без нескінченностей", () => {
  assert.equal(paceReport(fresh(), 0, 20, now), null); const s = fresh(); addDay(s, "d", { did: "x", sec: 5309 }, now - DAY); addDay(s, "d", { did: "x", sec: 3617 }, now); const r = paceReport(s, 0, 35, now); assert.equal(r.span, 2); assert.equal(Math.round(r.perDay), 74); assert.equal(Math.round(paceReport(s, 0, 35, now + DAY).perDay), 74); assert.ok(!r.sure && r.months >= 1 && r.months <= 3); assert.equal(paceReport(s, 5, 35, now).need, 640);
});
