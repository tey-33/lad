// Стенд для мікрофона: справжні записи рояля, шум, зріз низьких частот, накладання нот.
// node tests/bench.mjs <папка з .f32 48 кГц>
import fs from "node:fs"; import path from "node:path";
import { Detector } from "../js/audio/detector.js"; import { rng, chord } from "../js/core/theory.js";
const dir = process.argv[2], sr = 48000, N = { C: 0, Ds: 3, Fs: 6, A: 9 };
const S = fs.readdirSync(dir).filter((f) => f.endsWith(".f32")).map((f) => { const m = /^([A-Z]s?)(\d)/.exec(f), b = fs.readFileSync(path.join(dir, f)); return { m: 12 * (Number(m[2]) + 1) + N[m[1]], x: new Float32Array(b.buffer, b.byteOffset, b.length / 4) }; }).sort((a, b) => a.m - b.m);
// far: беремо сусідній семпл, тобто інший тембр і гармоніки
function tone(m, far) { const s = [...S].sort((a, b) => Math.abs(a.m - m) - Math.abs(b.m - m))[far ? 2 : 0]; return { x: s.x, r: 2 ** ((m - s.m) / 12) }; }
export function render(events, len, r, { noise = 0.002, hp = 0, far = false, reverb = 0 } = {}) {
  const o = new Float32Array(Math.round(len * sr));
  for (const e of events) { const { x, r: k } = tone(e.m, far), s0 = Math.round(e.t * sr), n = Math.min(o.length - s0, (e.d || 9) * sr); for (let i = 0; i < n; i++) { const p = i * k, j = Math.floor(p); if (j + 1 >= x.length) break; o[s0 + i] += (x[j] + (x[j + 1] - x[j]) * (p - j)) * e.g * (i > n - 2400 ? (n - i) / 2400 : 1); } }
  if (reverb) for (const [d, g] of [[1511, 0.4], [2713, 0.3], [4177, 0.22], [6301, 0.15]]) for (let i = o.length - 1; i >= d; i--) o[i] += o[i - d] * g * reverb;
  if (hp) { const a = 1 / (1 + (2 * Math.PI * hp) / sr); let y = 0, px = 0; for (let i = 0; i < o.length; i++) { const v = o[i]; y = a * (y + v - px); px = v; o[i] = y; } }
  let b = 0; for (let i = 0; i < o.length; i++) { const w = r() * 2 - 1; b = b * 0.97 + w * 0.03; o[i] += noise * (w * 0.5 + b * 4); }
  return o;
}
const COND = { "чисто": {}, "телефон у кімнаті": { noise: 0.006, hp: 220, reverb: 0.6, far: true }, "тихо й шумно": { noise: 0.01, hp: 150, far: true, quiet: 0.35 } };
const R = (a, b) => (r) => r.int(a, b);
const KIND = {
  "одна нота": (r) => [r.int(43, 86)], "терція/квінта": (r) => { const a = r.int(48, 76); return [a, a + r.pick([3, 4, 5, 7, 8, 9])]; },
  "тризвук": (r) => chord(r.int(48, 72), r.pick(["maj", "min"]), r.int(0, 2)), "октава": (r) => { const a = r.int(43, 67); return [a, a + 12]; },
  "дві руки": (r) => { const c = r.int(43, 52); return [c, c + 7, r.int(64, 81)]; },
};
export function bench(trials = 40, log = true, only = null) {
  const res = {};
  for (const [cn, c] of Object.entries(COND).filter((_, i) => only === null || i === only)) for (const [kn, k] of Object.entries(KIND)) {
    const r = rng(cn + kn), st = { all: 0, hit: 0, fake: 0, full: 0, n: 0, swap: 0, swapAcc: 0, dt: [] };
    for (let q = 0; q < trials; q++) {
      const g = (c.quiet || 1) * (0.5 + r() * 0.5), notes = [...new Set(k(r))], prev = [r.int(48, 76)];
      for (const wrong of [false, true]) {
        // помилка: одна з нот на 1–2 півтони вбік
        const w = r.int(0, notes.length - 1); let played = notes; if (wrong) { const nn = notes[w] + r.pick([-2, -1, 1, 2]); if (notes.includes(nn)) continue; played = notes.map((m, i) => (i === w ? nn : m)); }
        const got = [], ev = [{ m: prev[0], t: 0.35, d: 0.62, g }, ...played.map((m) => ({ m, t: 0.95 + r() * 0.012, g: g * (0.75 + r() * 0.35) }))];
        const pcm = render(ev, 1.5, r, c), d = new Detector(sr, { onNote: (e) => { if (e.time > 0.85) got.push(e); } });
        d.setExpected(notes); for (let i = 0; i < pcm.length; i += 512) d.push(pcm.subarray(i, i + 512));
        const ms = new Set(got.flatMap((e) => e.notes.map((n) => n.midi)));
        if (!wrong) { st.n++; st.all += notes.length; const h = notes.filter((m) => ms.has(m)).length; st.hit += h; if (h === notes.length) st.full++; if ([...ms].some((m) => !notes.includes(m))) st.fake++; if (got[0]) st.dt.push((got[0].time - 0.95) * 1000); }
        else { st.swap++; if (ms.has(notes[w])) st.swapAcc++; }
      }
    }
    st.dt.sort((a, b) => a - b);
    res[`${cn} / ${kn}`] = { hit: st.hit / st.all, full: st.full / st.n, fake: st.fake / st.n, accepted: st.swapAcc / st.swap, onset: st.dt[st.dt.length >> 1] };
    if (log) { const x = res[`${cn} / ${kn}`], p = (v) => (v * 100).toFixed(0).padStart(4) + "%"; console.log(`${cn.padEnd(18)} ${kn.padEnd(14)} ноти ${p(x.hit)}  усе разом ${p(x.full)}  хибні звинувачення ${p(x.fake)}  помилку зараховано ${p(x.accepted)}  атака ${x.onset?.toFixed(0)} мс`); }
  }
  return res;
}
if (process.argv[1].endsWith("bench.mjs")) bench(Number(process.argv[3]) || 40, true, process.argv[4] ? Number(process.argv[4]) : null);
