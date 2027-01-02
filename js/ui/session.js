// Заняття дня: застосунок сам веде від завдання до завдання, як учитель на уроці.
import { h, put, icon, pct, plural } from "./dom.js";
import { S, save, local, saveLocal } from "../core/store.js";
import { buildPlan, extraBlock, pieceStage } from "../core/plan.js";
import { nextTheory } from "../core/teach.js";
import { doneCount, daySum, streakInfo, nextMark, SKILLS } from "../core/state.js";
import { dayKey, DAY, isDue } from "../core/srs.js";
import { JAZZ, lessonById } from "../content/course.js";
import { GRADES } from "../core/grades.js";
import { goalOf, pathLessons, techNow } from "./path.js";
import { techTitle, HANDS } from "./jazz.js";
import { shelf } from "./library.js";
import { pieceMap, adoptAll, knownIn } from "./repo.js";
import { TOPICS, topicById } from "../content/selfcheck.js";
import { nextCheck } from "../core/selfcheck.js";
import { openCheck } from "./selfcheck.js";
import { hasPiano, input } from "../audio/input.js";
import { owe, debts, needOf, canNow, oldest, NEED } from "../core/owe.js";
import { stage, sourceDialog, liveStage } from "./stage.js";
import { learnPace, SIZE } from "../core/pace.js";
import { partOf } from "../core/part.js";
import { openLesson } from "./lesson.js";
import { openPiece } from "./practice.js";
import { openDrill } from "./drills.js";
import { openAssessment } from "./assessment.js";

const pref = (k, d) => S.prefs[k]?.v ?? d;
export { goalOf };
export const measured = () => SKILLS.some((k) => S.skills[k]?.m);
const home = () => { if (location.hash === "#/") dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = "#/"; };

/** Гама з переліку поточного грейду. */
const tech = () => { const t = techNow(); return t && { cfg: { kind: t.kind, key: t.key, hand: t.hand }, title: techTitle(t.kind, t.key), why: `${HANDS[t.hand]}. ${GRADES[t.grade].name} просить темп ${t.bpm}.` }; };
/** Чи відкладене ще потрібне: твір могли вивчити й без нього. */
const alive = ({ b }) => { const L = b.lesson && lessonById[b.lesson], p = b.piece && S.pieces[b.piece]; if (L && b.steps?.length) { const k = knownIn(L).skip; return b.steps.some((i) => !k.has(i)); } if (b.kind === "piece") return !p || pieceStage(p) !== "ready"; return b.kind !== "cold" || !p?.card || isDue(p.card); };
/** Одне відкладене завдання на сьогодні: те, для чого зараз є змога. */
function owedNow() { const d = oldest(S, Date.now(), alive); if (!d || (d.need === "cable" && !local.cable) || (d.need === "mic" && pref("sing", true) === false)) return null; return { ...d.b, min: d.b.min || 4, why: "Раніше це було пропущено, тож надолужимо." }; }
const have = () => ({ piano: hasPiano(), cable: input.source === "midi" }), needs = (b) => needOf(b, lessonById[b.lesson]);
/** Список «Відпрацювати»: що пропущено й чи можна зробити це зараз. */
export const debtList = () => debts(S).filter((d) => (!d.b.lesson || lessonById[d.b.lesson]) && (!d.b.piece || pieceMap()[d.b.piece]) && alive(d)).map((d) => ({ ...d, now: canNow(d, have()), text: NEED[d.need] }));
/** Завдання сьогоднішнього плану, яким потрібен інструмент, а його зараз немає. */
export const noPianoLeft = () => (hasPiano() ? [] : planToday().blocks.filter((b) => !b.done && !b.skip && ["piano", "cable"].includes(needs(b))));
export function skipPiano() { for (const b of noPianoLeft()) skip(b.id); }
function opts() { adoptAll(); const lessons = pathLessons(), left = lessons.filter((l) => l.jazz && !S.lessons[l.id]?.done).length; return { minutes: pref("minutes", 20), lessons: lessons.map((l) => ({ ...l, known: ((k) => (k.all ? "all" : k.skip.size || k.from.size ? "part" : null))(knownIn(l)) })), goal: goalOf(), jazzDone: JAZZ.length - left, tech: tech(), theory: nextTheory(S), touch: !!local.cable, sing: pref("sing", true) !== false, owed: owedNow(), check: nextCheck(S, TOPICS, { goal: goalOf() }), pieces: Object.fromEntries(shelf().map((p) => [p.id, { ...p, locked: p.state !== "open" }])) }; }

