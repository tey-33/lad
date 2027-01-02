// Заняття на сьогодні. Правила з дослідження: короткі блоки, чергування завдань,
// перевірка «на холодну» до розігріву, найбільше часу на найслабше місце.

import { isDue, dayKey, dayNum } from "./srs.js";
import { daySum, dayCounts, doneCount, SKILL_UA } from "./state.js";
import { minOf, sizeFor, newLessons, SIZE } from "./pace.js";

const DRILL = {
  reading: { kind: "notes", title: "Ноти на швидкість", why: "Читання зараз твоє найслабше місце.", min: 3 },
  rhythm: { kind: "rhythm", title: "Ритм", why: "Ритм зараз твоє найслабше місце.", min: 4 },
  ear: { kind: "ear", title: "Слух", why: "Чути ноту до того, як натиснеш: це допомагає і читати, і грати.", min: 4 },
  harmony: { kind: "chords", title: "Акорди", why: "Акорди з'являються майже в кожній пісні.", min: 4 },
  memory: { kind: "mental", title: "Гра подумки", why: "Уявна гра тренує пам'ять без інструмента.", min: 5 },
};

const PASS = 0.7, DAYMS = 864e5;
/** Скільки днів минуло від останнього заняття; null, якщо занять ще не було. */
export function gapDays(state, now = Date.now()) { const t = dayKey(now), k = Object.keys(state.days).filter((d) => d < t && dayCounts(daySum(state, d))).sort().at(-1); return k ? dayNum(now) - dayNum(new Date(`${k}T12:00:00`).getTime()) : null; }
/** Твір справді почали грати. Відкрити й закрити ще не означає вчити. */
export const begun = (p) => !!p?.on && !!(p.last || p.card || p.R || p.L || p.both || Object.keys(p.parts || {}).length);
/** Урок, який дався важко: повертається через 2, 6, 18 днів. */
const weakLesson = (state, all, now) => all.filter((l) => { const x = state.lessons[l.id]; return x?.done && l.known !== "all" && (x.acc ?? 1) < PASS && dayNum(now) - dayNum(x.done) >= 2 * 3 ** Math.min(3, (x.n || 1) - 1); }).sort((a, b) => state.lessons[a.id].acc - state.lessons[b.id].acc)[0];
/** Новий твір під рівень: його задає план, коли нема над чим працювати. */
export function pickPiece(state, pieces, goal, now = Date.now()) {
  const ls = doneCount(state), pl = state.skills.play, rd = state.skills.reading; if (ls < 3 && !pl?.m && !rd?.m) return null;
  // Гру ще не міряли: добре читання саме по собі не означає, що руки готові, тож беремо середнє з усього
  const known = ["reading", "rhythm", "harmony", "memory"].map((k) => state.skills[k]?.v).filter((x) => x !== undefined), mean = known.reduce((a, b) => a + b, 0) / known.length;
  const v = [rd?.v, pl?.v ?? (known.length ? mean : undefined)].filter((x) => x !== undefined), want = Math.max(1, Math.min(8, Math.round(v.length ? Math.min(...v) : 1))), started = Object.values(state.pieces).filter(begun).length, jazz = goal === "jazz" && started % 2 === 1;
  const c = Object.entries(pieces).filter(([id, p]) => !begun(state.pieces[id]) && !p.locked && Math.abs(p.level - want) <= 2).map(([id, p]) => ({ id, s: Math.abs(p.level - want) * 2 + (p.level > want ? 1 : 0) + ((p.tag === "jazz") === jazz ? 0 : 1) - (p.fav ? 6 : 0) })), min = Math.min(...c.map((x) => x.s)), top = c.filter((x) => x.s === min);
  return top.length ? top[dayNum(now) % top.length].id : null;
}
const JZ = [["trade", 1, "Перекличка", "Почути фразу й відповісти нею.", 4], ["jear", 3, "Джазовий слух", "Свінг, септакорди й ходи на слух.", 4], ["jam", 3, "Джем", "Соло під бас і ударні, потім послухати себе.", 6], ["symbols", 5, "Знаки акордів", "Побачити літери й одразу взяти акорд.", 4], ["comp", 5, "Акомпа­немент", "Акорди під живий бас.", 5]];
const jazzDrill = (n, now, shift = 0) => { const c = JZ.filter((x) => n >= x[1]), [kind, , title, why, min] = c[(dayNum(now) + shift) % c.length]; return { id: kind, kind, title, why, min }; };

/**
 * opts: {minutes, lessons: один шлях [{id,unit,title,jazz,known: all, part чи null, скільки твору з уроку вже вивчено}], goal: jazz|classic, jazzDone: скільки джазових уроків уже позаду,
 *        tech: {cfg,title,why} гама на сьогодні або null, touch: чи грають через кабель (тоді раз на три дні замість гам дотик), check: {id,title,short} тема самоперевірки або null, pieces:{id:{title,level,tag}}, test: чи починати з діагностики, now}
 */
