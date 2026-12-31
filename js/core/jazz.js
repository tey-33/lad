// Джазова гармонія й супровід. Лише обчислення: звук у audio/band.js, екрани в ui/jazz.js.

import { mod, spell, parsePitch, parseKey, CHORDS, SCALES, STEPS, STEP_PC, INTERVALS, rng } from "./theory.js";

const SUF = { "": "maj", maj: "maj", m: "min", 7: "dom7", maj7: "maj7", m7: "min7", m7b5: "m7b5", dim: "dim", dim7: "dim7", 6: "maj6", m6: "min6", 9: "dom9", maj9: "maj9", m9: "min9", 13: "dom13", "7b9": "dom7b9", "7alt": "alt", sus4: "sus4", "7sus4": "sus7", aug: "aug" };
const FAM = { maj: "maj", maj7: "maj", maj6: "maj", maj9: "maj", min: "min", min7: "min", min9: "min", min6: "mm", dom7: "dom", dom9: "dom", dom13: "dom", sus7: "sus", sus4: "sus", dom7b9: "b9", alt: "alt", m7b5: "half", dim7: "dim", dim: "dim", aug: "dom" };
const pretty = (s) => s.replace(/b/g, "♭").replace(/#/g, "♯");

/** "F#m7b5" → {text, nice, root (0–11), type, pcs, third, seventh, fam} */
const memo = new Map();
export function parseChord(text) {
  if (memo.has(text)) return memo.get(text);
  const m = /^([A-G])([#b]?)(.*)$/.exec(text), type = m && SUF[m[3]];
  if (!type) throw new Error(`Незрозумілий акорд: ${text}`);
  const p = parsePitch(m[1] + m[2] + "4"), iv = CHORDS[type].pcs, root = mod(p.midi, 12), at = (...xs) => { const x = xs.find((q) => iv.includes(q)); return x === undefined ? null : mod(root + x, 12); };
  const c = { text, nice: pretty(text), root, step: p.step, alter: p.alter, type, iv, pcs: iv.map((x) => mod(root + x, 12)), third: at(4, 3, 5), seventh: at(10, 11, 9), fam: FAM[type] };
  memo.set(text, c); return c;
}
/** Поділ такту між акордами: порівну, а нерівні такти довшим першим акордом. */
function shares(beats, n) { if (n === 1) return [beats]; if (beats % n === 0) return Array(n).fill(beats / n); const o = Array(n).fill(1); o[0] = beats - n + 1; return o; }
/** "Dm7 G7 | Cmaj7 | %" за списком тактів → [{t, d, bar, ch}] у тіках. "-" без акорду. */
export function parseChanges(src, bars) {
  const cells = src.split("|").map((x) => x.trim()), out = []; let prev = [];
  if (cells.length !== bars.length) throw new Error(`Акордів на ${cells.length} тактів, а тактів ${bars.length}`);
  cells.forEach((c, i) => { const names = c === "%" ? prev : c.split(/\s+/); prev = names; const sh = shares(bars[i].len / 480, names.length); let t = bars[i].t; names.forEach((n, k) => { if (n !== "-") out.push({ t, d: sh[k] * 480, bar: i, ch: parseChord(n) }); t += sh[k] * 480; }); });
  return out;
}
export const barsOf = (src, beats = 4) => src.split("|").map((_, i) => ({ i, t: i * beats * 480, len: beats * 480 }));

/** Перенести акорди на інтервал, записавши їх так, як прийнято в новій тональності. */
export function moveChords(src, semis, fifths) {
  if (!semis) return src;
  return src.replace(/([A-G][#b]?)([^\s|%-]*)/g, (_, r, suf) => { const p = spell(parsePitch(r + "4").midi + semis, fifths); return STEPS[p.step] + ({ 1: "#", "-1": "b" }[p.alter] || "") + suf; });
}
export const KEYS12 = ["C", "F", "Bb", "Eb", "Ab", "Db", "Gb", "B", "E", "A", "D", "G"]; // квартове коло: так рухаються джазові гармонії
export const semisTo = (key) => { const s = mod(parseKey(key).tonic.midi, 12); return s > 6 ? s - 12 : s; };

/** Перенести ноти, зберігши запис: мі-бемоль у до стає ля-бемоль у фа. */
export function movePitch(p, semis, steps) {
  const m = p.midi + semis, st = p.step + steps, step = mod(st, 7); let best = null;
  for (let o = -1; o <= 9; o++) { const a = m - (12 * (o + 1) + STEP_PC[step]); if (Math.abs(a) <= 2) best = { step, alter: a, oct: o, midi: m }; }
  return best || spell(m);
}

/* ---------- Свінг ---------- */
/** Частка долі до другої вісімки. Повільно ближче до 2:1, швидко майже рівно (Friberg 2002, Corcoran 2021). */
export const swingFrac = (bpm) => Math.round(Math.max(0.55, Math.min(0.65, 0.65 - (bpm - 90) * 0.0008)) * 1000) / 1000;
/** Яке співвідношення довгої й короткої вісімки вийшло насправді. */
export function swingRatio(notes) {
  const fr = [], bs = notes.map((n) => n.b).sort((a, b) => a - b);
  bs.forEach((b, i) => { const k = Math.floor(b + 0.2), f = b - k; if (f > 0.38 && f < 0.82 && bs[i - 1] !== undefined && Math.abs(bs[i - 1] - k) < 0.2) fr.push(f); });
  if (fr.length < 4) return null; fr.sort((a, b) => a - b); const m = fr[fr.length >> 1]; return m / (1 - m);
}

/* ---------- Голосоведення ---------- */
const COLOR = { maj: [4, 7, 11, 14], min: [3, 7, 10, 14], mm: [3, 7, 9, 14], dom: [4, 9, 10, 14], sus: [5, 7, 10, 14], b9: [4, 7, 10, 13], alt: [4, 10, 15, 20], half: [3, 6, 10, 12], dim: [0, 3, 6, 9] };
const colorOf = (ch) => (["maj", "min", "sus4", "dim", "aug"].includes(ch.type) ? ch.iv : ch.type === "maj6" ? [4, 7, 9, 14] : COLOR[ch.fam]);
/** Акорд без основного тону, найближчий до попереднього. */
export function voicing(ch, prev = null, lo = 52, hi = 71) {
  const pcs = [...new Set(colorOf(ch).map((x) => mod(ch.root + x, 12)))]; let best = null;
  for (let base = lo; base <= hi - 6; base++) {
    if (!pcs.includes(mod(base, 12))) continue;
    const v = [base]; while (v.length < pcs.length) { let m = v[v.length - 1] + 1; while (!pcs.includes(mod(m, 12))) m++; v.push(m); }
    if (v[v.length - 1] > hi) continue;
    const c = prev ? v.reduce((a, m) => a + Math.min(...prev.map((q) => Math.abs(q - m))), 0) + Math.abs(v[0] - prev[0]) * 0.3 : Math.abs((v[0] + v[v.length - 1]) / 2 - 61);
    if (!best || c < best.c) best = { v, c };
  }
  return best.v;
}
/** Терція й септима поруч із попередніми: кістяк гармонії. */
export function guides(ch, prev = null, lo = 50, hi = 64) {
  const a = ch.third, b = ch.seventh ?? mod(ch.root + 7, 12); let best = null;
  for (let x = lo; x <= hi; x++) for (let y = x + 1; y <= Math.min(hi, x + 11); y++) if ((mod(x, 12) === a && mod(y, 12) === b) || (mod(x, 12) === b && mod(y, 12) === a)) { const c = prev ? Math.abs(x - prev[0]) + Math.abs(y - prev[1]) : Math.abs((x + y) / 2 - 57); if (!best || c < best.c) best = { v: [x, y], c }; }
  return best.v;
}
const SC = { maj: SCALES.major, min: SCALES.dorian, mm: [0, 2, 3, 5, 7, 9, 11], dom: SCALES.mixo, sus: SCALES.mixo, b9: [0, 1, 4, 5, 7, 8, 10], alt: [0, 1, 3, 4, 6, 8, 10], half: [0, 1, 3, 5, 6, 8, 10], dim: [0, 2, 3, 5, 6, 8, 9, 11] };
/** Ноти, що пасують до акорду. У блюзі одна гама на всю форму. */
export function scaleOf(ch, blues = null) { return blues === null ? [...new Set(SC[ch.fam].map((x) => mod(ch.root + x, 12)))] : SCALES.blues.slice(0, 6).map((x) => mod(blues + x, 12)); }

/* ---------- Супровід ---------- */
const near = (pc, ref, lo, hi) => { let b = null; for (let m = lo; m <= hi; m++) if (mod(m, 12) === pc && (b === null || Math.abs(m - ref) < Math.abs(b - ref))) b = m; return b; };
const LO = 33, HI = 52;
/** Крокуючий бас: основний тон на зміні акорду, перед нею підхід на півтону чи тон. */
export function walk(segs, r) {
  const out = []; let last = 41;
  segs.forEach((s, i) => {
    const n = Math.max(1, Math.round(s.d)), nx = segs[i + 1] || segs[0], root = near(s.ch.root, last, LO, HI), goal = near(nx.ch.root, root, LO, HI); let cur = root;
    for (let k = 0; k < n; k++) {
      let m;
      if (k === 0) m = root;
      else if (k === n - 1) { const opts = [goal - 1, goal + 1, goal + 2, goal - 5].filter((x) => x >= LO - 1 && x <= HI + 1 && x !== cur); m = r.pick(opts); }
      else { const tones = []; for (let q = LO; q <= HI; q++) if (s.ch.pcs.includes(mod(q, 12)) && q !== cur && Math.abs(q - cur) <= 7) tones.push(q); tones.sort((a, b) => Math.abs(a - (cur + goal) / 2) - Math.abs(b - (cur + goal) / 2)); m = tones.length ? r.pick(tones.slice(0, 3)) : root; }
      out.push({ b: s.b + k, k: "bass", m, d: 0.92, v: k % 2 ? 0.72 : 0.8 }); cur = m;
    }
    last = cur;
  });
  return out;
}
export const STYLES = { swing: "Свінг", shuffle: "Блюзовий шафл", waltz: "Джазовий вальс", bossa: "Босанова", ballad: "Балада", pop: "Рівний біт" };
export const swung = (style) => ["swing", "shuffle", "waltz", "ballad"].includes(style);
const COMP = [[0, 1.5], [0, 1.5], [1.5], [0.5, 2], [1, 2.5], [0, 3.5], [1.5, 3]];
/** segs: [{b, d, ch}] у долях. Повертає події [{b, k, m|ms, d, v}] для всього уривка. */
export function bandEvents(segs, { beats = 4, total, start = 0, style = "swing", frac = 0.5, parts = {}, seed = 1 } = {}) {
  const r = rng(seed), ev = [], f = swung(style) ? frac : 0.5, sw = (x) => { const k = Math.floor(x), q = x - k; return Math.abs(q - 0.5) < 0.01 ? k + f : x; }, hit = (b, k, v, x = {}) => { if (b >= start - 0.001 && b < total - 0.05) ev.push({ b: sw(b), k, v, ...x }); };
  const on = (k) => parts[k] !== false, bars = []; for (let b = start; b < total - 0.05; b += beats) bars.push(b);
  if (on("drums")) bars.forEach((b, i) => {
    if (style === "swing") { for (const x of [0, 1, 1.5, 2, 3, 3.5]) hit(b + x, "ride", x % 2 === 1 ? 0.62 : x % 1 ? 0.36 : 0.5); hit(b + 1, "hat", 0.5); hit(b + 3, "hat", 0.5); for (let x = 0; x < 4; x++) hit(b + x, "kick", 0.16); if (r() < 0.3) hit(b + r.pick([1.5, 2.5, 3.5]), "snare", 0.2); }
    else if (style === "shuffle") for (let x = 0; x < beats; x++) { hit(b + x, "ride", 0.5); hit(b + x + 0.5, "ride", 0.4); hit(b + x, x % 2 ? "snare" : "kick", x % 2 ? 0.55 : 0.6); }
    else if (style === "waltz") { for (const x of [0, 1, 1.5, 2]) hit(b + x, "ride", x === 0 ? 0.6 : 0.42); hit(b + 1, "hat", 0.42); hit(b, "kick", 0.35); if (r() < 0.25) hit(b + 2.5, "snare", 0.18); }
    else if (style === "bossa") { for (let x = 0; x < beats * 2; x++) hit(b + x / 2, "shaker", x % 2 ? 0.26 : 0.4); for (const x of [0, 1.5, 2, 3.5]) hit(b + x, "kick", x % 2 ? 0.28 : 0.42); for (const x of i % 2 ? [1, 2.5] : [0, 1.5, 3]) hit(b + x, "stick", 0.5); }
    else if (style === "ballad") for (let x = 0; x < beats; x++) { hit(b + x, "brush", 0.4); if (x % 2) hit(b + x, "hat", 0.32); }
    else for (let x = 0; x < beats * 2; x++) { hit(b + x / 2, "shaker", x % 2 ? 0.24 : 0.38); if (!(x % 2)) hit(b + x / 2, x % 4 ? "snare" : "kick", x % 4 ? 0.5 : 0.62); }
  });
  if (on("bass")) {
    if (style === "swing") ev.push(...walk(segs, r)); else segs.forEach((s, i) => {
      const root = near(s.ch.root, 41, LO, HI), fifth = near(s.ch.pcs[Math.min(2, s.ch.pcs.length - 1)], root + 5, LO, HI + 4), nx = segs[i + 1], goal = nx ? near(nx.ch.root, root, LO, HI) : root;
      for (let k = 0; k < s.d - 0.05; k += beats) {
        const L = Math.min(beats, s.d - k), b = s.b + k;
        if (style === "bossa") { hit(b, "bass", 0.8, { m: root, d: 1.4 }); if (L > 2) { hit(b + 1.5, "bass", 0.6, { m: fifth, d: 0.45 }); hit(b + 2, "bass", 0.76, { m: fifth, d: 1.4 }); hit(b + 3.5, "bass", 0.58, { m: k + L >= s.d ? goal : root, d: 0.45 }); } }
        else if (style === "shuffle") for (let x = 0; x < L; x++) hit(b + x, "bass", 0.78, { m: [root, root + (s.ch.fam === "min" ? 3 : 4), root + 7, root + 9][(x + (Math.floor((b - start) / beats) % 2 ? 0 : 0)) % 4] - (root > 45 ? 12 : 0), d: 0.9 });
        else if (style === "waltz") { hit(b, "bass", 0.8, { m: root, d: L > 2 ? 1.9 : 0.9 }); if (L > 2) hit(b + 2, "bass", 0.62, { m: r() < 0.5 ? fifth : goal + (goal > LO + 1 ? -1 : 1), d: 0.9 }); }
        else if (style === "ballad") { hit(b, "bass", 0.74, { m: root, d: Math.min(L, 2) * 0.96 }); if (L > 2) hit(b + 2, "bass", 0.62, { m: fifth, d: 1.9 }); }
        else { hit(b, "bass", 0.8, { m: root, d: 1.4 }); if (L > 2) { hit(b + 1.5, "bass", 0.6, { m: root, d: 0.45 }); hit(b + 2, "bass", 0.76, { m: root, d: 1.8 }); } }
      }
    });
  }
  if (on("comp")) {
    let v = null; const vs = segs.map((s) => (v = voicing(s.ch, v))), at = (b) => { let i = segs.findIndex((s) => b >= s.b - 0.01 && b < s.b + s.d - 0.01); if (b % 1 > 0.4 && segs[i + 1] && segs[i + 1].b - b < 0.6) i++; return i; }; // синкопа бере вже наступний акорд
    const comp = (b, d, vel) => { const i = at(b); if (i >= 0) hit(b, "comp", vel, { ms: vs[i], d }); };
    if (style === "ballad" || style === "pop") segs.forEach((s, i) => hit(s.b, "comp", 0.4, { ms: vs[i], d: s.d * 0.94 }));
    else bars.forEach((b, i) => { if (style === "waltz") { if (i % 2) comp(b + 1, 0.5, 0.36); else { comp(b + 1, 0.4, 0.38); comp(b + 2, 0.4, 0.32); } } else if (style === "bossa") for (const x of i % 2 ? [0.5, 2, 3.5] : [0, 1.5, 3]) comp(b + x, 0.7, 0.36); else if (style === "shuffle") { comp(b + 1, 0.35, 0.36); comp(b + 3, 0.35, 0.36); } else for (const x of segs.some((s) => Math.abs(s.b - b - 2) < 0.01) ? [0, 2] : r.pick(COMP)) comp(b + x, x % 1 ? 0.9 : 0.45, 0.38); });
  }
  return ev.sort((a, b) => a.b - b.b);
}
/** Супровід до частини партитури зі знаками акордів. */
export function bandFor(score, { from = 0, to = score.bars.length - 1 } = {}, parts) {
  const a = score.bars[from].t, z = score.bars[to].t + score.bars[to].len, segs = score.chg.filter((c) => c.t < z - 1 && c.t + c.d > a + 1).map((c) => ({ b: (c.t - a) / 480, d: c.d / 480, ch: c.ch }));
  return bandEvents(segs, { beats: (score.num * 4) / score.den, total: (z - a) / 480, start: from === 0 && score.pickup ? score.pickup / 480 : 0, style: score.band, frac: score.frac || 0.5, parts });
}

/* ---------- Розбір соло й акомпанементу ---------- */
/** notes: [{midi, b}] у долях від початку; segs: [{b, d, ch}]. */
export function analyzeSolo(notes, segs, { beats = 4, total, blues = null, swing = false } = {}) {
  const ns = notes.filter((n) => n.b > -0.3 && n.b < total).sort((a, b) => a.b - b.b), at = (b) => segs.find((s) => b >= s.b - 0.3 && b < s.b + s.d - 0.3) || segs[segs.length - 1];
  if (ns.length < 4) return { n: ns.length, score: 0, tips: ["Замало нот для розбору. Почни з двох-трьох нот і повторюй їх у різному ритмі."] };
  const strong = ns.filter((n) => { const k = Math.round(n.b); return Math.abs(n.b - k) < 0.22 && mod(k, beats) % 2 === 0 && (beats !== 3 || mod(k, 3) === 0); });
  const inCh = (n) => { const c = at(n.b).ch; return c.pcs.includes(mod(n.midi, 12)); }, share = (a, f) => (a.length ? a.filter(f).length / a.length : null);
  const inside = share(ns, (n) => inCh(n) || scaleOf(at(n.b).ch).includes(mod(n.midi, 12)) || (blues !== null && scaleOf(null, blues).includes(mod(n.midi, 12))));
  const moves = segs.filter((s, i) => i && s.ch.text !== segs[i - 1].ch.text).map((s) => ({ s, n: ns.find((x) => x.b >= s.b - 0.6 && x.b < s.b + 1.1) })).filter((x) => x.n), target = share(moves, ({ s, n }) => [s.ch.third, s.ch.seventh].includes(mod(n.midi, 12)));
  const ph = [[ns[0]]]; for (let i = 1; i < ns.length; i++) (ns[i].b - ns[i - 1].b > 1.3 ? ph[ph.push([]) - 1] : ph[ph.length - 1]).push(ns[i]);
  let quiet = Math.max(0, ns[0].b); for (let i = 1; i < ns.length; i++) quiet += Math.max(0, ns[i].b - ns[i - 1].b - 1); quiet += Math.max(0, total - ns[ns.length - 1].b - 1);
  // мотив: той самий ритм і контур із трьох нот трапляється знову
  const cell = (i) => { const g = (k) => Math.round((ns[k + 1].b - ns[k].b) * 2), d = (k) => Math.sign(ns[k + 1].midi - ns[k].midi); return `${g(i)},${g(i + 1)},${d(i)},${d(i + 1)}`; }, cells = new Map(); for (let i = 0; i + 2 < ns.length; i++) if (ns[i + 2].b - ns[i].b < 3) { const c = cell(i); cells.set(c, (cells.get(c) || 0) + 1); }
  const cn = [...cells.values()].reduce((a, b) => a + b, 0), motif = cn ? [...cells.values()].filter((x) => x > 1).reduce((a, b) => a + b, 0) / cn : 0, ratio = swing ? swingRatio(ns) : null, longest = Math.max(...ph.map((p) => p.length)), st = share(strong, inCh);
  const tips = [];
  if (longest > 18) tips.push("Є фраза без жодного вдиху. Грай два такти, тоді такт мовчи: паузи роблять фрази зрозумілими.");
  if (st !== null && st < 0.5) tips.push("На першу й третю долю частіше став ноти акорду, а решту грай між ними.");
  if (target !== null && moves.length >= 4 && target < 0.3 && tips.length < 2) tips.push("Коли акорд змінюється, спробуй попасти на його терцію або септиму. Увімкни підказку «Терція й септима».");
  if (swing && ratio !== null && ratio < 1.12 && tips.length < 2) tips.push("Вісімки рівні. Першу в парі роби трохи довшою, другу легшою.");
  if (motif < 0.35 && ns.length > 12 && tips.length < 2) tips.push("Мало повторів. Зіграй коротку фразу, повтори її ще раз, а втретє зміни кінець.");
  if (!tips.length) tips.push(st === null || st >= 0.6 ? "Ноти тримаються гармонії, фрази дихають. Наступного разу зменш підказки або зміни тональність." : "Фрази зрозумілі й мають паузи. Далі спробуй починати такт із ноти акорду.");
  const breath = Math.max(0, Math.min(1, (quiet / total) / 0.12)) * (longest > 24 ? 0.6 : 1), score = Math.min(1, 0.4 * (st ?? 0.5) + 0.25 * inside + 0.15 * Math.min(1, (target ?? 0.4) / 0.5) + 0.1 * breath + 0.1 * Math.min(1, motif / 0.5));
  return { n: ns.length, strong: st, inside, target, moves: moves.length, phrases: ph.length, longest, quiet: quiet / total, motif, ratio, score, tips };
}
/** Акомпанемент: чи прозвучали терція й септима кожного акорду вчасно. */
export function analyzeComp(notes, segs) {
  const rows = segs.map((s) => { const ns = notes.filter((n) => n.b >= s.b - 0.6 && n.b < s.b + s.d - 0.45), pcs = new Set(ns.map((n) => mod(n.midi, 12))), g = s.ch.seventh === null ? s.ch.pcs : [s.ch.third, s.ch.seventh], ok = g.every((p) => pcs.has(p)); return { ch: s.ch, bar: s.bar, ok, got: ns.length, wrong: ns.filter((n) => !s.ch.pcs.includes(mod(n.midi, 12)) && !scaleOf(s.ch).includes(mod(n.midi, 12))).length }; });
  const played = rows.filter((x) => x.got).length, ok = rows.filter((x) => x.ok).length, miss = [...new Set(rows.filter((x) => !x.ok).map((x) => x.ch.nice))], score = rows.length ? Math.max(0, ok / rows.length - rows.reduce((a, x) => a + x.wrong, 0) / Math.max(1, notes.length) / 2) : 0;
  return { n: notes.length, chords: rows.length, ok, played, miss, score, tips: !notes.length ? ["Не почув жодного акорду."] : miss.length ? [`Повчи окремо: ${miss.slice(0, 4).join(", ")}. Знайди в кожному терцію й септиму.`] : ["Кожен акорд на місці. Тепер міняй ритм: не обов'язково грати на кожну долю."] };
}

/* ---------- Завдання ---------- */
const nice = (t) => parseChord(t).nice, W = ["C", "F", "G", "D", "A", "Bb", "Eb", "E"];
const build = (t, b) => { const c = parseChord(t), lo = 48 + c.root + (c.root < 5 ? 12 : 0); return { skill: "jazz", b, q: `Натисни ${c.nice}`, answer: c.iv.map((x) => lo + x), anyOct: true, guess: 0.01, sym: t }; };
/** Зібрати акорд за його знаком: рівень 1…8. */
export function symbolItem(lvl, r) {
  const L = Math.max(1, Math.min(8, Math.round(lvl))), k = (n) => r.pick(W.slice(0, n));
  return build({ 1: () => k(3), 2: () => r.pick(["Dm", "Am", "Em", "Cm", "Gm", "D", "A"]), 3: () => k(5) + "7", 4: () => k(5) + r.pick(["m7", "maj7", "7"]), 5: () => k(8) + r.pick(["m7", "maj7", "7", "6"]), 6: () => r.pick(["Bm7b5", "Em7b5", "Dm7b5", "Bdim7", "Cdim7", "Cm6", "F#m7b5"]), 7: () => k(6) + r.pick(["9", "m9", "maj9"]), 8: () => k(8) + r.pick(["7b9", "13", "7alt"]) }[L](), L);
}
const EAR = { 2: ["maj", "min", "dom7"], 3: ["dom7", "maj7", "min7"], 5: ["dom7", "maj7", "min7", "m7b5"], 7: ["dom7", "dom7b9", "alt", "dim7", "m7b5"] }, EN = { maj: "Мажор", min: "Мінор", dom7: "7, напружений", maj7: "maj7, м'який", min7: "m7, теплий", m7b5: "m7♭5, хиткий", dom7b9: "7♭9", alt: "7alt", dim7: "dim7" };
const PROG = { "ii–V–I": [[2, "m7"], [7, "7"], [0, "maj7"]], "I–vi–ii–V": [[0, "maj7"], [9, "m7"], [2, "m7"], [7, "7"]], "Блюз: I–IV–I": [[0, "7"], [5, "7"], [0, "7"]], "Мінорний ii–V–i": [[2, "m7b5"], [7, "7b9"], [0, "m6"]] };
export function jazzEarItem(lvl, r) {
  const L = Math.max(1, Math.min(8, Math.round(lvl))), base = r.int(55, 63);
  if (L === 1) { const sw = r() < 0.5; return { skill: "jazz", b: L, q: "Свінг чи рівні вісімки?", opts: ["Свінг", "Рівні"], right: sw ? 0 : 1, feel: sw ? 0.66 : 0.5, guess: 0.5 }; }
  if (L === 4 || L === 6 || L === 8) { const names = Object.keys(PROG).slice(0, L === 4 ? 3 : 4), a = r.pick(names); let v = null; const seq = PROG[a].map(([d, s]) => { const p = spell(base + d, -2), c = parseChord(STEPS[p.step] + ({ 1: "#", "-1": "b" }[p.alter] || "") + s); v = voicing(c, v, 55, 74); return [near(c.root, 43, 36, 50), ...v]; }); return { skill: "jazz", b: L, q: "Який це хід?", seq, gap: 1, opts: names, right: names.indexOf(a), guess: 1 / names.length }; }
  const set = EAR[L], a = r.pick(set); return { skill: "jazz", b: L, q: "Який це акорд?", seq: [CHORDS[a].pcs.map((x) => base + x)], opts: set.map((x) => EN[x]), right: set.indexOf(a), guess: 1 / set.length };
}
/** Завдання для діагностики: слух, знаки акордів, гармонічні ходи. */
export function jazzItem(lvl, r) {
  const L = Math.max(1, Math.min(8, Math.round(lvl)));
  if (L === 1 || L === 4) return { ...jazzEarItem(L === 4 ? 3 : 1, r), b: L };
  if (L === 6 || L === 8) {
    const key = r.pick(["C", "F", "Bb", "G", "Eb"]), t = semisTo(key), f = parseKey(key).fifths, mv = (x) => moveChords(x, t, f), ask = (q, right, wrong) => { const o = r.shuffle([right, ...wrong]); return { skill: "jazz", b: L, q, opts: o.map(nice), right: o.indexOf(right), guess: 0.25 }; };
    return L === 6 ? ask(`Який акорд пропущено: ${nice(mv("Dm7"))}, …, ${nice(mv("Cmaj7"))}?`, mv("G7"), [mv("A7"), mv("F7"), mv("Em7")]) : ask(`Чим замінити ${nice(mv("G7"))} через тритон?`, moveChords("Db7", t, Math.min(f, -1)), [mv("D7"), mv("Bb7"), mv("E7")]);
  }
  return { ...symbolItem({ 2: 1, 3: 3, 5: 5, 7: 7 }[L], r), b: L };
}
export { INTERVALS };
