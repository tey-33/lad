// Недороблене завдання: скільки вже зроблено, щоб після обриву продовжити, а не починати знову. Діє до кінця дня.
import { dayKey } from "./srs.js";

const at = (k) => `part.${k}`;
/** Збережена частина або null, якщо її немає чи вона вчорашня. */
export const partOf = (state, k, now = Date.now()) => { const v = state.prefs[at(k)]?.v; return v && v.day === dayKey(now) ? v : null; };
export const keepPart = (state, k, data, now = Date.now()) => { state.prefs[at(k)] = { v: { ...data, day: dayKey(now) }, u: Math.max(now, (state.prefs[at(k)]?.u || 0) + 1) }; };
export const dropPart = (state, k, now = Date.now()) => { if (state.prefs[at(k)]?.v) state.prefs[at(k)] = { v: null, u: Math.max(now, state.prefs[at(k)].u + 1) }; };
/** З якого кроку відкрити урок і що вже оцінено. Повторення пройденого уроку продовжується лише того самого дня. */
export function lessonAt(rec, steps, now = Date.now()) {
  const i = rec?.at || 0; if (!i || i >= steps || (rec.done && rec.day !== dayKey(now))) return { i: 0, res: [] };
  return { i, res: (rec.res || []).slice(0, i) };
}
