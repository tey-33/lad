// Чи не зсунуто всю гру на кілька півтонів: увімкнений Transpose на інструменті або рука не на своєму місці.
import { plural } from "./words.js";

const MAX = 200; // перших двохсот нот досить, щоб побачити сталий зсув

/**
 * steps: кроки з нотами {midi}; played: зіграні ноти за часом. Повертає зсув у півтонах або 0.
 * Порядок нот важливий: випадкові помилки сталого зсуву майже не дають.
 */
export function shiftOf(steps, played) {
  const exp = steps.filter((s) => !s.tail).flatMap((s) => s.notes.map((n) => n.midi).sort((x, y) => x - y)).slice(0, MAX), need = exp.length; if (need < 8 || played.length < need * 0.6) return 0;
  // ноти одного акорду приходять у випадковому порядку: рівняємо знизу вгору, як у тексті
  const got = []; let g = [], last = -1; for (const p of [...played].sort((x, y) => x.t - y.t).slice(0, MAX * 1.3)) { if (g.length && p.t - last > 0.06) { got.push(...g.sort((x, y) => x - y)); g = []; } g.push(p.midi); last = p.t; } got.push(...g.sort((x, y) => x - y));
  // найдовша спільна послідовність: пропущені й зайві ноти її не ламають
  const fit = (d) => { let row = new Uint16Array(got.length + 1); for (const m of exp) { const nx = new Uint16Array(got.length + 1); for (let j = 1; j <= got.length; j++) nx[j] = got[j - 1] === m + d ? row[j - 1] + 1 : Math.max(row[j], nx[j - 1]); row = nx; } return row[got.length] / need; };
  let best = 0, top = 0; for (let d = -12; d <= 12; d++) { if (!d) continue; const f = fit(d); if (f > top) { top = f; best = d; } }
  return top >= 0.8 && top - fit(0) > 0.25 ? best : 0;
}
/** Зсув, за якого біла позиція лишається білою: частіше винна рука, а не кнопка. */
const hand = (d) => [5, 7, 12].includes(Math.abs(d));
const far = (d) => { const n = Math.abs(d); return n === 12 ? "октаву" : `${n} ${plural(n, "півтон", "півтони", "півтонів")}`; };
export const shiftTitle = (d) => `Усе звучить на ${far(d)} ${d > 0 ? "вище" : "нижче"}, ніж у нотах`;
export const shiftText = (d) => (hand(d) ? "Спершу перевір, чи рука стоїть на своєму місці. Якщо так, на інструменті ввімкнено Transpose або Octave: постав 0." : "Схоже, на інструменті ввімкнено Transpose. Постав його на 0 і зіграй ще раз.") + " Ця спроба не рахується.";
export const shiftHint = (d) => `Знову на ${far(d)} ${d > 0 ? "вище" : "нижче"}. Якщо натискаєш саме ту клавішу, вимкни Transpose на інструменті.`;
