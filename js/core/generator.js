// Щоразу новий аркуш для читання з листа та ритмічні вправи за рівнем 1…8.

import { fromNotes, Q } from "./score.js";
import { rng, SCALES, parseKey, mod } from "./theory.js";

// Ритмічні комірки: [тривалості в чвертях], сума = довжина комірки; від'ємне = пауза
const CELLS = {
  1: [[1], [1], [2]],
  2: [[1], [2], [3], [-1]],
  3: [[1], [2], [0.5, 0.5], [-1]],
  4: [[1], [0.5, 0.5], [1.5, 0.5], [-1], [2]],
  5: [[0.5, 0.5], [1.5, 0.5], [1], [-0.5, 0.5], [0.5, 1, 0.5]],
  6: [[0.5, 0.5], [1.5, 0.5], [0.5, 1, 0.5], [0.25, 0.25, 0.25, 0.25], [-0.5, 0.5], [1]],
  7: [[0.25, 0.25, 0.5], [0.5, 0.25, 0.25], [0.75, 0.25], [1 / 3, 1 / 3, 1 / 3], [0.5, 1, 0.5], [1]],
  8: [[0.25, 0.5, 0.25], [0.75, 0.25], [-0.25, 0.25, 0.5], [1 / 3, 1 / 3, 1 / 3], [0.5, 1, 1, 0.5], [0.25, 0.25, 0.5], [-0.5, 0.5]],
};
function rhythmBar(r, lvl, beats, unit = 1) {
  const out = []; let left = beats;
  for (let guard = 0; left > 0.01 && guard < 60; guard++) {
    const c = r.pick(CELLS[lvl]).map((x) => x * unit), len = c.reduce((a, b) => a + Math.abs(b), 0);
    if (len > left + 0.01 || (out.length === 0 && c[0] < 0)) continue;
    out.push(...c); left -= len;
  }
  return out;
}

export function rhythmSheet(level, seed = Date.now(), { bars = level < 3 ? 2 : 4, two = false } = {}) {
  const r = rng(seed), lvl = Math.max(1, Math.min(8, Math.round(level))), beats = lvl > 3 && r() < 0.3 ? 3 : 4, raw = [];
  let t = 0;
  for (let b = 0; b < bars; b++) {
    const cells = b === bars - 1 ? [...rhythmBar(r, lvl, beats - 1), 1] : rhythmBar(r, lvl, beats);
    let tt = t;
    for (const c of cells) { if (c > 0) raw.push({ t: tt, d: c * Q, midi: 71, hand: "R" }); tt += Math.abs(c) * Q; }
    if (two) for (let i = 0; i < beats; i += lvl < 5 ? 2 : 1) raw.push({ t: t + i * Q, d: (lvl < 5 ? Math.min(2, beats - i) : 1) * Q, midi: 50, hand: "L" });
    t += beats * Q;
  }
  return fromNotes({ id: `r${seed}`, title: "Ритм", time: `${beats}/4`, tempo: 60 + lvl * 4, rhythm: true }, raw);
}

export const SHEET_LEVELS = {
  1: { keys: ["C"], hands: "R", span: 5, leap: 1, time: ["4/4"], bars: 4, tempo: 60 },
  2: { keys: ["C"], hands: "RL", span: 5, leap: 2, time: ["4/4", "3/4"], bars: 4, tempo: 60 },
  3: { keys: ["C", "G"], hands: "alt", span: 5, leap: 2, time: ["4/4", "3/4"], bars: 4, tempo: 63 },
  4: { keys: ["C", "G", "F"], hands: "both", lh: "long", span: 6, leap: 3, time: ["4/4", "3/4"], bars: 4, tempo: 63 },
  5: { keys: ["G", "F", "D", "Am"], hands: "both", lh: "fifth", span: 8, leap: 4, time: ["4/4", "3/4"], bars: 8, tempo: 66 },
  6: { keys: ["D", "Bb", "Em", "Am", "Dm"], hands: "both", lh: "broken", span: 9, leap: 5, time: ["4/4", "3/4"], bars: 8, tempo: 72 },
  7: { keys: ["A", "Eb", "Bm", "Gm", "Dm"], hands: "both", lh: "alberti", span: 10, leap: 6, time: ["4/4", "3/4"], bars: 8, tempo: 72 },
  8: { keys: ["E", "Ab", "Cm", "F#m", "Eb"], hands: "both", lh: "alberti", span: 12, leap: 7, time: ["4/4", "3/4"], bars: 8, tempo: 80 },
};
const PROG = [[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 3], [0, 3, 0, 4], [0, 5, 1, 4]];

