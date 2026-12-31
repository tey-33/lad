// Заняття на сьогодні. Правила з дослідження: короткі блоки, чергування завдань,
// перевірка «на холодну» до розігріву, найбільше часу на найслабше місце.

import { isDue, dayKey, dayNum } from "./srs.js";
import { daySum, SKILL_UA } from "./state.js";

const DRILL = {
  reading: { kind: "notes", title: "Ноти на швидкість", why: "Читання зараз твоє найслабше місце.", min: 3 },
  rhythm: { kind: "rhythm", title: "Ритм", why: "Ритм зараз твоє найслабше місце.", min: 4 },
  ear: { kind: "ear", title: "Слух", why: "Чути ноту до того, як натиснеш: це допомагає і читати, і грати.", min: 4 },
  harmony: { kind: "chords", title: "Акорди", why: "Акорди з'являються майже в кожній пісні.", min: 4 },
  memory: { kind: "mental", title: "Гра подумки", why: "Уявна гра тренує пам'ять без інструмента.", min: 5 },
};

/**
 * opts: {minutes, away (без інструмента), lessons:[{id,unit,title}], jazz: такі самі уроки джазу, goal: jazz|classic, pieces:{id:{title,level}}, now}
 */
export function buildPlan(state, { minutes = 20, away = false, lessons = [], jazz = [], goal = "classic", pieces = {}, now = Date.now() } = {}) {
  const out = [], today = dayKey(now); let left = minutes;
  const did = new Set(daySum(state, today).did);
  const push = (b, must) => { if (out.some((x) => x.id === b.id)) return; if (!must && left < b.min * 0.7) return; out.push({ ...b, done: did.has(b.id) }); left -= b.min; };
  const val = (k) => state.skills[k]?.v ?? 1.5;
  const measured = Object.keys(DRILL).sort((a, b) => did.has(DRILL[b].kind) - did.has(DRILL[a].kind) || val(a) - val(b) || (a < b ? -1 : 1));
  const active = Object.entries(state.pieces).filter(([id, p]) => pieces[id] && p.on).sort((a, b) => (b[1].u || 0) - (a[1].u || 0));

  // 1. На холодну: вчорашнє без розігріву показує, що справді закріпилось
  const cold = active.find(([id, p]) => did.has(`cold:${id}`) || p.card && isDue(p.card, now) && dayNum(p.last || 0) < dayNum(now));
  if (cold && !away) push({ id: `cold:${cold[0]}`, kind: "cold", piece: cold[0], title: pieces[cold[0]].title, why: "Одна спроба без розігріву. Вона чесно показує, що закріпилося за ніч.", min: 2 }, true);

  // 2. Картки, які пора повторити
  const due = Object.keys(state.cards).filter((id) => isDue(state.cards[id], now)).length;
  if (due >= 4 || did.has("notes")) push({ id: "notes", kind: "notes", title: "Ноти на швидкість", why: due ? `Час повторити: ${due}.` : "На сьогодні все повторено.", min: 3 }, true);

  // 3. Урок курсу: у ньому головна новизна дня
  const next = lessons.find((l) => !state.lessons[l.id]?.done || did.has(`lesson:${l.id}`));
  // Джаз: один блок на день. У короткому плані уроки основ і джазу чергуються через день.
  const jz = goal === "jazz" ? jazz.find((l) => !state.lessons[l.id]?.done || did.has(`lesson:${l.id}`)) : null, short = minutes <= 10, odd = dayNum(now) % 2 === 1;
  const jb = jz ? { id: `lesson:${jz.id}`, kind: "lesson", lesson: jz.id, jazz: true, title: jz.title, why: "Крок до джазу.", min: 6 } : goal === "jazz" ? { id: "jam", kind: "jam", title: "Джем", why: "Соло під бас і ударні, потім послухати себе.", min: 6 } : null;
  if (next && !(short && jb && odd)) push({ id: `lesson:${next.id}`, kind: "lesson", lesson: next.id, title: next.title, why: `Наступний урок курсу.`, min: 6 }, true);
  if (jb && (!short || odd || !next)) push(jb, true);

  // 4. Робота над твором
  const work = active.find(([id]) => did.has(`piece:${id}`) || did.has(`mental:${id}`)) || active[0];
  if (work && !away) push({ id: `piece:${work[0]}`, kind: "piece", piece: work[0], title: pieces[work[0]].title, why: work[1].weak ? "Продовжимо з найслабшого місця." : "Працюємо уривками, потім разом.", min: 7 });
  if (work && away) push({ id: `mental:${work[0]}`, kind: "mental", piece: work[0], title: `${pieces[work[0]].title} подумки`, why: "Дивишся в ноти, чуєш музику в голові, пальці рухаються на столі.", min: 5 });

  // 5. Найслабша навичка, далі друга за слабкістю
  const drills = measured.map((k) => ({ id: DRILL[k].kind, ...DRILL[k], why: state.skills[k] ? DRILL[k].why : `${SKILL_UA[k]}: ще не вимірювали.` }));
  if (minutes >= 35 && goal === "jazz" && jz) push({ id: "trade", kind: "trade", title: "Перекличка", why: "Почути фразу й відповісти нею.", min: 4 });
  push(drills[0]);
  // 6. Новий аркуш щодня: читання з листа росте лише від нових нот
  if (!away) push({ id: "sight", kind: "sight", title: "Читання з листа", why: "Аркуш, якого ти ще не бачив. Граємо без зупинок.", min: 4 });
  if (minutes >= 35 && !away && goal !== "jazz") push({ id: "tech", kind: "tech", title: "Гами й вправи", why: "Рівні пальці: двічі чисто, тоді швидше.", min: 4 });
  for (const d of drills.slice(1)) { if (left < d.min * 0.7) break; push(d); }
  return { blocks: out, minutes: out.reduce((a, b) => a + b.min, 0), done: out.length > 0 && out.every((b) => b.done) };
}

/** Чергові кроки для твору: руки окремо → разом повільно → темп → без підказок. */
export function pieceStage(p = {}) {
  if (!p.R && !p.L && !p.both) return "new";
  if ((p.both || 0) < 0.6) return "hands";
  if ((p.tempo || 0) < 0.95 || (p.both || 0) < 0.88) return "tempo";
  return p.solo ? "ready" : "solo";
}
