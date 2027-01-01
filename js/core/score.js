// Текстовий запис нот → структура, з якою працюють нотний стан, програвач і оцінювання.
//
//   "E4q:3 E F G | G F E D"    нота, октава, тривалість, :палець. Октава й тривалість «липнуть».
//   "[C3 E3 G3]w"              акорд;  "rq" пауза;  "~" після ноти: ліга до наступної такої ж.
//   тривалості: w h q e s x, крапка «.», тріоль «t»

import { parsePitch, parseKey, spell, mod } from "./theory.js";
import { parseChanges, swingFrac } from "./jazz.js";

export const Q = 480;
export const BASE = { w: 1920, h: 960, q: 480, e: 240, s: 120, x: 60 };

export function durTicks(d) {
  let t = BASE[d.base];
  if (d.dots) t *= d.dots === 2 ? 1.75 : 1.5;
  if (d.trip) t = (t * 2) / 3;
  return t;
}
/** Найближчий запис тривалості (для імпорту й генератора). */
export function ticksToDur(ticks) {
  let best = null;
  for (const base of Object.keys(BASE)) for (const [dots, trip] of [[0, 0], [1, 0], [0, 1]]) {
    const d = { base, dots, trip }, err = Math.abs(durTicks(d) - ticks) + (trip ? 1 : 0);
    if (!best || err < best.err) best = { ...d, err };
  }
  delete best.err;
  return best;
}

