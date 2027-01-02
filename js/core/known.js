// Що з уроку людина вже вміє: твір або його частину могли вивчити раніше, у розділі «Твори». Мірка та сама, що й там.
import { GOOD, partsOf, partDone, partState } from "./parts.js";
import { dayNum, isDue } from "./srs.js";

const STALE = 14; // днів без гри, після яких просимо зіграти вивчене один раз для перевірки
/** Частини між тактами from і to, які для такого завдання ще не вивчено. hand: R, L чи both; ratio: потрібна частка темпу, 0 без метронома. */
export function leftIn(score, p = {}, { from = 0, to = score.bars.length - 1, hand = "both", ratio = 0 } = {}) {
  return partsOf(score).filter((u) => u.from <= to && u.to >= from).filter((u) => {
    const x = partState(score, p, u), done = partDone(score, p, u);
    if (ratio) return !(done && Math.max(x.T || 0, p.tempo || 0) >= ratio * 0.95);
    return !(done || (x.B || 0) >= GOOD || (hand !== "both" && (!u[hand] || (x[hand] || 0) >= GOOD)));
  });
}
/**
 * Які кроки уроку вже не потрібні, а які починати не з початку.
 * get(id): ноти твору, meta(id): {full, same}, pieces: поступ за творами. Повертає {skip: номери кроків, from: крок → такт, all: чи вивчено весь твір з уроку}.
 */
export function knownSteps(L, pieces, get, meta, now = Date.now()) {
  const skip = new Set(), start = new Map(), ids = [...new Set(L.steps.filter((x) => x.t === "play" && typeof x.def === "string").map((x) => x.def))]; let all = ids.length > 0;
  for (const id of ids) {
    const { full = id, same } = meta(id) || {}, p = pieces[full], ex = get(id), score = get(full); if (!p?.on || !ex || !score) { all = false; continue; }
    const mine = L.steps.map((x, i) => i).filter((i) => L.steps[i].t === "play" && L.steps[i].def === id), done = [];
    for (const i of mine) {
      const x = L.steps[i], from = x.from || 0, end = x.to ?? ex.bars.length - 1, ratio = x.mode === "tempo" ? x.bpm / score.tempo : 0;
      // уривок в іншій обробці не збігається з повним твором, тож потрібен увесь твір
      const left = full !== id && !same ? leftIn(score, p, { ratio: 0.7 }) : leftIn(score, p, { from, to: full === id ? end : Math.min(end, same - 1), hand: x.hand, ratio });
      if (!left.length) done.push(i); else if ((full === id || same) && left[0].from > from) start.set(i, left[0].from);
    }
    if (done.length < mine.length) all = false; else L.steps.forEach((x, i) => { if (x.t === "mental" && x.piece === id) skip.add(i); });
    if (done.length && (p.card ? isDue(p.card, now) : dayNum(now) - dayNum(p.last || 0) > STALE)) done.pop();
    for (const i of done) skip.add(i);
  }
  return { skip, from: start, all };
}
