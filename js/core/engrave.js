// Нотний стан у SVG. Повертає рядок розмітки та координати, щоб підсвічувати ноти й вести курсор.

import { diatonic, keyAlter } from "./theory.js";
import { Q } from "./score.js";

const G = { treble: "\uE050", bass: "\uE062", w: "\uE0A2", h: "\uE0A3", b: "\uE0A4", flagU8: "\uE240", flagD8: "\uE241", flagU16: "\uE242", flagD16: "\uE243", flat: "\uE260", nat: "\uE261", sharp: "\uE262", dsharp: "\uE263", dflat: "\uE264", rw: "\uE4E3", rh: "\uE4E4", rq: "\uE4E5", re: "\uE4E6", rs: "\uE4E7" };
const ACC = { 1: G.sharp, "-1": G.flat, 0: G.nat, 2: G.dsharp, "-2": G.dflat };
const S = 10;                      // відстань між лінійками
const TOP = { R: 38, L: 26 };      // діатонічний номер верхньої лінійки: F5 і A3
const f1 = (x) => Math.round(x * 10) / 10;

export function engrave(score, { width = 900, scale = 1, hand = "both", from = 0, to = score.bars.length - 1, fingers = true, title = "" } = {}) {
  const W = width / scale;
  const hands = [score.usesR && hand !== "L" ? "R" : null, score.usesL && hand !== "R" ? "L" : null].filter(Boolean);
  if (!hands.length) hands.push("R");
  const fifths = score.keySig.fifths;
  const headW = 42 + (fifths ? Math.abs(fifths) * 10 + 5 : 0), timeW = 28, pad = 14;

  // Вертикальні запаси залежать від найвищих і найнижчих нот
  const ext = {};
  for (const h of hands) {
    let hi = TOP[h], lo = TOP[h] - 8;
    for (const ev of score.hands[h]) if (ev.bar >= from && ev.bar <= to) for (const n of ev.notes) { const d = diatonic(n); hi = Math.max(hi, d); lo = Math.min(lo, d); }
    ext[h] = { up: (hi - TOP[h]) * S / 2 + (h === "R" && fingers ? 50 : 34), down: (TOP[h] - 8 - lo) * S / 2 + (h === "L" && fingers ? 52 : 34) };
  }
  if (score.chg) ext[hands[0]].up += 21; // рядок для знаків акордів
  const chW = (c) => c.ch.nice.length * 9.2 + 9;
  const yTop = {}; let y = 0;
  hands.forEach((h, i) => { y += i ? Math.max(ext[hands[0]].down, 20) + Math.max(ext[h].up - 14, 20) : ext[h].up; yTop[h] = y; y += 4 * S; });
  const sysH = y + ext[hands[hands.length - 1]].down;

  // Ширини тактів
  const bars = [];
  for (let b = from; b <= to; b++) {
    const bar = score.bars[b], ticks = new Map();
    for (const h of hands) { const st = {}; for (const ev of score.hands[h]) if (ev.bar === b) { // бекар після дієза в тому самому такті теж потребує місця
      let acc = 0; for (const n of ev.notes) { const d = diatonic(n); if ((st[d] ?? keyAlter(n.step, fifths)) !== n.alter && !n.cont) { acc = 12.5; st[d] = n.alter; } }
      ticks.set(Math.round(ev.t), Math.max(ticks.get(Math.round(ev.t)) || 0, acc));
    } }
    const here = (score.chg || []).filter((c) => c.bar === b); for (const c of here) ticks.set(Math.round(c.t), ticks.get(Math.round(c.t)) || 0);
    const ts = [...ticks.keys()].sort((a, c) => a - c); let x = 0, chEnd = 0; const rel = {};
    ts.forEach((t, i) => { x += ticks.get(t); const c = here.find((q) => Math.round(q.t) === t); if (c) { x = Math.max(x, chEnd); chEnd = x + chW(c); } rel[t] = x; const gap = (ts[i + 1] ?? bar.t + bar.len) - t; x += Math.max(15, 27 * (gap / Q) ** 0.62); });
    bars.push({ b, w: Math.max(x + 16, chEnd + 8), rel, bar });
  }
  // Рядки
  const systems = []; let row = [], used = 0;
  for (const br of bars) {
    const head = headW + (systems.length ? 0 : timeW);
    if (row.length && used + br.w > W - head - pad) { systems.push(row); row = []; used = 0; }
    row.push(br); used += br.w;
  }
  systems.push(row);

  const out = [], pos = {}, stepX = {}, sysY = [];
  const glyph = (g, x, yy, cls = "") => `<text class="mus ${cls}" x="${f1(x)}" y="${f1(yy)}">${g}</text>`;
  const yOf = (h, d, oy) => oy + yTop[h] + ((TOP[h] - d) * S) / 2;
  const GAP = 14; let oy = 0;
  const ledger = (x, yy, hw) => `<path class="ln lg" d="M${f1(x - 4)} ${f1(yy)}h${f1(hw + 8)}"/>`;

  systems.forEach((sys, si) => {
    sysY.push({ y: oy, h: sysH, from: sys[0].b, to: sys[sys.length - 1].b });
    const head = headW + (si ? 0 : timeW), sum = sys.reduce((a, b) => a + b.w, 0), avail = W - head - pad;
    const last = si === systems.length - 1;
    const k = last && sum < avail * 0.72 ? Math.min(1.35, avail / sum) : avail / sum;
    const xEnd = head + sum * k;
    for (const h of hands) {
      for (let i = 0; i < 5; i++) out.push(`<path class="ln" d="M4 ${f1(oy + yTop[h] + i * S)}H${f1(xEnd)}"/>`);
      out.push(glyph(h === "R" ? G.treble : G.bass, 10, oy + yTop[h] + (h === "R" ? 3 : 1) * S));
      const order = fifths > 0 ? [38, 35, 39, 36, 33, 37, 34] : [34, 37, 33, 36, 32, 35, 31];
      for (let i = 0; i < Math.abs(fifths); i++) out.push(glyph(fifths > 0 ? G.sharp : G.flat, 40 + i * 10, yOf(h, order[i] - (h === "L" ? 14 : 0), oy), "acc"));
      if (!si) { const dg = (n) => [...String(n)].map((c) => String.fromCodePoint(0xe080 + Number(c))).join(""); out.push(glyph(dg(score.num), headW + 2, oy + yTop[h] + S), glyph(dg(score.den), headW + 2, oy + yTop[h] + 3 * S)); }
    }
    if (!si && score.swing) out.push(`<text class="swg" x="4" y="${f1(oy + 14)}">Свінг</text>`);
    const y0 = oy + yTop[hands[0]], y1 = oy + yTop[hands[hands.length - 1]] + 4 * S;
    if (hands.length > 1) out.push(`<path class="brace" d="M4 ${f1(y0)}V${f1(y1)}"/>`);
    let bx = head;
    for (const br of sys) {
      const inner = br.w * k, x0 = bx + 6;
      const X = (t) => x0 + (br.rel[Math.round(t)] ?? 0) * ((inner - 10) / (br.w - 10)) + 4;
      out.push(`<rect class="mbar" data-bar="${br.b}" x="${f1(bx)}" y="${f1(y0 - 16)}" width="${f1(inner)}" height="${f1(y1 - y0 + 32)}"/>`);
      for (const c of score.chg || []) if (c.bar === br.b) out.push(`<text class="chs" x="${f1(X(c.t))}" y="${f1(oy + 16)}">${c.ch.nice}</text>`);
      for (const h of hands) drawBar(h, br, X, bx, inner);
      bx += inner;
      const final = br.b === score.bars.length - 1;
      out.push(`<path class="ln bl" d="M${f1(bx - (final ? 5 : 0))} ${f1(y0)}V${f1(y1)}"/>`);
      if (final) out.push(`<path class="fin" d="M${f1(bx - 1)} ${f1(y0)}V${f1(y1)}"/>`);
      if (br.b === sys[0].b && br.b > 0) out.push(`<text class="bnum" x="4" y="${f1(y0 - 8)}">${br.b + (score.pickup ? 0 : 1)}</text>`);
    }
    oy += sysH + GAP;

    function drawBar(h, br, X, bx0, inner) {
      const evs = score.hands[h].filter((e) => e.bar === br.b), state = {};
      if (evs.length && evs.every((e) => e.rest)) { out.push(glyph(G.rw, bx0 + inner / 2 - 6, oy + yTop[h] + S, "rest")); evs.forEach((e) => { stepX[Math.round(e.t)] ??= { x: X(e.t), s: si }; }); return; }
      const mid = TOP[h] - 4, groups = beams(evs, score);
      const drawn = new Map();
      for (const ev of evs) {
        const x = X(ev.t); stepX[Math.round(ev.t)] ??= { x, s: si };
        if (ev.rest) {
          const g = { w: G.rw, h: G.rh, q: G.rq, e: G.re, s: G.rs, x: G.rs }[ev.dur.base];
          out.push(glyph(g, x, oy + yTop[h] + (ev.dur.base === "w" ? 1 : 2) * S, "rest"));
          if (ev.dur.dots) out.push(`<circle class="dot" cx="${f1(x + 15)}" cy="${f1(oy + yTop[h] + 1.5 * S)}" r="1.9"/>`);
          continue;
        }
        const ds = ev.notes.map(diatonic), hiD = Math.max(...ds), loD = Math.min(...ds);
        drawn.set(ev, { x, hiD, loD, up: hiD - mid + (loD - mid) < 0 });
      }
      for (const g of groups) { // спільний напрям штилів у групі
        const inf = g.map((e) => drawn.get(e)), far = Math.max(...inf.map((i) => i.hiD - mid)) < Math.max(...inf.map((i) => mid - i.loD));
        inf.forEach((i) => { i.up = far; i.beamed = true; });
        const up = far, xs = inf.map((i) => i.x + (up ? 11.4 : 0.6));
        const tips = inf.map((i) => yOf(h, up ? i.hiD : i.loD, oy) + (up ? -33 : 33));
        let a = tips[0], b = tips[tips.length - 1]; const sl = Math.max(-10, Math.min(10, b - a)); b = a + sl;
        const at = (x) => a + ((b - a) * (x - xs[0])) / (xs[xs.length - 1] - xs[0] || 1);
        const shift = up ? Math.min(...tips.map((t, i) => t - at(xs[i]))) : Math.max(...tips.map((t, i) => t - at(xs[i])));
        inf.forEach((i, n) => { i.tip = at(xs[n]) + shift; });
        const bar = (xa, xb, lvl) => { const o = lvl * 7.5 * (up ? 1 : -1), th = up ? 5 : -5; out.push(`<path class="beam" d="M${f1(xa)} ${f1(at(xa) + shift + o)}L${f1(xb)} ${f1(at(xb) + shift + o)}V${f1(at(xb) + shift + o + th)}L${f1(xa)} ${f1(at(xa) + shift + o + th)}Z"/>`); };
        bar(xs[0] - 0.6, xs[xs.length - 1] + 0.6, 0);
        for (let i = 0; i < g.length; i++) if (g[i].dur.base === "s" || g[i].dur.base === "x") {
          if (g[i + 1] && /[sx]/.test(g[i + 1].dur.base)) bar(xs[i] - 0.6, xs[i + 1] + 0.6, 1);
          else if (!(g[i - 1] && /[sx]/.test(g[i - 1].dur.base))) bar(i ? xs[i] - 7 : xs[i], i ? xs[i] : xs[i] + 7, 1);
        }
        if (g[0].dur.trip) out.push(`<text class="trip" x="${f1((xs[0] + xs[xs.length - 1]) / 2)}" y="${f1((a + b) / 2 + shift + (up ? -5 : 13))}">3</text>`);
      }
      for (const [ev, inf] of drawn) {
        const { x, hiD, loD, up } = inf, base = ev.dur.base;
        const head = base === "w" ? G.w : base === "h" ? G.h : G.b, hw = base === "w" ? 16.9 : 11.8;
        const sorted = ev.notes.map((n) => ({ n, d: diatonic(n) })).sort((a, b) => (up ? a.d - b.d : b.d - a.d));
        let prev = null, accCol = 0;
        for (const it of sorted) {
          const { n, d } = it, yy = yOf(h, d, oy);
          const sh = prev && Math.abs(prev.d - d) === 1 && !prev.sh ? (up ? hw - 1 : -hw + 1) : 0; it.sh = sh; prev = it;
          for (let l = TOP[h] + 2; l <= d; l += 2) out.push(ledger(x, yOf(h, l, oy), hw));
          for (let l = TOP[h] - 10; l >= d; l -= 2) out.push(ledger(x, yOf(h, l, oy), hw));
          const cur = state[d] ?? keyAlter(n.step, fifths); let acc = "";
          if (cur !== n.alter && !n.cont) { acc = glyph(ACC[n.alter], x - 12 - accCol * 10, yy, "acc"); accCol++; state[d] = n.alter; }
          out.push(`<g class="note h${h}${n.cont ? " cont" : ""}" data-ref="${n.ref}">${acc}${glyph(head, x + sh, yy, "head")}${ev.dur.dots ? `<circle class="dot" cx="${f1(x + hw + 6)}" cy="${f1(yy - (d % 2 === TOP[h] % 2 ? 5 : 0))}" r="1.9"/>` : ""}</g>`);
          pos[n.ref] = { x: x + sh + hw / 2, y: yy, s: si };
          if (n.cont) tieArc(h, ev, n, x, yy, up, bx0);
        }
        if (base !== "w") {
          const sx = up ? x + 11.2 : x + 0.6, yA = yOf(h, up ? loD : hiD, oy) + (up ? -1.7 : 1.7);
          let tip = inf.beamed ? inf.tip : yOf(h, up ? hiD : loD, oy) + (up ? -35 : 35);
          if (!inf.beamed) { const m = yOf(h, mid, oy); if (up && tip > m) tip = m; if (!up && tip < m) tip = m; }
          inf.end = tip;
          out.push(`<path class="stem" d="M${f1(sx)} ${f1(yA)}V${f1(tip)}"/>`);
          if (!inf.beamed && /[esx]/.test(base)) out.push(glyph(up ? (base === "e" ? G.flagU8 : G.flagU16) : base === "e" ? G.flagD8 : G.flagD16, sx - 0.6, tip, "flag"));
        }
        const dotUp = score.art === "sta" && !up, dotDn = score.art === "sta" && up;
        if (score.art === "sta") { const d = up ? loD : hiD, on = (d - TOP[h]) % 2 === 0, yy = yOf(h, d, oy) + (up ? 1 : -1) * (on ? 15 : 11); out.push(`<circle class="dot" cx="${f1(x + hw / 2)}" cy="${f1(yy)}" r="2"/>`); }
        if (fingers) {
          const fs = ev.notes.filter((n) => n.finger).map((n) => n.finger);
          if (fs.length) {
            const above = h === "R";
            fs.sort((a, b) => (above ? b - a : a - b));
            const topY = above ? Math.min(yOf(h, hiD, oy) - (dotUp ? 22 : 11), up && inf.end !== undefined ? inf.end - 8 : 1e9, oy + yTop[h] - 7) : Math.max(yOf(h, loD, oy) + (dotDn ? 30 : 18), !up && inf.end !== undefined ? inf.end + 15 : -1e9, oy + yTop[h] + 4 * S + 15);
            fs.forEach((f, i) => out.push(`<text class="fing" x="${f1(x + hw / 2)}" y="${f1(topY + (above ? -1 : 1) * i * 11)}">${f}</text>`));
          }
        }
      }
    }
    function tieArc(h, ev, n, x, yy, up, bx0) {
      const prevEv = score.hands[h][ev.i - 1], pn = prevEv && prevEv.notes.find((q) => q.midi === n.midi), pp = pn && pos[pn.ref];
      const same = pp && pp.s === si, xa = same ? pp.x + 6 : bx0 - 4, xb = x - 1, dy = up ? 8 : -8;
      out.push(`<path class="tie" d="M${f1(xa)} ${f1(yy + dy * 0.7)}Q${f1((xa + xb) / 2)} ${f1(yy + dy * 2.2)} ${f1(xb)} ${f1(yy + dy * 0.7)}"/>`);
    }
  });
  const H = oy - GAP;
  const svg = `<svg class="score" viewBox="0 0 ${f1(W)} ${f1(H)}" width="${f1(W * scale)}" height="${f1(H * scale)}" role="img" aria-label="${title || score.title || "Ноти"}"><rect class="cursor" x="-50" y="0" width="24" height="${f1(sysH)}" rx="6"/>${out.join("")}</svg>`;
  return { svg, pos, stepX, systems: sysY, scale, H: H * scale, need: Math.max(...bars.map((b) => b.w)) + headW + timeW + pad, wide: bars.reduce((a, b) => a + b.w, 0) + headW + timeW + pad + 1 };
}

/** Групи нот під спільним ребром: у межах долі. */
export function beams(evs, score) {
  const unit = score.den === 8 && score.num % 3 === 0 ? Q * 1.5 : Q, groups = []; let cur = [], beat = -1;
  const flush = () => { if (cur.length > 1) groups.push(cur); cur = []; };
  for (const ev of evs) {
    const bt = Math.floor((ev.t - score.bars[ev.bar].t + (ev.bar === 0 && score.pickup ? score.barLen - score.pickup : 0) + 0.5) / unit);
    if (ev.rest || !/[esx]/.test(ev.dur.base)) { flush(); continue; }
    if (bt !== beat) flush();
    beat = bt; cur.push(ev);
  }
  flush();
  return groups;
}
