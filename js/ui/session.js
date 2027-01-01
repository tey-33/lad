// Заняття дня: застосунок сам веде від завдання до завдання, як учитель на уроці.
import { h, put, icon, pct, plural } from "./dom.js";
import { S, save, local, saveLocal } from "../core/store.js";
import { buildPlan, extraBlock } from "../core/plan.js";
import { daySum, streakInfo, nextMark, SKILLS } from "../core/state.js";
import { dayKey, DAY } from "../core/srs.js";
import { UNITS, LESSONS, JAZZ_UNITS, lessonById } from "../content/course.js";
import { pieceMap } from "./repo.js";
import { hasPiano } from "../audio/input.js";
import { stage, sourceDialog } from "./stage.js";
import { openLesson } from "./lesson.js";
import { openPiece } from "./practice.js";
import { openDrill } from "./drills.js";
import { openAssessment } from "./assessment.js";

const pref = (k, d) => S.prefs[k]?.v ?? d;
export const goalOf = () => pref("goal", "jazz");
export const measured = () => SKILLS.some((k) => S.skills[k]?.m);
const home = () => { if (location.hash === "#/") dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = "#/"; };

/** Порядок уроків: з розділу, який відповідає рівню; раніші доступні, але план їх не нав'язує. */
function lessonPath() { const st = pref("start", null); if (!st) return LESSONS; const i = Math.max(0, UNITS.findIndex((u) => u.id === st)); return UNITS.slice(i).flatMap((u) => u.lessons); }
function jazzPath() { const i = Math.max(0, JAZZ_UNITS.findIndex((u) => u.id === pref("startJazz", null))); return JAZZ_UNITS.slice(i).flatMap((u) => u.lessons); }
const opts = () => ({ minutes: pref("minutes", 20), away: local.away ?? false, lessons: lessonPath(), jazz: jazzPath(), goal: goalOf(), pieces: pieceMap() });

/* План складається раз на день і зберігається: завдання не міняються під час заняття, телефон і комп'ютер бачать той самий список. */
const slot = () => `plan.${local.away ? "a" : "p"}`;
const keep = (v) => { S.prefs[slot()] = { v, u: Date.now() }; save(true); };
export function planToday() {
  const o = opts(), day = dayKey(), did = new Set(daySum(S, day).did), sig = [o.minutes, o.goal, pref("start", ""), pref("startJazz", ""), measured()].join("|"); let v = S.prefs[slot()]?.v;
  if (!v || v.day !== day || v.sig !== sig) {
    const test = did.has("test") || (!measured() && Object.values(S.lessons).filter((l) => l.done).length <= 2);
    v = { day, sig, blocks: buildPlan(S, { ...o, test }).blocks.map(({ done, ...b }) => b), skip: v?.day === day ? v.skip : [] }; keep(v);
  }
  const blocks = v.blocks.filter((b) => (!b.piece || o.pieces[b.piece]) && (!b.lesson || lessonById[b.lesson])).map((b) => ({ ...b, done: did.has(b.id), skip: !did.has(b.id) && v.skip.includes(b.id) }));
  return { blocks, cur: blocks.findIndex((b) => !b.done && !b.skip), left: blocks.filter((b) => !b.done && !b.skip).reduce((a, b) => a + b.min, 0), started: blocks.some((b) => b.done) };
}
const skip = (id) => { const v = S.prefs[slot()].v; keep({ ...v, skip: [...v.skip, id] }); };

export const canExtra = () => !!extraBlock(S, planToday().blocks, opts());
export function startExtra() { const b = extraBlock(S, planToday().blocks, opts()); if (!b) return home(); const v = S.prefs[slot()].v; keep({ ...v, blocks: [...v.blocks, b] }); launch(b); }
export function startSession() { const p = planToday(); p.cur < 0 ? finish() : launch(p.blocks[p.cur]); }

