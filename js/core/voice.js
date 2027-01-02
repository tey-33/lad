// Спів на слух. Висоту голосу рахуємо методом McLeod (нормована різниця квадратів), а ноти шукаємо, знаючи лише їхню кількість.
// Октава не важлива: чоловічі й жіночі голоси співають ту саму мелодію на різній висоті.

/** Основний тон у герцах або null. x: уривок сигналу, sr: частота дискретизації. */
export function pitchOf(x, sr, { min = 70, max = 1000, quiet = 0.006 } = {}) {
  let e = 0; for (const v of x) e += v * v; if (Math.sqrt(e / x.length) < quiet) return null;
  const hi = Math.min(Math.floor(sr / min), x.length >> 1), lo = Math.max(2, Math.floor(sr / max)), W = x.length - hi, n = new Float32Array(hi + 1);
  for (let k = lo - 1; k <= hi; k++) { let ac = 0, m = 0; for (let i = 0; i < W; i++) { ac += x[i] * x[i + k]; m += x[i] * x[i] + x[i + k] * x[i + k]; } n[k] = m ? (2 * ac) / m : 0; }
  // вершини між переходами через нуль; беремо першу, що не набагато нижча за найвищу
  const top = []; let k = lo, seen = false; while (k < hi) { if (n[k] < 0) seen = true; if (n[k] > 0 && n[k] > n[k - 1] && n[k] >= n[k + 1] && (seen || n[k] > 0.9)) top.push(k); k++; }
  if (!top.length) return null; const best = Math.max(...top.map((i) => n[i])); if (best < 0.8) return null; const p = top.find((i) => n[i] >= best * 0.92);
  const a = n[p - 1], b = n[p], c = n[p + 1], d = a - 2 * b + c, off = d ? (a - c) / (2 * d) : 0; return sr / (p + off);
}
export const midiOf = (hz) => 69 + 12 * Math.log2(hz / 440);
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; }, wrap = (x) => x - 12 * Math.round(x / 12);

/** Записана доріжка [{t, m}] → рівно n нот [{m, from, to}] або null, якщо голосу замало. */
export function splitNotes(track, n) {
  let f = track.filter((x) => x.m !== null); if (f.length < n * 5) return null;
  // стрибки на октаву всередині звука це похибка розпізнавання, а не спів
  f = f.map((x, i) => { const near = med(f.slice(Math.max(0, i - 3), i + 4).map((y) => y.m)); return { ...x, m: Math.abs(Math.abs(x.m - near) - 12) < 1 ? x.m - 12 * Math.sign(x.m - near) : x.m }; });
  while (f.length > 360) f = f.filter((_, i) => i % 2 === 0);
  const N = f.length, A = [0], B = [0], min = Math.max(3, Math.floor(N / n / 5)); f.forEach((x, i) => { A.push(A[i] + x.m); B.push(B[i] + x.m * x.m); });
  const cost = (i, j) => { const s = A[j] - A[i]; return B[j] - B[i] - (s * s) / (j - i); };
  let prev = Array.from({ length: N + 1 }, (_, j) => (j >= min ? cost(0, j) : Infinity)); const cut = [];
  for (let k = 1; k < n; k++) { const cur = Array(N + 1).fill(Infinity), c = Array(N + 1).fill(0); for (let j = (k + 1) * min; j <= N; j++) for (let i = k * min; i <= j - min; i++) { const v = prev[i] + cost(i, j); if (v < cur[j]) { cur[j] = v; c[j] = i; } } prev = cur; cut.push(c); }
  const ends = [N]; for (let k = n - 2; k >= 0; k--) ends.unshift(cut[k][ends[0]]); let a = 0;
  return ends.map((b) => { const s = f.slice(a, b), q = Math.floor(s.length * 0.22), core = s.slice(q, s.length - q || undefined); a = b; return { m: med(core.map((x) => x.m)), from: s[0].t, to: s.at(-1).t }; });
}
/**
 * Оцінка: want це номери клавіш. Повертає {acc, notes: [{want, off: півтони, ok}], shift, text}. Сусідні однакові ноти в завданнях не трапляються.
 * Мелодія, заспівана правильно, але з іншої ноти, отримує частину балів: інтервали почуто.
 */
export function judgeSong(track, want) {
  const s = splitNotes(track, want.length); if (!s) return null; const d = s.map((x, i) => wrap(x.m - want[i])), good = (x) => (Math.abs(x) <= 0.5 ? 1 : Math.abs(x) <= 0.8 ? 0.5 : 0), acc = d.reduce((a, x) => a + good(x), 0) / want.length;
  const mid = med(d), rel = want.length > 1 ? s.slice(1).reduce((a, x, i) => a + good(x.m - s[i].m - (want[i + 1] - want[i])), 0) / (want.length - 1) : 0, notes = want.map((w, i) => ({ want: w, off: d[i], ok: Math.abs(d[i]) <= 0.5, from: s[i].from, to: s[i].to, m: s[i].m }));
  const other = acc < 0.6 && rel >= 0.8 && want.length > 2, bad = notes.filter((x) => !x.ok), w = [...bad].sort((a, b) => Math.abs(b.off) - Math.abs(a.off))[0];
  const text = acc >= 0.99 ? "Кожна нота на місці." : other ? `Мелодію почуто правильно, але вся вона ${mid > 0 ? "вища" : "нижча"}. Ще раз послухай першу ноту.` : w ? `${want.length > 1 ? `Нота ${notes.indexOf(w) + 1} ` : ""}${w.off > 0 ? "зависоко" : "занизько"}${Math.abs(w.off) < 1 ? ", зовсім трохи" : ""}.`.replace(/^./, (x) => x.toUpperCase()) : "Майже точно.";
  return { acc: other ? Math.max(acc, 0.7) : acc, notes, rel, shift: other ? mid : 0, text };
}

/** Завдання за рівнем 1–6: від однієї ноти до фрази зі стрибками. Межі g3–e4 зручні більшості голосів в одній із октав. */
export const SING = [["одна нота", 1, [0]], ["дві сусідні ноти", 2, [1, 2]], ["три ноти поруч", 3, [1, 2]], ["чотири ноти, є терція", 4, [1, 2, 3, 4]], ["п'ять нот", 5, [1, 2, 3, 4, 5]], ["шість нот зі стрибками", 6, [2, 3, 4, 5, 7]]];
export function songItem(level, r) {
  const [, n, steps] = SING[Math.max(1, Math.min(6, level)) - 1], root = 60 + r.int(0, 4) - (level > 4 ? 2 : 0), sc = (level > 4 && r.int(0, 2) === 0 ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]), at = (i) => root + 12 * Math.floor(i / 7) + sc[((i % 7) + 7) % 7];
  if (n === 1) return [at(r.int(0, 4))]; const top = level < 4 ? 4 : 7; let i = [0, 2, 4][r.int(0, 2)], o = [at(i)];
  for (let guard = 0; o.length < n && guard < 400; guard++) { const last = o.length === n - 1, near = [0, 2, 4, 7].filter((x) => x <= top && x !== i && Math.abs(at(x) - at(i)) <= Math.max(...steps, 5)), c = last && n > 2 ? near[r.int(0, near.length - 1)] : i + (r.int(0, 1) ? 1 : -1) * (Math.max(...steps) > 2 && r.int(0, 2) === 0 ? 2 : 1); if (c === i || c < 0 || c > top || Math.abs(at(c) - at(i)) > Math.max(...steps, 5)) continue; i = c; o.push(at(i)); }
  return o;
}
