// Довгий твір вчиться частинами: одна рука, друга, разом, із метрономом; далі сусідні частини з'єднуються.
// Поступ: p.parts[такт початку] = {R, L, B, T, d}: точність рук, точність разом, найкращий темп (частка), день.

export const GOOD = 0.85, SURE = 0.75;
/** Темп узято: досить чисто й без зупинок. У довгому уривку одну зупинку на 16 тактів прощаємо. */
export const passed = (rep, s = rep.score) => s >= GOOD && (rep.stops?.length || 0) <= Math.floor(rep.bars.length / 16);
const memo = new WeakMap(), clamp = (x) => Math.max(0, Math.min(1, x));

/** Частини по 4 або 8 тактів. Повтор того самого місця вдруге не вчимо: same вказує на перший раз. */
export function partsOf(score) {
  if (memo.has(score)) return memo.get(score);
  const n = score.bars.length, p0 = score.pickup ? 1 : 0, sig = Array.from({ length: n }, () => []), hands = Array.from({ length: n }, () => new Set()); let notes = 0;
  for (const st of score.steps) for (const x of st.notes) { sig[st.bar].push(`${Math.round(st.t - score.bars[st.bar].t)}:${x.midi}${x.hand}`); hands[st.bar].add(x.hand); notes++; }
  const key = sig.map((a) => a.sort().join()), size = notes / n > 12 ? 4 : 8, cuts = new Set([p0, n]);
  if (n - p0 > size * 1.5) {
    const marks = []; // де починається й кінчається довгий повтор
    for (let i = p0; i < n; i++) for (let j = i + 1; j < n; j++) { if (key[i] !== key[j] || (i > p0 && key[i - 1] === key[j - 1])) continue; let k = 0; while (j + k < n && key[i + k] === key[j + k]) k++; if (k >= 6 && j >= i + 4) marks.push([k, [i, j, i + k, j + k]]); }
    for (const [, m] of marks.sort((a, b) => b[0] - a[0])) for (const c of m) if ([...cuts].every((x) => x === c || Math.abs(x - c) >= 4)) cuts.add(c);
    const s = [...cuts].sort((a, b) => a - b); for (let i = 0; i + 1 < s.length; i++) for (let x = s[i] + size; s[i + 1] - x >= size / 2; x += size) cuts.add(x);
  }
  const c = [...cuts].sort((a, b) => a - b), out = [];
  for (let i = 0; i + 1 < c.length; i++) { const a = c[i], b = c[i + 1] - 1, two = new Set(); for (let j = a; j <= b; j++) for (const x of hands[j]) two.add(x); const id = key.slice(a, b + 1).join("|"), same = out.find((x) => x.id === id && x.same === undefined); out.push({ i, from: i ? a : 0, to: b, id, same: same?.i, R: two.has("R"), L: two.has("L") }); }
  let k = 0; for (const x of out) x.n = x.same === undefined ? ++k : out[x.same].n; out.count = k; memo.set(score, out); return out;
}
const known = (p) => (p.both || 0) >= GOOD && (p.tempo || 0) >= 0.6;
/** Стан однієї частини. Короткий твір складається з однієї частини, і її поступ це поступ твору. */
export function partState(score, p, u) { const all = partsOf(score); return all.count < 2 ? { R: p.R, L: p.L, B: p.both, T: p.tempo } : p.parts?.[all[u.same ?? u.i].from] || {}; }
export const partDone = (score, p, u) => (partsOf(score).count > 1 && known(p)) || (partState(score, p, u).T || 0) >= SURE - 0.01;
export const learned = (score, p) => partsOf(score).filter((u) => u.same === undefined && partDone(score, p, u)).length;

/**
 * Перший темп під метроном, частка від справжнього: трохи повільніше, ніж людина вже грала цей твір без метронома (p.pace, ударів за хвилину).
 * p.ask: нижчий темп, на який довелося зійти минулого разу.
 */