/** Відкрити завдання плану; після нього заняття веде далі. Вихід хрестиком до завершення повертає на головну. */
export function launch(b) {
  const need = ["piece", "cold", "sight", "tech"].includes(b.kind) && !hasPiano(), exit = () => after(b.id);
  const go = () => {
    if (b.kind === "test") return openAssessment(exit, { plan: true }); if (b.kind === "lesson") return openLesson(b.lesson, exit);
    if (b.kind === "piece") return openPiece(b.piece, { exit, plan: b.min }); if (b.kind === "cold") return openPiece(b.piece, { cold: true, exit });
    openDrill(b.kind, b.kind === "mental" && b.piece ? { piece: b.piece } : { n: b.kind === "sight" ? 2 : undefined }, exit);
  };
  if (need && !local.asked) { local.asked = true; saveLocal(); return sourceDialog(go); } go();
}
function after(id) { const p = planToday(), b = p.blocks.find((x) => x.id === id); if (!b?.done) return home(); p.cur < 0 ? finish() : between(b); }

function between(prev) {
  const p = planToday(), b = p.blocks[p.cur]; if (!b) return finish();
  const s = stage({ title: "Заняття", exit: home, dots: p.blocks.length, pos: p.cur }); s.kb.hidden = true;
  put(s.dots, p.blocks.map((x, i) => h(`i${x.done ? ".d" : i === p.cur ? ".c" : ""}`)));
  put(s.body, h("div.mid.stack.lg", { style: { "max-width": "600px" } }, prev ? h("p.soft", `Зроблено: ${prev.title}.`) : null, h("h2.big-q", b.title), h("p", b.why), h("p.soft", `${b.min} хв. Усього лишилося ${p.left} ${plural(p.left, "хвилина", "хвилини", "хвилин")}.`)));
  put(s.tools, h("button.btn.quiet", { onclick: () => { skip(b.id); between(null); } }, "Пропустити"), h("button.btn.main", { onclick: () => launch(b) }, icon("play"), "Почати"));
}

function finish() {
  const s = stage({ title: "Заняття", exit: home }); s.kb.hidden = true;
  const p = planToday(), d = daySum(S, dayKey()), st = streakInfo(S), done = p.blocks.filter((b) => b.done), min = Math.max(1, Math.round(d.sec / 60)), now = Date.now();
  const tm = buildPlan(S, { ...opts(), now: now + DAY }).blocks.filter((b) => ["lesson", "piece", "cold"].includes(b.kind)).slice(0, 3).map((b) => `«${b.title}»`);
  put(s.body, h("div.mid.stack.lg", { style: { "max-width": "600px" } }, h("h2.big-q", done.length ? "Заняття закінчено" : "На сьогодні досить"),
    done.length ? h("div.scores", h("div", h("b.num", String(min)), h("span", `${plural(min, "хвилина", "хвилини", "хвилин")} сьогодні`)), h("div", h("b.num", String(done.length)), h("span", plural(done.length, "завдання", "завдання", "завдань"))), d.notes ? h("div", h("b.num", pct(d.ok / d.notes)), h("span", "правильні ноти")) : null, h("div", h("b.num", String(st.n)), h("span", `${plural(st.n, "день", "дні", "днів")} стріку`))) : null,
    h("p", streakText(st)), tm.length ? h("p", `Завтра: ${tm.join(", ")}.`) : null, h("p.soft", "Сон закріпить вивчене, тож краще повернутися завтра, ніж сьогодні повторювати те саме.")));
  put(s.tools, canExtra() ? h("button.btn", { onclick: startExtra }, "Хочу ще") : null, h("button.btn.main", { onclick: home }, "Закінчити"));
}

export function streakText(st = streakInfo(S)) {
  const days = (n) => `${n} ${plural(n, "день", "дні", "днів")}`;
  if (!st.today) return !st.n ? "Зроби одне завдання, і стрік почнеться." : st.rest ? "Сьогодні ще не зараховано. Вистачить одного завдання." : "Сьогодні ще не зараховано, а запасний день уже використано. Вистачить одного завдання.";
  const m = nextMark(st.n); return st.mark ? `${days(st.n)} стріку. Так тримати!` : `Сьогодні зараховано. До ${m} ${plural(m, "дня", "днів", "днів")} лишилося ${m - st.n}.`;
}
