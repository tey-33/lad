// Відкладене: усе пропущене лишається тут, доки його не зроблено. Запис має час зміни, тож список спільний для всіх пристроїв.
const K = "owe.", DAY = 864e5;
/** Чого бракувало: piano інструмента, cable кабелю, mic мікрофона, time просто пропущено. */
export const NEED = { piano: "Потрібне піаніно", cable: "Потрібен кабель", mic: "Потрібен мікрофон", time: "Пропущено" };
export const oweKey = (b) => (b.kind === "tech" && b.tech ? `tech:${b.tech.kind}.${b.tech.key}.${b.tech.hand}` : b.id);
const set = (S, k, v, now) => { S.prefs[K + k] = { v, u: Math.max(now, (S.prefs[K + k]?.u || 0) + 1) }; };
/** b: завдання плану. Повторний пропуск не міняє дати першого. */
export function owe(S, b, need = "time", now = Date.now()) { const k = oweKey(b), old = S.prefs[K + k]?.v, { done, skip, why, extra, owed, ...x } = b; set(S, k, { b: x, need, at: old?.at || now }, now); return k; }
export function settle(S, k, now = Date.now()) { if (!S.prefs[K + k]?.v) return false; set(S, k, null, now); return true; }
/** Список від найдавнішого: [{k, b, need, at}] */
export const debts = (S) => Object.entries(S.prefs).filter(([k, x]) => k.startsWith(K) && x.v?.b).map(([k, x]) => ({ k: k.slice(K.length), ...x.v })).sort((a, b) => a.at - b.at || (a.k < b.k ? -1 : 1));
/** Що завдання потребує від людини. */
export function needOf(b, lesson) { if (b.kind === "touch") return "cable"; if (b.kind === "sing") return "mic"; if (["piece", "cold", "sight", "tech", "jam", "comp", "trade", "self"].includes(b.kind)) return "piano"; return b.kind === "lesson" && lesson?.steps?.some((x) => x.mode) ? "piano" : null; }
/** Чи можна зробити це зараз. have: {piano, cable} */
export const canNow = (d, have) => (d.need === "cable" ? have.cable : d.need === "piano" ? have.piano : true);
/** Одне давнє відкладене на сьогоднішній план. ok: чи воно ще потрібне. */
export const oldest = (S, now = Date.now(), ok = () => true) => debts(S).find((d) => now - d.at > DAY / 2 && ok(d)) || null;
