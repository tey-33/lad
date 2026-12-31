// Повторення з інтервалами. Картка: {s: інтервал у днях, due: доба, n: повторів, l: провалів, ms, u}

export const DAY = 86400000;
export const dayNum = (ts = Date.now()) => { const d = new Date(ts); return Math.floor((ts - d.getTimezoneOffset() * 60000) / DAY); };
export const dayKey = (ts = Date.now()) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** grade: 0 забув, 1 важко, 2 добре, 3 легко */
export function review(card, grade, now = Date.now(), ms = null) {
  const today = dayNum(now), c = card ? { ...card } : { s: 0, n: 0, l: 0 };
  const early = card && c.due > today && grade > 0; // повтор раніше строку не роздуває інтервал
  c.n++;
  if (grade === 0) { c.l++; c.s = c.s > 6 ? Math.max(1, Math.round(c.s * 0.25)) : 0; }
  else if (!early) c.s = c.s < 1 ? [0, 1, 1, 3][grade] : Math.min(180, Math.max(c.s + 1, Math.round(c.s * [0, 1.3, 2.3, 3][grade])));
  if (!early) c.due = today + c.s;
  if (ms) c.ms = Math.round(c.ms ? c.ms * 0.7 + ms * 0.3 : ms);
  c.u = now;
  return c;
}
export const isDue = (c, now = Date.now()) => !!c && c.due <= dayNum(now);

/** Черга карток: прострочені, потім слабкі, потім нові; сусідні не повторюються. */
export function pickNext(ids, cards, { now = Date.now(), last = null, recent = [], rnd = Math.random, target = 2500 } = {}) {
  const w = ids.filter((id) => id !== last).map((id) => {
    const c = cards[id]; let v;
    if (!c) v = 2.2;
    else { v = isDue(c, now) ? 4 + Math.min(4, c.l) : 0.35; if (c.ms > target) v += Math.min(3, c.ms / target - 1); if (c.s === 0) v += 3; }
    const r = recent.lastIndexOf(id); if (r >= 0 && recent.length - r < 4) v *= 0.15;
    return [id, v];
  });
  if (!w.length) return ids[0];
  let x = rnd() * w.reduce((a, b) => a + b[1], 0);
  for (const [id, v] of w) { x -= v; if (x <= 0) return id; }
  return w[w.length - 1][0];
}
