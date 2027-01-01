// Коли нагадати про самоперевірку. Результат лежить у prefs["self.<тема>"]: {at, bad: [номери питань з відповіддю «ні»], dim: [не вдалося оцінити]}.
import { dayNum } from "./srs.js";

export const resultOf = (state, id) => state.prefs[`self.${id}`]?.v || null;
/** Чи тема вже на часі. */
export const ready = (state, t, goal = "jazz") => (!t.jazz || goal === "jazz") && (t.after ? !!state.lessons[t.after]?.done : Object.values(state.lessons).filter((l) => l.done).length >= t.from);
/** Через скільки днів перевірити знову: є що поправити, то за тиждень, інакше за місяць. */
export const again = (r) => (r.bad.length || r.dim?.length ? 7 : 28);
/** Тема на сьогодні або null. Не частіше, ніж раз на три дні: спершу невдалі, яким настав час, далі нові, далі решта. */
export function nextCheck(state, topics, { goal = "jazz", away = false, now = Date.now() } = {}) {
  const day = dayNum(now), last = Math.max(0, ...topics.map((t) => resultOf(state, t.id)?.at || 0)); if (last && day - dayNum(last) < 3) return null;
  const c = topics.filter((t) => ready(state, t, goal) && (!away || t.away)).map((t) => ({ t, r: resultOf(state, t.id) })).filter(({ r }) => !r || day - dayNum(r.at) >= again(r));
  const rank = ({ r }) => (!r ? 1 : again(r) === 7 ? 0 : 2); return c.sort((a, b) => rank(a) - rank(b))[0]?.t || null;
}