export const startRatio = (score, p) => { const r = p.pace ? Math.max(0.4, Math.min(SURE, (p.pace * 0.9) / score.tempo)) : 0.6; return Math.round(Math.max(0.35, Math.min(r, p.ask || 1)) * 100) / 100; };
/** Крок для однієї частини. ratio: частка від справжнього темпу. */
export function stepOf(score, p, u) {
  const x = partState(score, p, u), base = { part: u.i, from: u.from, to: u.to }, B = x.B || 0;
  if (u.R && u.L && B < GOOD) { if ((x.R || 0) < GOOD) return { ...base, kind: "hand", hand: "R", mode: "wait", hints: 2 }; if ((x.L || 0) < GOOD) return { ...base, kind: "hand", hand: "L", mode: "wait", hints: 2 }; }
  if (B < GOOD) return { ...base, kind: "both", hand: "both", mode: "wait", hints: 2 };
  const T = x.T || 0; return { ...base, kind: "tempo", hand: "both", mode: "tempo", hints: 1, ratio: !T ? startRatio(score, p) : T < 0.59 ? Math.min(0.6, T + 0.1) : T < SURE - 0.01 ? SURE : 0.9 };
}
/** Що грати далі. recall: чи починати з учорашньої частини. */
export function nextTask(score, p, { today = 0, recall = false } = {}) {
  const all = partsOf(score), own = all.filter((u) => u.same === undefined), last = score.bars.length - 1, left = own.filter((u) => !partDone(score, p, u));
  if (all.count > 1 && left.length) {
    if (recall && p.rd !== today) { const old = own.filter((u) => partDone(score, p, u) && (partState(score, p, u).d ?? today) < today).sort((a, b) => partState(score, p, a).d - partState(score, p, b).d)[0]; if (old) return { part: old.i, from: old.from, to: old.to, kind: "recall", hand: "both", mode: "tempo", hints: 1, ratio: SURE }; }
    const j = all.find((u) => u.i && u.same === undefined && all[u.i - 1].same === undefined && partDone(score, p, u) && partDone(score, p, all[u.i - 1]) && (p.parts?.[`j${u.from}`] || 0) < GOOD && !known(p));
    if (j) return { part: j.i, from: all[j.i - 1].from, to: j.to, kind: "join", hand: "both", mode: "tempo", hints: 1, ratio: 0.7 };
  }
  if (left.length) return stepOf(score, p, left[0]);
  const T = p.tempo || 0, base = { part: null, from: 0, to: last, kind: "whole", hand: "both", mode: "tempo" };
  if (T < 0.95) return { ...base, hints: 1, ratio: T ? Math.min(1, Math.max(0.7, Math.round((T + 0.1) * 20) / 20)) : 0.7 }; return { ...base, kind: p.solo ? "ready" : "solo", hints: 0, ratio: 1 };
}
/** Оцінка частини з гри довшого уривка. */
const partScore = (rep, u) => { let n = 0, bad = 0, off = 0; for (const b of rep.bars) if (b.bar >= u.from && b.bar <= u.to) { n += b.n; bad += b.bad; off += b.off || 0; } return n ? clamp(1 - bad / n) * (rep.mode === "tempo" ? 0.65 + 0.35 * clamp(1 - off / n) : 1) : null; };
/** Записати гру: усі частини, які ввійшли в зіграний уривок. Повертає нові поля твору. */
export function record(score, p, rep, { hand, from, to, bpm, today = 0, kind }) {
  const all = partsOf(score), out = { of: all.count }; if (all.count < 2) return { ...out, got: known(p) ? 1 : 0 };
  const parts = { ...p.parts }, rate = bpm / score.tempo, tempo = rep.mode === "tempo";
  for (const u of all) {
    if (from > u.from || to < u.to) continue; const s = from === u.from && to === u.to ? rep.score : partScore(rep, u); if (s === null) continue;
    const id = all[u.same ?? u.i].from, x = { ...parts[id] }, k = hand === "both" ? "B" : hand; x[k] = Math.max(x[k] || 0, s);
    if (k === "B" && tempo) { if (passed(rep, s)) { x.T = Math.max(x.T || 0, Math.min(1, rate)); x.d = today; } else if (kind === "recall" && s < 0.7) { x.T = 0.6; x.d = today; } } // забулося: частина повертається в роботу
    parts[id] = x;
    const v = all[u.i - 1]; if (v && from <= v.from && tempo && hand === "both") parts[`j${u.from}`] = Math.max(parts[`j${u.from}`] || 0, rep.score);
  }
  out.parts = parts; out.got = learned(score, { ...p, parts }); if (kind === "recall") out.rd = today; return out;
}
/** Поступ з уривка зараховується повній версії: n перших тактів однакові. */
export function credit(score, full, ex, n) {
  const all = partsOf(score), parts = { ...full.parts }; if (all.count < 2) return {};
  for (const u of all) if (u.same === undefined && u.to < n) { const x = { ...parts[u.from] }; for (const [k, v] of [["R", ex.R], ["L", ex.L], ["B", ex.both], ["T", ex.tempo]]) if (v) x[k] = Math.max(x[k] || 0, v); if (Object.keys(x).length) parts[u.from] = x; }
  return { parts, of: all.count, got: learned(score, { ...full, parts }) };
}
