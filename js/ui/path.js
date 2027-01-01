// Де ти зараз на шляху: наступний урок, етап і грейд. Один розрахунок для плану, курсу, прогресу й уроків.
import { S } from "../core/store.js";
import { STAGES, PATH, pathUnits } from "../content/course.js";
import { GRADES, gradeReport, nextTech } from "../core/grades.js";
import { dayNum } from "../core/srs.js";
import { pieceMap } from "./repo.js";

const pref = (k, d) => S.prefs[k]?.v ?? d;
export const goalOf = () => pref("goal", "jazz");
export const pathLessons = () => pathUnits({ start: pref("start", null), startJazz: pref("startJazz", null), goal: goalOf() }).flatMap((u) => u.lessons);
export const nextLesson = () => pathLessons().find((l) => !S.lessons[l.id]?.done) || null;
/** План і далі йтиме від цього розділу, і основи, і джаз. */
export function startFrom(id) { const u = Date.now(); S.prefs.start = { v: id, u }; S.prefs.startJazz = { v: id, u }; }
export const stageUnits = (g) => STAGES[g].units.filter((u) => goalOf() === "jazz" || !u.jazz);
export const report = (g) => gradeReport(S, g, { lessons: stageUnits(g).flatMap((u) => u.lessons), pieces: pieceMap(), goal: goalOf() });
/** Поточний грейд: етап наступного уроку, а після курсу перший незакритий. Джаз, який наздоганяє основи, етапу не знижує. */
export function gradeNow() {
  const todo = pathLessons().filter((x) => !S.lessons[x.id]?.done), at = (id) => PATH.findIndex((u) => u.id === id); let l = todo[0]; if (l?.jazz && at(l.unit) < at(pref("start", null))) l = todo.find((x) => !x.jazz) || l; if (l) return l.grade;
  const g = GRADES.findIndex((_, i) => !report(i).done); return g < 0 ? GRADES.length - 1 : g; }
/** Гама на сьогодні. null, доки в уроці не показано, як підкладати великий палець. */
export function techNow() { const i = PATH.findIndex((u) => u.id === "u5"), st = PATH.findIndex((u) => u.id === pref("start", null)); return S.lessons["u5.4"]?.done || S.lessons["u7.2"]?.done || st > i ? nextTech(S, gradeNow(), { goal: goalOf(), day: dayNum() }) : null; }