export function sightSheet(level, seed = Date.now(), over = {}) {
  const lvl = Math.max(1, Math.min(8, Math.round(level))), L = { ...SHEET_LEVELS[lvl], ...over }, r = rng(seed);
  const key = r.pick(L.keys), k = parseKey(key), scale = (k.minor ? SCALES.minor : SCALES.major).slice(0, 7);
  const time = r.pick(L.time), beats = Number(time[0]), tonic = 60 + mod(k.tonic.midi, 12) - (mod(k.tonic.midi, 12) > 7 ? 12 : 0);
  const deg = (d) => tonic + scale[mod(d, 7)] + 12 * Math.floor(d / 7);
  const raw = [], prog = [r.pick(PROG), r.pick(PROG)].flat().slice(0, L.bars); prog[L.bars - 1] = 0; if (L.bars > 1) prog[L.bars - 2] = 4;
  let cur = r.pick([0, 2, 4]), t = 0;
  const lo = 0, hi = L.span - 1, startHand = L.hands === "RL" ? r.pick(["R", "L"]) : "R";
  for (let b = 0; b < L.bars; b++) {
    const root = prog[b], tones = [root, root + 2, root + 4].flatMap((x) => [x - 7, x, x + 7]).filter((x) => x >= lo && x <= hi);
    const hand = L.hands === "alt" ? (b % 2 ? "L" : "R") : startHand;
    const cells = b === L.bars - 1 ? (beats === 4 ? [1, 1, 2] : [1, 2]) : rhythmBar(r, lvl, beats);
    let tt = 0;
    cells.forEach((c, i) => {
      if (c > 0) {
        const strong = Math.abs(tt % 2) < 0.01;
        if (b === L.bars - 1 && i === cells.length - 1) cur = cur > 4 && hi >= 7 ? 7 : 0;
        else if (strong && tones.length) { const near = tones.filter((x) => Math.abs(x - cur) <= Math.max(2, L.leap)); cur = r.pick(near.length ? near : tones); }
        else { const dir = r() < 0.5 ? -1 : 1; let n = cur + dir * (r() < 0.72 ? 1 : r.int(1, L.leap)); if (n < lo || n > hi) n = cur - dir; cur = Math.max(lo, Math.min(hi, n)); }
        raw.push({ t: t + tt * Q, d: c * Q, midi: deg(cur) - (hand === "L" ? 12 : 0), hand });
      }
      tt += Math.abs(c);
    });
    if (L.hands === "both") {
      const base = (d) => { let m = deg(d) - 24; while (m < 43) m += 12; while (m > 57) m -= 12; return m; };
      const rt = base(root), third = rt + mod(deg(root + 2) - deg(root), 12), fifth = rt + mod(deg(root + 4) - deg(root), 12);
      const add = (at, d, ...ms) => ms.forEach((m) => raw.push({ t: t + at * Q, d: d * Q, midi: m, hand: "L" }));
      const lh = b === L.bars - 1 ? "fifth" : L.lh;
      if (lh === "long") add(0, beats, rt);
      else if (lh === "fifth") add(0, beats, rt, fifth);
      else if (lh === "broken") for (let i = 0; i < beats; i++) add(i, 1, [rt, third, fifth, third][i]);
      else for (let i = 0; i < beats * 2; i++) add(i / 2, 0.5, [rt, fifth, third, fifth][i % 4]);
    }
    t += beats * Q;
  }
  return fromNotes({ id: `s${lvl}-${seed}`, title: "Аркуш для читання з листа", key, time, tempo: L.tempo, level: lvl }, raw);
}

/** Коротка мелодія для слуху чи пам'яті: лише midi-номери. */
export function phrase(level, seed) {
  const r = rng(seed), n = Math.min(8, 2 + Math.round(level * 0.75)), span = level < 3 ? 5 : level < 6 ? 8 : 10, leap = level < 2 ? 1 : level < 4 ? 2 : level < 6 ? 4 : 6;
  const sc = SCALES.major, deg = (d) => 60 + sc[mod(d, 7)] + 12 * Math.floor(d / 7); let c = r.pick([0, 2, 4]); const out = [c];
  while (out.length < n) { const s = r.int(1, leap) * (r() < 0.5 ? -1 : 1); if (c + s < 0 || c + s >= span) continue; c += s; out.push(c); }
  return out.map(deg);
}