const TOKEN = /\[([^\]]+)\]([whqesx])?(\.{0,2})(t)?(~)?|(r|[A-G](?:##|#|bb|b|n)?-?\d?)([whqesx])?(\.{0,2})(t)?(?::(\d))?(~)?|(\|)/g;

function parseHand(src, hand, barLen, pickup) {
  const evs = [], barStarts = [0];
  let t = 0, oct = hand === "R" ? 4 : 3, dur = { base: "q", dots: 0, trip: 0 };
  const note = (s) => {
    const m = /^([A-G](?:##|#|bb|b|n)?)(-?\d)?(?::(\d))?$/.exec(s);
    if (!m) throw new Error(`Незрозуміло: ${s}`);
    if (m[2] !== undefined) oct = Number(m[2]);
    return { ...parsePitch(m[1] + oct), finger: m[3] ? Number(m[3]) : 0 };
  };
  const rest = src.replace(TOKEN, "").trim();
  if (rest) throw new Error(`Зайве в нотах: «${rest}»`);
  for (const m of src.matchAll(TOKEN)) {
    if (m[12]) { barStarts.push(t); continue; }
    const isCh = m[1] !== undefined, L = isCh ? m[2] : m[7], dots = (isCh ? m[3] : m[8]).length, tr = isCh ? m[4] : m[9];
    if (L) dur = { base: L, dots, trip: tr ? 1 : 0 };
    else if (dots || tr) dur = { ...dur, dots, trip: tr ? 1 : 0 };
    const d = durTicks(dur);
    let notes = [];
    if (isCh) notes = m[1].trim().split(/\s+/).map(note);
    else if (m[6] !== "r") notes = [note(m[6] + (m[10] ? ":" + m[10] : ""))];
    const tie = !!(isCh ? m[5] : m[11]);
    evs.push({ t, d, hand, dur: { ...dur }, notes, rest: !notes.length, tie });
    t += d;
  }
  // перевірка повноти тактів
  const ends = [...barStarts.slice(1), t];
  ends.forEach((e, i) => {
    const want = i === 0 && pickup ? pickup : barLen, got = e - barStarts[i];
    const last = i === ends.length - 1;
    if (Math.abs(got - want) > 1 && !(last && (got === 0 || (pickup && Math.abs(got + pickup - barLen) < 1))))
      throw new Error(`Такт ${i + 1} (${hand}): ${got / Q} чвертей замість ${want / Q}`);
  });
  return { evs, total: t };
}

/** def: {id,title,key,time:"4/4",tempo,pickup(чверті),R,L,...} */
export function parseScore(def) {
  const [num, den] = (def.time || "4/4").split("/").map(Number);
  const barLen = (Q * 4 * num) / den, pickup = (def.pickup || 0) * Q;
  const hands = {}; let total = 0;
  for (const h of ["R", "L"]) {
    if (!def[h]) { hands[h] = []; continue; }
    const r = parseHand(def[h], h, barLen, pickup);
    hands[h] = r.evs; total = Math.max(total, r.total);
  }
  return finish({ ...def, num, den, barLen, pickup, hands, total });
}

/** Доповнює партитуру тактами, посиланнями й списком «що натиснути». */
export function finish(s) {
  s.keySig = parseKey(s.key || "C");
  s.tempo = s.tempo || 80;
  s.bars = [];
  for (let t = 0, i = 0; t < s.total - 1; i++) {
    const len = i === 0 && s.pickup ? s.pickup : s.barLen;
    s.bars.push({ i, t, len: Math.min(len, s.total - t) }); t += len;
  }
  const barAt = (t) => { let b = 0; for (const x of s.bars) if (x.t <= t + 0.5) b = x.i; return b; };
  const map = new Map();
  for (const h of ["R", "L"]) {
    let held = new Set();
    s.hands[h].forEach((ev, i) => {
      ev.i = i; ev.bar = barAt(ev.t);
      const next = new Set();
      ev.notes.forEach((n, k) => {
        n.ref = `${h}${i}-${k}`; n.hand = h; n.cont = held.has(n.midi);
        if (ev.tie) next.add(n.midi);
        if (n.cont) return;
        const key = Math.round(ev.t);
        if (!map.has(key)) map.set(key, { t: ev.t, bar: ev.bar, notes: [] });
        // повна довжина разом із залігованими продовженнями
        let d = ev.d, j = i, tied = ev.tie;
        while (tied && s.hands[h][j + 1]) { j++; const e2 = s.hands[h][j]; if (!e2.notes.some((x) => x.midi === n.midi)) break; d += e2.d; tied = e2.tie; }
        map.get(key).notes.push({ midi: n.midi, hand: h, ref: n.ref, d, finger: n.finger });
      });
      held = next;
    });
  }
  s.steps = [...map.values()].sort((a, b) => a.t - b.t);
  s.steps.forEach((st, i) => { st.i = i; });
  if (s.chords) s.chg = parseChanges(s.chords, s.bars);
  if (s.swing) { // у нотах рівні вісімки, звучить довга й коротка: зсуваємо лише час гри
    s.frac = swingFrac(s.tempo); const sw = (t) => (Math.abs(mod(t - s.pickup, Q) - Q / 2) < 1 ? t + (s.frac - 0.5) * Q : t);
    for (const st of s.steps) { const t = sw(st.t); for (const n of st.notes) n.d = sw(st.t + n.d) - t; st.t = t; }
  }
  const all = s.steps.flatMap((x) => x.notes.map((n) => n.midi));
  s.lo = Math.min(...all); s.hi = Math.max(...all);
  s.usesR = s.hands.R.some((e) => !e.rest); s.usesL = s.hands.L.some((e) => !e.rest);
  return s;
}

/** Номер такту, як у нотах: неповний такт на початку не рахується. */
export const barNo = (s, b) => Math.max(1, b + (s.pickup ? 0 : 1));

/** Клавіатури, на яких бракує крайніх клавіш: найнижча й найвища нота. */
export const KEYS = { 61: [36, 96], 76: [28, 103], 88: [21, 108] };
const fits = new WeakMap();
/** Ноти, яких на інструменті немає, переносимо на октаву ближче. */
export function fitKeys(s, keys) {
  const [lo, hi] = KEYS[keys] || KEYS[88]; if (s.lo >= lo && s.hi <= hi) return s;
  const m = fits.get(s) || {}; fits.set(s, m); if (m[keys]) return m[keys]; let moved = 0;
  const one = (n) => { let d = 0; while (n.midi + d * 12 < lo) d++; while (n.midi + d * 12 > hi) d--; if (d) moved++; return { ...n, midi: n.midi + d * 12, oct: n.oct + d }; };
  const hand = (l) => l.map((e) => { const seen = new Set(); return { ...e, notes: e.notes.map(one).filter((n) => !seen.has(n.midi) && seen.add(n.midi)).sort((a, b) => a.midi - b.midi) }; });
  const out = finish({ ...s, hands: { R: hand(s.hands.R), L: hand(s.hands.L) } }); out.moved = moved; return (m[keys] = out);
}

/** Що грати: одна рука чи обидві, певні такти. */
export function select(score, { hand = "both", from = 0, to = score.bars.length - 1, tail = false } = {}) {
  const t0 = score.bars[from].t, end = score.bars[to].t + score.bars[to].len;
  const steps = [];
  for (const st of score.steps) {
    const inside = st.t >= t0 - 1 && st.t < end - 1;
    const isTail = tail && !inside && Math.abs(st.t - end) < 1;
    if (!inside && !isTail) continue;
    const seen = new Set(), notes = st.notes.filter((n) => hand === "both" ? !seen.has(n.midi) && seen.add(n.midi) : n.hand === hand); // одна клавіша на дві руки: грати її раз
    if (notes.length) steps.push({ ...st, notes, tail: isTail });
  }
  return { steps, t0, end, from, to, hand };
}

/** Зібрати партитуру з «сирих» нот (імпорт MIDI/MusicXML): [{t,d,midi,hand,p?,finger?}] у тіках. */
export function fromNotes(meta, raw) {
  const [num, den] = (meta.time || "4/4").split("/").map(Number);
  const barLen = (Q * 4 * num) / den, pickup = (meta.pickup || 0) * Q;
  const fifths = parseKey(meta.key || "C").fifths;
  const end = Math.max(...raw.map((n) => n.t + n.d));
  const nb = Math.ceil((end - pickup) / barLen - 0.01) + (pickup ? 1 : 0);
  const total = pickup ? pickup + (nb - 1) * barLen : nb * barLen;
  const hands = { R: [], L: [] };
  for (const h of ["R", "L"]) {
    const ns = raw.filter((n) => n.hand === h);
    if (!ns.length) continue;
    const on = new Map();
    for (const n of ns) { const k = Math.round(n.t); if (!on.has(k)) on.set(k, []); if (!on.get(k).some((x) => x.midi === n.midi)) on.get(k).push(n); }
    const times = [...on.keys()].sort((a, b) => a - b);
    const barEnd = (t) => (pickup && t < pickup - 0.5 ? pickup : pickup + (Math.floor((t - pickup + 0.5) / barLen) + 1) * barLen);
    const fillRest = (a, b) => { for (let t = a; t < b - 1;) { const stop = Math.min(b, barEnd(t)); for (const d of split(stop - t)) { hands[h].push({ t, d: durTicks(d), dur: d, hand: h, notes: [], rest: true, tie: false }); t += durTicks(d); } t = Math.max(t, stop); } }; // залишок, коротший за найдрібнішу паузу, пропускаємо
    let cur = 0;
    times.forEach((t, i) => {
      if (t > cur + 1) fillRest(cur, t);
      const grp = on.get(t).sort((a, b) => a.midi - b.midi), next = times[i + 1] ?? total;
      const len = Math.min(Math.max(...grp.map((n) => n.d)), next - t);
      let tt = t; const stopAll = t + Math.max(len, 40);
      while (tt < stopAll - 1) {
        const stop = Math.min(stopAll, barEnd(tt)), parts = split(stop - tt);
        parts.forEach((d) => {
          const dt = durTicks(d); const more = tt + dt < stopAll - 1;
          hands[h].push({ t: tt, d: dt, dur: d, hand: h, rest: false, tie: more, notes: grp.map((n) => ({ ...(n.p || spell(n.midi, fifths)), midi: n.midi, finger: tt === t ? n.finger || 0 : 0 })) });
          tt += dt;
        });
        if (!parts.length) break;
      }
      cur = tt;
    });
    if (cur < total - 1) fillRest(cur, total);
  }
  return finish({ ...meta, num, den, barLen, pickup, hands, total });
}
/** Розкласти довжину на звичні тривалості. */
export function split(ticks) {
  const out = []; let left = Math.round(ticks);
  const opts = [[1920], [1440, 1], [960], [720, 1], [480], [360, 1], [320, 0, 1], [240], [160, 0, 1], [120], [80, 0, 1], [60], [40, 0, 1]];
  const names = { 1920: "w", 1440: "h", 960: "h", 720: "q", 480: "q", 360: "e", 320: "q", 240: "e", 160: "e", 120: "s", 80: "s", 60: "x", 40: "x" };
  while (left >= 39) {
    const o = opts.find(([v, dot, tr]) => v <= left + 1 && (!tr || Math.abs(left - v) < 2 || mod(left, 160) < 2 && mod(left, 60) > 1)) || [60];
    out.push({ base: names[o[0]], dots: o[1] ? 1 : 0, trip: o[2] ? 1 : 0 }); left -= o[0];
  }
  return out;
}