/** Твір уже грали сьогодні: перевірка «без розігріву» нічого б не показала, тож вона чекає до завтра. */
const warm = (b) => b.kind === "cold" && dayKey(S.pieces[b.piece]?.last || 0) === dayKey();
/* План складається раз на день і зберігається: завдання не міняються під час заняття, телефон і комп'ютер бачать той самий список. */
const slot = () => "plan.p";
const keep = (v) => { S.prefs[slot()] = { v, u: Date.now() }; save(true); };
export function planToday() {
  const o = opts(), day = dayKey(), did = new Set(daySum(S, day).did), sig = ["теорія", o.minutes, o.goal, pref("start", ""), pref("startJazz", ""), measured()].join("|"); let v = S.prefs[slot()]?.v;
  if (!v || v.day !== day || v.sig !== sig) {
    const test = did.has("test") || (!measured() && doneCount(S) <= 2);
    v = { day, sig, blocks: buildPlan(S, { ...o, test }).blocks.map(({ done, ...b }) => b), skip: v?.day === day ? v.skip : [] }; keep(v);
  }
  const blocks = v.blocks.filter((b) => (!b.piece || o.pieces[b.piece]) && (!b.lesson || lessonById[b.lesson]) && (!b.topic || topicById[b.topic])).map((b) => ({ ...b, done: did.has(b.id), skip: !did.has(b.id) && (v.skip.includes(b.id) || warm(b)) }));
  return { blocks, cur: blocks.findIndex((b) => !b.done && !b.skip), left: blocks.filter((b) => !b.done && !b.skip).reduce((a, b) => a + b.min, 0), started: blocks.some((b) => b.done) };
}
/** Пропущене не зникає: воно чекає у списку «Відпрацювати». Картки й тренажери план і так дає щодня. */
function skip(id) { const v = S.prefs[slot()].v, b = v.blocks.find((x) => x.id === id), n = b && needs(b); if (b && (n || ["lesson", "self"].includes(b.kind))) owe(S, b, n && !canNow({ need: n }, have()) ? n : "time"); keep({ ...v, skip: [...new Set([...v.skip, id])] }); }

const debtNow = () => debtList().find((d) => d.now && d.need !== "time" && !planToday().blocks.some((b) => b.id === d.b.id && b.done));
export const canExtra = () => !!debtNow() || !!extraBlock(S, planToday().blocks, opts());
export function startExtra() { const d = debtNow(); if (d) return launch(d.b); const b = extraBlock(S, planToday().blocks, opts()); if (!b) return home(); const v = S.prefs[slot()].v; keep({ ...v, blocks: [...v.blocks, b] }); launch(b); }
export function startSession() { const p = planToday(); p.cur < 0 ? finish() : launch(p.blocks[p.cur]); }

/* Справжня тривалість завдання. Перерване рахуємо разом із продовженням; якщо сторінку перезавантажили посередині, пропускаємо. */
const spent = new Map(); let run = null; const secNow = () => daySum(S, dayKey()).sec + (liveStage()?.acc || 0);
const begin = (b) => { const old = spent.get(b.id), cut = old === undefined && (partOf(S, b.kind) || S.lessons[b.lesson]?.at); run = { b, t: secNow(), day: dayKey(), n: daySum(S, dayKey()).did.length, ok: !cut && !b.steps && !b.done && !(b.lesson && ((k) => k.skip.size || k.from.size)(knownIn(lessonById[b.lesson]))) }; };
function timed(id, how) {
  const r = run; run = null; if (!r || r.b.id !== id || r.day !== dayKey() || !r.ok || how === "skip") return; const d = daySum(S, dayKey()), sec = (spent.get(id) || 0) + secNow() - r.t;
  if (!d.did.includes(id)) return spent.set(id, sec); spent.delete(id); if (d.did.length !== r.n + 1 || r.b.kind === "piece") return;
  const L = r.b.kind === "lesson" && lessonById[r.b.lesson]; if (L && debts(S).some((x) => x.b.lesson === L.id)) return; learnPace(S, L ? (L.theory ? "theory" : "lesson") : r.b.kind, sec, L ? L.steps.length : r.b.n || (r.b.kind === "sight" ? 2 : SIZE[r.b.kind]?.[0]) || 1); save();
}
/** Відкрити завдання плану; після нього заняття веде далі. Вихід хрестиком до завершення повертає на головну. */
export function launch(b) {
  const need = ["piece", "cold", "sight", "tech", "touch"].includes(b.kind) && !hasPiano(), exit = (how) => after(b.id, how);
  const go = () => { begin(b);
    if (b.kind === "test") return openAssessment(exit, { plan: true }); if (b.kind === "lesson") return openLesson(b.lesson, exit, { only: b.steps });
    if (b.kind === "piece") return openPiece(b.piece, { exit, plan: b.min }); if (b.kind === "cold") return openPiece(b.piece, { cold: true, exit }); if (b.kind === "self") return openCheck(b.topic, exit);
    openDrill(b.kind, b.kind === "tech" ? b.tech : b.kind === "mental" && b.piece ? { piece: b.piece } : { n: b.n ?? (b.kind === "sight" ? 2 : undefined) }, exit);
  };
  if (need && !local.asked) { local.asked = true; saveLocal(); return sourceDialog(go); } go();
}
function after(id, how) { timed(id, how); const p = planToday(), b = p.blocks.find((x) => x.id === id); if (how === "skip" && b) { skip(id); return between(null); } if (!b?.done) return home(); p.cur < 0 ? finish() : between(b); }

function between(prev) {
  const p = planToday(), b = p.blocks[p.cur]; if (!b) return finish();
  const s = stage({ title: "Заняття", exit: home, dots: p.blocks.length, pos: p.cur }); s.kb.hidden = true;
  put(s.dots, p.blocks.map((x, i) => h(`i${x.done ? ".d" : i === p.cur ? ".c" : ""}`)));
  put(s.body, h("div.mid.stack.lg", { style: { "max-width": "600px" } }, prev ? h("p.soft", `Зроблено: ${prev.title}.`) : null, h("h2.big-q", b.title), h("p", b.why), needs(b) && !canNow({ need: needs(b) }, have()) ? h("p.soft", `${{ piano: "Немає піаніно поруч?", cable: "Немає кабелю поруч?" }[needs(b)]} Пропусти: завдання чекатиме на головній у списку «Відпрацювати».`) : null, h("p.soft", `${b.min} хв. Усього лишилося ${p.left} ${plural(p.left, "хвилина", "хвилини", "хвилин")}.`)));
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