export function buildPlan(state, { minutes = 20, lessons = [], goal = "classic", jazzDone, tech = null, theory = null, touch = false, sing = false, owed = null, check = null, pieces = {}, test = false, push: more = false, now = Date.now() } = {}) {
  const out = [], today = dayKey(now); let left = minutes;
  const did = new Set(daySum(state, today).did);
  const push = (b, must) => { if (out.some((x) => x.id === b.id)) return; if (!must && left < b.min * 0.7) return; out.push({ ...b, done: did.has(b.id) }); left -= b.min; };
  const val = (k) => state.skills[k]?.v ?? 1.5;
  // Хвилини беремо зі справжніх занять, а довжину вправи підбираємо так, щоб час не пропадав
  const goalMin = minutes <= 10 ? 2 : minutes <= 20 ? 3 : 3.5, sized = (b, extra = 0) => { const n = sizeFor(state, b.kind, goalMin + extra); return { ...b, ...(n ? { n } : {}), min: minOf(state, b.kind, n || 1) }; };
  // Найслабше має пріоритет, але те, що вже було останніми днями, поступається місцем
  const late = Object.fromEntries(Object.keys(DRILL).map((k) => [k, [1, 2, 3].filter((i) => daySum(state, dayKey(now - i * DAYMS)).did.includes(DRILL[k].kind)).length])), rank = (k) => val(k) + late[k] * 0.5;
  const measured = Object.keys(DRILL).sort((a, b) => did.has(DRILL[b].kind) - did.has(DRILL[a].kind) || rank(a) - rank(b) || (a < b ? -1 : 1)), low = Math.min(...Object.keys(DRILL).map(val)), gap = gapDays(state, now);
  if (test) push({ id: "test", kind: "test", title: "Діагностика", why: "Дізнаємось твій рівень, і далі завдання будуть саме під тебе.", min: minOf(state, "test") }, true);
  const active = Object.entries(state.pieces).filter(([id, p]) => pieces[id] && begun(p)).sort((a, b) => (b[1].u || 0) - (a[1].u || 0));

  // 1. На холодну: вчорашнє без розігріву показує, що справді закріпилось
  const cold = active.find(([id, p]) => did.has(`cold:${id}`) || p.card && isDue(p.card, now) && dayNum(p.last || 0) < dayNum(now));
  if (cold) push({ id: `cold:${cold[0]}`, kind: "cold", piece: cold[0], title: pieces[cold[0]].title, why: "Одна спроба без розігріву. Вона чесно показує, що закріпилося за ніч.", min: minOf(state, "cold") }, true);

  // 2. Картки, які пора повторити
  const due = Object.keys(state.cards).filter((id) => isDue(state.cards[id], now)).length;
  if (due >= 4 || did.has("notes")) push({ id: "notes", kind: "notes", title: "Ноти на швидкість", why: due ? `Час повторити: ${due}.` : "На сьогодні все повторено.", n: SIZE.notes[0], min: minOf(state, "notes", SIZE.notes[0]) }, true);

  // 3. Наступний урок шляху. Основи й джаз у ньому вже чергуються, тож вибирати між ними не треба.
  const work = active.find(([id]) => did.has(`piece:${id}`) || did.has(`mental:${id}`)) || active.find(([, p]) => pieceStage(p) !== "ready");
  const todo = lessons.filter((l) => !state.lessons[l.id]?.done || did.has(`lesson:${l.id}`)), next = todo[0], short = minutes <= 10, odd = dayNum(now) % 2 === 1;
  // Після перерви або важкого уроку спершу повторюємо, нове чекає
  const lastDone = lessons.filter((l) => state.lessons[l.id]?.done && dayNum(state.lessons[l.id].done) < dayNum(now)).sort((a, b) => state.lessons[b.id].done - state.lessons[a.id].done)[0];
  const back = gap >= 4 && !test ? lastDone : null, rev = back || (!short && dayNum(now) % 2 === 0 ? weakLesson(state, lessons, now) : null);
  const lesson = (l, why) => ({ id: `lesson:${l.id}`, kind: "lesson", lesson: l.id, jazz: !!l.jazz, title: l.title, why: l.known === "all" ? `${why} Твір із нього ти вже граєш, тож буде коротше.` : l.known ? `${why} Вивчене пропустимо й продовжимо далі.` : why, min: l.known === "all" ? 3 : Math.max(2, minOf(state, "lesson", l.steps?.length || 5)) });
  if (rev) push({ ...lesson(rev, back ? "Повторення після перерви." : "Минулого разу було важко, тож повторимо."), review: back ? "gap" : "weak" }, true);
  const hold = rev && minutes <= 20, long = minutes >= 35;
  // Розпочаті короткі твори, які ще не довчено. Коли їх назбиралося або гра відстає від уроків, день іде на закріплення
  const open = active.filter(([, p]) => pieceStage(p) !== "ready"), tails = open.filter(([, p]) => !(p.of > 1)), nl = more ? { n: 1, why: null } : newLessons(state, { todo, all: lessons, tails: tails.length, long, now }), rest = !test && !rev && open.length > 0 && !nl.n ? nl.why : null;
  // Коротке заняття: якщо уроки йдуть довго й твір не вміщається, кожен третій день він стає замість уроку
  const song = short && !rev && !test && work && (rest || (dayNum(now) % 3 === 0 && !!next && lesson(next, "").min > 5)) && !(next && did.has(`lesson:${next.id}`)) ? { id: `piece:${work[0]}`, kind: "piece", piece: work[0], title: pieces[work[0]].title, why: "Сьогодні замість нового уроку твір.", min: 5, rest } : null;
  if (song) push(song, true); else if (next && !hold && !rest) push(lesson(next, next.jazz ? "Наступний урок шляху, джазовий." : "Наступний урок шляху."), true);

  // Теорія: одна коротка тема на день, щоб вправи далі питали вже про знайоме. У короткому занятті через день.
  const th = theory && !test && (!song || rest) && (!short || odd || !next); if (th) push({ id: `lesson:${theory.id}`, kind: "lesson", lesson: theory.id, theory: true, title: theory.title, why: theory.again ? "Теорія. Минулого разу було важко, тож повторимо." : `Теорія. ${theory.about}`, min: minOf(state, "theory", theory.steps?.length || 6) }, true);

  // Відкладене: одне давнє на день, щойно є час
  if (owed && !test && !short && !did.has("test")) push({ ...owed, owed: true });

  // Між уроками обидва боки лишаються в пальцях: коли урок з основ, поруч джазова вправа; гами через день, у довгому занятті щодня
  const nj = jazzDone ?? lessons.filter((l) => l.jazz && state.lessons[l.id]?.done).length, jb = goal === "jazz" && nj > 0 && !(next?.jazz && !hold && !rest) ? { ...sized(jazzDrill(nj, now)), jazz: true } : null, tb = touch && dayNum(now) % 3 === 0 ? { id: "touch", kind: "touch", title: "Дотик", why: "Гучність і зв'язність: через кабель їх можна виміряти.", min: minOf(state, "touch") } : tech ? { id: "tech", kind: "tech", tech: tech.cfg, title: tech.title, why: tech.why, min: minOf(state, "tech") } : null;
  // Самоперевірка раз на кілька днів: те, чого застосунок не бачить. У середньому занятті вона стає замість вправи
  const self = check && !test && gap !== null && gap < 4 && !short && !(th && !long);
  if (self) push({ id: `self:${check.id}`, kind: "self", topic: check.id, title: check.title, why: `Перевір себе. ${check.short}`, min: minOf(state, "self") }, true);
  if (!short && (!self || long)) { if (jb && (long || odd || !tb)) push(jb, true); if (tb && (long || !odd || !jb)) push(tb, true); } else if (short && !next && (jb || tb)) push(jb && (odd || !tb) ? jb : tb, true);

  // 4. Робота над твором
  // Твір дістає найбільше часу. У довгому занятті творів два: другий після перерви на іншу вправу, так обидва запам'ятовуються краще
  const fresh = work ? null : pickPiece(state, pieces, goal, now), other = (rest ? [...open].sort((a, b) => (b[1].both || 0) - (a[1].both || 0)) : open).filter(([id]) => id !== work?.[0]), pm = short ? 5 : minutes <= 20 ? 7 : other.length ? 9 : 12;
  if (fresh) push({ id: `piece:${fresh}`, kind: "piece", piece: fresh, fresh: true, title: pieces[fresh].title, why: "Новий твір під твій рівень.", min: pm });
  const play = ([id, p], min, r) => ({ id: `piece:${id}`, kind: "piece", piece: id, title: pieces[id].title, ...(r ? { rest: r } : {}), min, why: p.weak ? "Продовжимо з найслабшого місця." : p.of > 1 && p.got < p.of ? `Вивчено частин: ${p.got} з ${p.of}. Беремо наступний крок.` : p.both >= 0.85 ? "Ноти вже знайомі, лишився метроном." : "Працюємо уривками, потім разом." });
  if (work) push(play(work, pm, rest));

  // 5. Найслабша навичка, далі друга за слабкістю
  const voice = { id: "sing", kind: "sing", title: "Спів на слух", why: "Почути й заспівати: так слух росте найшвидше.", min: minOf(state, "sing") };
  const drills = measured.map((k) => k === "ear" && sing && (did.has("sing") || (dayNum(now) % 2 === 0 && !did.has("ear"))) ? voice : ({ id: DRILL[k].kind, ...DRILL[k], why: state.skills[k] ? val(k) <= low + 0.01 || !/найслабше/.test(DRILL[k].why) ? DRILL[k].why : `${SKILL_UA[k]}: підтягуємо по черзі.` : `${SKILL_UA[k]}: ще не вимірювали.` }));
  if (nl.n > 1 && !rev && !test) push(lesson(todo[1], "Ще один крок, бо часу сьогодні більше."));
  const dose = (d, i) => (d.kind === "sing" ? d : sized(d, i ? 0 : 1)); push(dose(drills[0], 0));
  if (long || rest) for (const x of other.slice(0, rest && long ? 2 : 1)) push(play(x, 6));
  // 6. Новий аркуш щодня: читання з листа росте лише від нових нот
  push(sized({ id: "sight", kind: "sight", title: "Читання з листа", why: "Нові ноти з першого погляду. Граємо без зупинок." }));
  for (const d of drills.slice(1).map((x) => dose(x, 1))) { if (left < d.min * 0.7) break; push(d); }
  // Решта часу дістається творам
  out.filter((b) => b.kind === "piece").forEach((b, i) => { const x = Math.min(Math.max(0, left), i ? 5 : 10); b.min += x; left -= x; });
  return { blocks: out, minutes: out.reduce((a, b) => a + b.min, 0), done: out.length > 0 && out.every((b) => b.done) };
}

