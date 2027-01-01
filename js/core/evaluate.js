// Порівняння гри з нотами. Два режими: «чекаю на тебе» і «у темпі».

import { Q } from "./score.js";
import { balanceTip } from "./touch.js";

const median = (a) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Режим очікування: рухаємось далі лише після правильних нот. */
export class WaitMatcher {
  constructor(steps) { this.steps = steps; this.i = 0; this.hit = new Set(); this.log = steps.map((s) => ({ bar: s.bar, wrong: [], ms: 0 })); this.t0 = null; }
  get done() { return this.i >= this.steps.length; }
  get expected() { return this.done ? [] : this.steps[this.i].notes.filter((n) => !this.hit.has(n.midi)); }
  /** Повертає {kind:"hit"|"step"|"done"|"octave"|"wrong"|"dup"} */
  on(midi, time = 0) {
    if (this.done) return { kind: "after" };
    const st = this.steps[this.i], n = st.notes.find((x) => x.midi === midi);
    if (this.t0 === null) this.t0 = time;
    if (!n) {
      if (this.i && this.hit.size === 0 && this.steps[this.i - 1].notes.some((x) => x.midi === midi) && time - this.t0 < 0.12) return { kind: "dup" };
      this.log[this.i].wrong.push(midi);
      return { kind: st.notes.some((x) => (x.midi - midi) % 12 === 0) ? "octave" : "wrong", midi };
    }
    if (this.hit.has(midi)) return { kind: "dup" };
    this.hit.add(midi);
    if (this.hit.size < new Set(st.notes.map((x) => x.midi)).size) return { kind: "hit", note: n };
    this.log[this.i].ms = (time - this.t0) * 1000; this.t0 = time; this.hit = new Set(); this.i++;
    return { kind: this.done ? "done" : "step", note: n, step: st };
  }
  report() {
    const bars = new Map(); let wrong = 0, clean = 0;
    this.log.slice(0, this.i).forEach((l) => { const b = bars.get(l.bar) || { bar: l.bar, n: 0, bad: 0 }; b.n++; if (l.wrong.length) b.bad++; else clean++; wrong += l.wrong.length; bars.set(l.bar, b); });
    const n = this.i || 1;
    return { mode: "wait", total: this.i, wrong, pitch: clean / n, rhythm: null, score: clean / n, bars: [...bars.values()], complete: this.done };
  }
}

/**
 * Гра в темпі. Час у секундах від першої долі уривка.
 * offs: [{midi,t}] відпускання (є для MIDI та екрана, немає для мікрофона).
 */
export function judge(sel, played, { bpm, offs = null, debias = false, window: win } = {}) {
  const sec = (ticks) => (ticks / Q) * (60 / bpm), beat = 60 / bpm;
  const W = win || clamp(beat * 0.45, 0.16, 0.42), tol = clamp(beat * 0.13, 0.06, 0.12);
  const exp = sel.steps.filter((s) => !s.tail).flatMap((s) => s.notes.map((n) => ({ ...n, bar: s.bar, at: sec(s.t - sel.t0), step: s.i, state: "missed" })));
  const ps = played.map((p) => ({ ...p })).sort((a, b) => a.t - b.t);
  // пари «зіграна нота ↔ нота в тексті»: найближчі першими
  const pairs = [];
  ps.forEach((p, i) => exp.forEach((e, j) => { if (e.midi === p.midi && Math.abs(p.t - e.at) <= W) pairs.push([Math.abs(p.t - e.at), i, j]); }));
  pairs.sort((a, b) => a[0] - b[0]);
  for (const [, i, j] of pairs) if (!ps[i].m && exp[j].state === "missed") { ps[i].m = exp[j]; exp[j].state = "ok"; exp[j].dt = ps[i].t - exp[j].at; exp[j].pt = ps[i].t; exp[j].vel = ps[i].vel; }
  const hit = exp.filter((e) => e.state === "ok"), bias = median(hit.map((e) => e.dt));
  const corr = debias ? clamp(bias, -0.2, 0.2) : 0;
  for (const e of hit) { e.dt -= corr; if (e.dt < -tol) e.state = "early"; else if (e.dt > tol) e.state = "late"; }
  if (offs) for (const e of hit) {
    const off = offs.find((o) => o.midi === e.midi && o.t > e.pt + 0.01);
    if (off) { e.off = off.t; e.hold = (off.t - e.pt) / sec(e.d); }
  }
  const extra = ps.filter((p) => !p.m).filter((p) => p.t > -0.3).map((p) => { let near = exp[0]; for (const e of exp) if (Math.abs(e.at - p.t) < Math.abs(near.at - p.t)) near = e; return { midi: p.midi, t: p.t, bar: near ? near.bar : 0 }; });
  const bars = new Map(), B = (b) => { if (!bars.has(b)) bars.set(b, { bar: b, n: 0, bad: 0, off: 0 }); return bars.get(b); };
  exp.forEach((e) => { const b = B(e.bar); b.n++; if (e.state === "missed") b.bad++; else if (e.state !== "ok") b.off++; });
  extra.forEach((x) => B(x.bar).bad++);
  const n = exp.length || 1, pitch = clamp((hit.length - extra.length * 0.5) / n, 0, 1);
  const rhythm = hit.length ? hit.filter((e) => e.state === "ok").length / hit.length : 0;
  const dts = hit.map((e) => e.dt), mean = dts.reduce((a, b) => a + b, 0) / (dts.length || 1);
  const spread = Math.sqrt(dts.reduce((a, b) => a + (b - mean) ** 2, 0) / (dts.length || 1));
  const holds = hit.filter((e) => e.hold !== undefined);
  // тенденція: пришвидшення (мінус) або сповільнення до кінця
  const third = Math.floor(hit.length / 3), sorted = [...hit].sort((a, b) => a.at - b.at);
  const drift = third >= 3 ? median(sorted.slice(-third).map((e) => e.dt)) - median(sorted.slice(0, third).map((e) => e.dt)) : 0;
  return {
    mode: "tempo", bpm, total: exp.length, notes: exp, extra, missed: exp.length - hit.length, pitch, rhythm,
    score: pitch * (0.65 + 0.35 * rhythm), biasMs: Math.round((bias - corr) * 1000), rawBias: bias, spreadMs: Math.round(spread * 1000), driftMs: Math.round(drift * 1000),
    short: holds.length >= 4 ? holds.filter((e) => e.hold < 0.45).length / holds.length : null,
    bars: [...bars.values()].sort((a, b) => a.bar - b.bar), complete: true,
  };
}

