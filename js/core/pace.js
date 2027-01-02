// Темп навчання: скільки справді триває кожне завдання і чи час братися за новий урок.
import { dayNum, dayKey, DAY } from "./srs.js";
import { daySum, dayCounts } from "./state.js";

// Секунд на одну одиницю: картку, ритм, запитання, аркуш, крок уроку. Початкові числа з перших справжніх занять, далі сайт міряє сам.
const SEC = { notes: 2.5, rhythm: 28, ear: 5, chords: 10, sight: 40, symbols: 12, jear: 8, lesson: 32, theory: 16, trade: 110, touch: 165, sing: 150, mental: 115, self: 95, tech: 180, jam: 240, comp: 210, cold: 70, test: 500 };
/** Вправи, довжину яких можна підібрати: [звичайна кількість, найбільша]. */
export const SIZE = { notes: [20, 40], rhythm: [4, 8], ear: [8, 20], chords: [8, 16], sight: [2, 4], symbols: [8, 16], jear: [8, 16] };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const secOf = (S, kind) => S.prefs[`pace.${kind}`]?.v?.s ?? SEC[kind] ?? 180;
export const minOf = (S, kind, units = 1) => Math.max(1, Math.round((secOf(S, kind) * units) / 60));
/** Скільки запитань чи аркушів узяти, щоб вправа тривала приблизно goal хвилин. */
export const sizeFor = (S, kind, goal) => { const z = SIZE[kind]; return z ? clamp(Math.round((goal * 60) / secOf(S, kind)), ...z) : 0; };
/** Після завдання: справжня тривалість. Один незвичний день оцінку не перевертає. */
export function learnPace(S, kind, sec, units = 1, now = Date.now()) {
  const base = SEC[kind]; if (!base || !(sec >= 5) || !(units > 0)) return; const k = `pace.${kind}`, old = S.prefs[k]?.v, cur = old?.s ?? base, x = clamp(sec / units, cur / 2, cur * 2);
  S.prefs[k] = { v: { s: Math.round(clamp(cur * 0.65 + x * 0.35, base / 3, base * 4) * 10) / 10, n: (old?.n || 0) + 1 }, u: Math.max(now, (S.prefs[k]?.u || 0) + 1) };
}

/**
 * Скільки нового сьогодні. todo: непройдені уроки шляху, all: усі, tails: скільки коротких творів розпочато й не довчено.
 * {n: 0, 1 чи 2 нові уроки, why: "tails" | "level" | null}. Двох днів поспіль без нового не буває.
 */
export function newLessons(S, { todo, all, tails = 0, long = false, now = Date.now() }) {
  const next = todo[0]; if (!next) return { n: 0, why: null }; const t = dayNum(now), day = (l) => { const d = S.lessons[l.id]?.done; return d ? dayNum(d) : null; };
  const fresh = all.some((l) => day(l) === t - 1 && (S.lessons[l.id].n || 1) === 1), today = all.some((l) => day(l) === t);
  const sk = ["play", "rhythm"].map((k) => S.skills[k]?.v).filter((x) => x !== undefined), behind = sk.length === 2 && (next.level || 1) - Math.min(...sk) >= 1.5;
  const last = all.filter((l) => S.lessons[l.id]?.done).sort((a, b) => S.lessons[b.id].done - S.lessons[a.id].done)[0], weak = last && (S.lessons[last.id].acc ?? 1) < 0.8;
  if (fresh && !today && (tails >= 3 || behind)) return { n: 0, why: tails >= 3 ? "tails" : "level" };
  return { n: long && !behind && !weak && tails <= 1 && todo[1] ? 2 : 1, why: null };
}

/** Години підготовки за ABRSM (Total Qualification Time) від Initial Grade до 5 грейду. */
const HOURS = [40, 60, 90, 120, 150, 180];
/** Скільки людина займається і коли приблизно дійде до кінця грейду g. perDay: хвилин на календарний день. */
export function paceReport(S, g, plan, now = Date.now()) {
  const keys = Object.keys(S.days).filter((d) => dayCounts(daySum(S, d))).sort(), total = Object.keys(S.days).reduce((a, d) => a + daySum(S, d).sec, 0) / 3600; if (!keys.length) return null;
  const skip = dayCounts(daySum(S, dayKey(now))) || keys[0] === dayKey(now) ? 0 : 1, span = Math.max(1, Math.min(14, dayNum(now) - dayNum(new Date(`${keys[0]}T12:00:00`).getTime()) + 1 - skip)); let sec = 0, active = 0; /* сьогодні, поки ще не грали, середнього не псує */ for (let i = skip; i < span + skip; i++) { const d = daySum(S, dayKey(now - i * DAY)); sec += d.sec; if (dayCounts(d)) active++; }
  const perDay = sec / 60 / span, sure = span >= 7, use = sure ? perDay : plan, need = HOURS.slice(0, g + 1).reduce((a, b) => a + b, 0), left = Math.max(0, need - total);
  return { total, span, active, perDay, sure, need, months: use > 0 ? Math.max(1, Math.round((left * 60) / use / 30.4)) : null, share: perDay / plan };
}