/** Ще одне завдання, коли план зроблено, а хочеться продовжити. */
export function extraBlock(state, have, opts) { const ids = new Set(have.map((b) => b.id)), did = new Set(daySum(state, dayKey(opts.now)).did), b = buildPlan(state, { ...opts, minutes: 90, push: true }).blocks.find((x) => !ids.has(x.id) && !did.has(x.id)); if (!b) return null; const { done, ...x } = b; return { ...x, extra: true }; }

/** Одне-два речення вчителя на початку заняття. Лише те, що справді є в плані. */
export function teacherNote(state, blocks, now = Date.now()) {
  const by = (f) => blocks.find((b) => !b.done && !b.skip && f(b)), q = (b) => `«${b.title}»`, gap = gapDays(state, now), rev = by((b) => b.review), pc = by((b) => b.kind === "piece"), w = pc && state.pieces[pc.piece]?.weak, fresh = by((b) => b.kind === "lesson" && !b.review && !b.theory), th = by((b) => b.theory), out = [];
  if (by((b) => b.kind === "test")) return "Почнемо з діагностики. Далі завдання добиратимуться під твій рівень, вибирати самому не треба.";
  if (rev?.review === "gap") out.push(`Після перерви спершу пригадаємо знайоме: урок ${q(rev)}.`); else if (rev) out.push(`Урок ${q(rev)} минулого разу дався важко, тож сьогодні повторимо його.`);
  const rest = by((b) => b.rest)?.rest; if (rest) out.push(rest === "tails" ? "Сьогодні без нового уроку: спершу довчимо розпочаті твори." : "Сьогодні без нового уроку: закріпимо те, що вже пройдено.");
  if (w) out.push(`У творі ${q(pc)} минулого разу не вийшло в ${w.from === w.to ? `такті ${w.a ?? w.from + 1}` : `тактах ${w.a ?? w.from + 1}–${w.b ?? w.to + 1}`}. З цього місця й почнемо.`); else if (pc?.fresh) out.push(`Сьогодні новий твір: ${q(pc)}.`);
  if (out.length < 2 && fresh) out.push(`Нове на сьогодні: урок ${q(fresh)}${th ? ` і тема з теорії ${q(th)}` : ""}.`); else if (out.length < 2 && th) out.push(`Сьогодні з теорії: ${q(th)}.`);
  if (!out.length) out.push(gap === null ? "Перше заняття: коротке й різне." : "Сьогодні закріплюємо знайоме."); return out.slice(0, 2).join(" ");
}

/** Чергові кроки для твору: руки окремо → разом повільно → темп → без підказок. */
export function pieceStage(p = {}) {
  if (p.of > 1 && p.got < p.of && !((p.both || 0) >= 0.88 && (p.tempo || 0) >= 0.95)) return p.parts && Object.keys(p.parts).length ? "parts" : "new";
  if (p.of > 1 && (p.both || 0) < 0.6) return "tempo";
  if (!p.R && !p.L && !p.both) return "new";
  if ((p.both || 0) < 0.6) return "hands";
  if ((p.tempo || 0) < 0.95 || (p.both || 0) < 0.88) return "tempo";
  return p.solo ? "ready" : "solo";
}