/** Найслабший уривок: один або два сусідні такти. null, якщо все чисто. */
export function weakSpot(rep, nBars) {
  const cost = new Map(rep.bars.map((b) => [b.bar, (b.bad + (b.off || 0) * 0.4) / Math.max(1, b.n)]));
  let worst = null;
  for (const [bar, c] of cost) if (c > 0.12 && (!worst || c > worst.c)) worst = { bar, c };
  if (!worst) return null;
  let { bar: from } = worst, to = from; const l = cost.get(from - 1) || 0, r = cost.get(to + 1) || 0;
  if (r >= l && to + 1 < nBars && r > 0) to++; else if (l > 0) from--;
  else if (to + 1 < nBars) to++; else if (from > 0) from--;
  return { from, to, cost: worst.c };
}

/** Одна-дві конкретні поради замість «молодець». */
export function advice(rep) {
  const out = [];
  if (rep.mode === "wait") {
    if (rep.pitch < 0.8) out.push("Багато виправлень на ходу. Візьми кожну руку окремо або менший уривок.");
    return out;
  }
  if (rep.missed / rep.total > 0.25) out.push("Чверть нот випала. Темп зависокий: знизь його на 20–30 %, щоб руки встигали за очима.");
  else if (rep.extra.length > rep.total * 0.12) out.push("Багато зайвих нот. Сповільнись і наперед став пальці на клавіші.");
  if (rep.rhythm < 0.75 && rep.pitch > 0.6) {
    if (rep.driftMs < -45) out.push("До кінця пришвидшуєшся. Рахуй уголос другу половину уривка.");
    else if (rep.driftMs > 45) out.push("До кінця запізнюєшся: щось там складне. Відпрацюй кінець окремо.");
    else if (rep.biasMs < -45) out.push("Граєш раніше за метроном. Слухай клік, а не вгадуй його.");
    else if (rep.biasMs > 45) out.push("Граєш трохи пізніше за метроном. Готуй наступну ноту, поки звучить ця.");
    else out.push("Ноти правильні, але ритм нерівний. Простукай уривок двома руками без клавіш.");
  }
  if (rep.short !== null && rep.short > 0.4) out.push("Довгі ноти відпускаєш зарано. Тримай клавішу до наступної.");
  const bal = rep.cable ? balanceTip(rep.notes) : null; if (bal) out.push(bal);
  return out.slice(0, 2);
}

/**
 * Тренер уривка. Повторює те, що роблять найкращі піаністи з дослідження Duke та ін. (2009):
 * локалізувати помилку, сповільнитись до безпомилкового темпу, повторювати, поки не закріпиться,
 * і лише тоді піднімати темп та повертати уривок у контекст.
 */
export class PassageCoach {
  constructor(target, start) { this.target = target; this.bpm = Math.round(start || target * 0.6); this.need = 3; this.streak = 0; this.fails = 0; this.reps = 0; this.good = 0; this.stage = "build"; this.best = 0; }
  result(rep) {
    this.reps++;
    const clean = rep.missed === 0 && rep.extra.length === 0 && rep.rhythm >= 0.75;
    if (clean) {
      this.good++; this.streak++; this.fails = 0; this.best = Math.max(this.best, this.bpm);
      if (this.stage === "context") { this.stage = "done"; return "done"; }
      if (this.streak < (this.bpm >= this.target ? this.need : 2)) return "again";
      if (this.bpm >= this.target) { this.stage = "context"; this.streak = 0; return "context"; }
      this.streak = 0; this.bpm = Math.min(this.target, Math.max(this.bpm + 4, Math.round(this.bpm * 1.12))); return "faster";
    }
    this.streak = 0; this.fails++;
    if (this.stage === "context") { if (this.fails >= 2) { this.stage = "build"; this.fails = 0; } return "retry"; }
    if (this.fails >= 2) { this.fails = 0; const b = Math.max(30, Math.round(this.bpm * 0.82)); const moved = b < this.bpm; this.bpm = b; return moved ? "slower" : "retry"; }
    return "retry";
  }
}
