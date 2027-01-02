// Спершу навчити, тоді питати. Вправа дає лише ті рівні, для яких пройдено теорію або урок.
import { THEORY } from "../content/theory.js";
import { PATH, lessonById } from "../content/course.js";
import { dayNum } from "./srs.js";

const IDX = new Map(PATH.flatMap((u) => u.lessons).map((l, i) => [l.id, i])), T = Object.fromEntries(THEORY.map((t) => [t.id, t]));
const measured = (S, k, v) => !!S.skills[k]?.m && S.skills[k].v >= v + 0.5;
/** З якого уроку людина почала після діагностики: усе раніше вважаємо знайомим. */
const startAt = (S, jazz) => { const u = PATH.find((x) => x.id === S.prefs[jazz ? "startJazz" : "start"]?.v); return u?.lessons.length ? IDX.get(u.lessons[0].id) : 0; };
export const known = (S, id) => !!S.lessons[id]?.done || (T[id] ? measured(S, "harmony", T[id].lv) : IDX.get(id) < startAt(S, !!lessonById[id]?.jazz));

// Що треба знати для кожного рівня вправи. «a|b»: досить одного з двох.
const Mj = "t.chord|u6.1", Mn = "t.mood|u6.2", K = "t.key|u7.3", D7 = "t.dom|j2.1", SY = "j4.3|u14.1", INT = ["t.second", "t.fifth"], R3 = ["u3.1", "u3.2"], S4 = ["u2.1", ...R3, K, "u3.3", "u4.1"];
const NEED = {
  chords: [[], INT, [Mj], [Mn], [K], [Mj, Mn, "t.inv|u8.1"], [Mj, D7], [Mj, Mn, "t.degree", D7]],
  ear: [[], [], [Mn], INT, [], [...INT, "t.size", "t.sixth"], [], [Mj, Mn, "t.odd", D7]],
  rhythm: [[], ["u1.3", "u3.2"], R3, [...R3, "u3.3"], [...R3, "u3.3", SY], [...R3, "u3.3", SY, "t.short"], [...R3, SY, "t.short"], [...R3, SY, "t.short"]],
  notes: [[], ["u2.1"], ["u2.1"], ["u2.1"], ["u2.1", "t.sharp|u7.1"], ["u2.1", "t.sharp|u7.1"], ["u2.1", "t.sharp|u7.1"], ["u2.1", "t.sharp|u7.1"]],
  sight: [[], ["u2.1", "u3.2"], ["u2.1", ...R3, K], S4, [...S4, SY], [...S4, SY, "t.short"], [...S4, SY, "t.short"], [...S4, SY, "t.short"]],
  jear: [["j1.1"], [Mn, D7], ["j5.1"], ["j5.2"], ["j6.1"], ["j5.2", "j6.1"], ["j9.2"], ["j5.2", "j6.1"]],
  symbols: [[Mj], [Mn], [D7], ["j5.1"], ["j5.1"], ["j6.1"], ["j7.1"], ["j9.2"]],
};
const SKILL = { chords: "harmony", ear: "ear", rhythm: "rhythm", notes: "reading", sight: "play", jear: "jazz", symbols: "jazz" };
/** {level, need}: найвищий дозволений рівень, не вищий за want, і тема чи урок, що відкриє бажаний. */
export function allowed(S, kind, want) {
  const g = NEED[kind], miss = (L) => measured(S, SKILL[kind], L) ? [] : g[L - 1].filter((x) => !x.split("|").some((id) => known(S, id))); let L = want; while (L > 1 && miss(L).length) L--;
  // серед відсутнього перше за порядком шляху
  const need = miss(want).map((x) => x.split("|")[0]).sort((a, b) => at(a) - at(b))[0]; return { level: L, need: need || null };
}
const at = (id) => (T[id] ? T[id].from : IDX.get(id));
/** Місце уроку чи теми на шляху. */
export const pathAt = (id) => at(id) ?? 1e3;
/** Тема на сьогодні: спершу та, що минулого разу не вдалася, далі наступна нова. */
export function nextTheory(S, now = Date.now()) {
  const weak = THEORY.find((t) => { const x = S.lessons[t.id]; return x?.done && (x.acc ?? 1) < 0.7 && dayNum(now) - dayNum(x.done) >= 2; }); if (weak) return { ...weak, again: true };
  const n = Math.max(startAt(S), [...IDX.keys()].filter((id) => S.lessons[id]?.done).length); return THEORY.find((t) => !known(S, t.id) && t.from <= n) || null;
}
