// Рушій вправи: ноти + клавіатура + годинник. Його використовують урок, твір, тренер уривка,
// читання з листа й діагностика.

import { h, put } from "./dom.js";
import { keyboard, fitRange } from "./keyboard.js";
import { engrave } from "../core/engrave.js";
import { select, Q } from "../core/score.js";
import { WaitMatcher, judge, steadyLag, lagSample } from "../core/evaluate.js";
import { packPlay } from "../core/tape.js";
import { link } from "../audio/link.js";
import { audio, heard, note, click, hush, load } from "../audio/sound.js";
import { playBand } from "../audio/band.js";
import { bandFor } from "../core/jazz.js";
import { shape } from "../core/character.js"; import { shiftOf } from "../core/shift.js";
import { pedals, listen, expect, input, muteFor, unmute, onInputChange } from "../audio/input.js";
import { local, saveLocal, keepPlay } from "../core/store.js";

/** Поправка на сталу затримку звуку цього пристрою: окремо для кожного способу гри. Мікрофон має власну. */
const lagKey = () => input.source + (link.state === "on" ? `-${local.ownSound}` : "");
export const lagNow = () => (input.source === "mic" ? 0 : steadyLag(local.lags?.[lagKey()]));
export function learnLag(rep, lag) { const v = input.source === "mic" ? null : lagSample(rep); if (v === null) return; const k = lagKey(); local.lags = { ...local.lags, [k]: [...(local.lags?.[k] || []), Math.round((v + lag) * 1000) / 1000].slice(-12) }; saveLocal(); }

const SIZE = { s: 0.84, m: 1, l: 1.2 }, low = () => innerHeight <= 460 && innerWidth > innerHeight;
/** Розмір нот. На телефоні боком це одна довга стрічка, яка їде за грою й займає всю висоту. */
function fit(score, W, fingers) {
  const size = SIZE[local.noteSize] || 1, g = engrave(score, { width: W, scale: 1, fingers });
  if (low()) { const room = innerHeight - 62 - (input.source === "touch" ? innerHeight * 0.32 : 64), scale = Math.max(0.75, Math.min(1.8, (room / g.systems[0].h) * Math.min(1, size))); return { scale, width: Math.max(W, g.wide * scale), strip: g.wide * scale > W }; }
  if (W >= 520) return { scale: (W < 800 ? 1.05 : 1.22) * size, width: W, strip: false };
  return { scale: Math.max(0.84, Math.min(1.2 * size, W / g.need)), width: W, strip: false };
}

export class Run {
  /** opts: score, hand, from, to, hints 0|1|2, fingers, onBar(bar) */
  constructor(paper, kbBox, opts) {
    this.paper = paper; this.kbBox = kbBox; this.o = { hand: "both", from: 0, to: opts.score.bars.length - 1, hints: 1, click: true, ...opts };
    this.timers = new Set(); this.state = "idle"; this.held = new Map();
    const r = fitRange(opts.lo ?? opts.score.lo, opts.hi ?? opts.score.hi, matchMedia("(max-width: 760px)").matches ? 14 : 24);
    this.kb = keyboard(r); put(kbBox, this.kb.el); this.kb.el.style.height = "100%";
    this.off = listen((e) => this.input(e));
    this.ro = new ResizeObserver(() => { const w = this.paper.clientWidth; if (w && Math.abs(w - this.w) > 8) this.draw(); }); this.ro.observe(paper);
    this.fitAgain = () => { if (this.state === "idle" && this.g) { const f = fit(this.o.score, this.inner, this.o.fingers !== false); if (Math.abs(f.scale / this.g.scale - 1) > 0.03 || f.strip !== this.strip) this.draw(); } };
    addEventListener("resize", this.fitAgain); this.unIn = onInputChange(this.fitAgain); this.draw(); load();
  }
  get state() { return this._st; }
  /** Поки йде гра, екран прибирає зайве й лишає ноти. */
  set state(v) { this._st = v; document.body.classList.toggle("playing", v !== "idle"); }
  destroy() { this.stop(true); this.off(); removeEventListener("resize", this.fitAgain); this.unIn(); this.ro.disconnect(); this.kb.destroy(); expect([]); unmute(); }
  set(p) { const redraw = "score" in p || "fingers" in p; Object.assign(this.o, p); if (redraw) this.draw(); else this.shade(); }

  draw() {
    this.w = this.paper.clientWidth; const cs = getComputedStyle(this.paper), W = this.w - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (W < 50) return;
    this.inner = W; const { scale, width, strip } = fit(this.o.score, W, this.o.fingers !== false); this.strip = strip; this.sys = null;
    this.g = engrave(this.o.score, { width, scale, fingers: this.o.fingers !== false });
    this.paper.innerHTML = this.g.svg; this.svg = this.paper.firstElementChild; this.cur = this.svg.querySelector(".cursor");
    this.els = new Map([...this.svg.querySelectorAll(".note")].map((n) => [n.dataset.ref, n]));
    this.svg.addEventListener("click", (e) => { const b = e.target.closest?.("[data-bar]") || this.barAt(e); if (b !== null && this.o.onBar) this.o.onBar(typeof b === "number" ? b : Number(b.dataset.bar)); });
    this.paper.classList.toggle("pick", !!this.o.onBar); this.shade(); if (this.rep) this.review(this.rep);
  }
  barAt(e) { for (const b of this.svg.querySelectorAll(".mbar")) { const r = b.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return Number(b.dataset.bar); } return null; }
  shade() {
    if (!this.svg) return; const { hand, from, to, score } = this.o, part = from > 0 || to < score.bars.length - 1;
    for (const b of this.svg.querySelectorAll(".mbar")) b.classList.toggle("sel", part && +b.dataset.bar >= from && +b.dataset.bar <= to);
    for (const st of score.steps) for (const n of st.notes) { const el = this.els.get(n.ref); el?.classList.toggle("dim", (hand !== "both" && n.hand !== hand) || st.bar < from || st.bar > to); }
  }
  weak(bars) { for (const b of this.svg.querySelectorAll(".mbar")) b.classList.toggle("weak", bars.includes(+b.dataset.bar)); }
  paint(ref, cls) { const el = this.els.get(ref); if (!el) return; el.classList.remove("ok", "bad", "off", "next"); if (cls) el.classList.add(cls); }
  wipe() { this.rep = null; for (const el of this.els?.values() || []) el.classList.remove("ok", "bad", "off", "next"); this.weak([]); this.kb.clear(); }
  cursorTo(t, instant = true) {
    const xs = this.g.stepX, ks = this.ks ||= Object.keys(xs).map(Number).sort((a, b) => a - b); if (this.ksG !== this.g) { this.ks = Object.keys(xs).map(Number).sort((a, b) => a - b); this.ksG = this.g; }
    let i = 0; while (i + 1 < this.ks.length && this.ks[i + 1] <= t + 0.5) i++;
    const a = xs[this.ks[i]], b = xs[this.ks[i + 1]]; if (!a) return; let x = a.x;
    if (!instant && b && b.s === a.s) x += ((b.x - a.x) * (t - this.ks[i])) / (this.ks[i + 1] - this.ks[i]);
    const sys = this.g.systems[a.s]; this.cur.setAttribute("x", x - 6); this.cur.setAttribute("y", sys.y); this.cur.classList.add("on");
    if (this.strip) { const p = this.paper, W = p.clientWidth, px = x * this.g.scale, calm = matchMedia("(prefers-reduced-motion: reduce)").matches; if (!instant && !calm) p.scrollLeft = px - W * 0.3; else if (this.sys === null || px < p.scrollLeft + 20 || px > p.scrollLeft + W * 0.55) p.scrollTo({ left: px - W * 0.25, behavior: calm || this.sys === null ? "auto" : "smooth" }); }
    if (this.sys !== a.s) { this.sys = a.s; const box = this.paper.closest(".s-body") || this.paper, r = this.svg.getBoundingClientRect(), y = r.top + sys.y * this.g.scale, br = box.getBoundingClientRect(); if (y < br.top || y + sys.h * this.g.scale > br.bottom) box.scrollBy({ top: y - br.top - 10, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
  }
  /** Супровід є в п'єсах зі знаками акордів. Мікрофон чув би його з динаміка, тому там він лише для навушників. */
  get hasBand() { return !!this.o.score.chg && !!this.o.score.band && local.band !== false && (input.source !== "mic" || !!local.phones); }
  band(t0, k, live) { if (!this.hasBand) return false; const own = live && this.o.score.usesL && this.o.hand !== "R"; playBand(bandFor(this.o.score, this.o, { comp: !own }), { t0, spb: k * Q }); return true; }
  later(fn, s) { const id = setTimeout(() => { this.timers.delete(id); fn(); }, Math.max(0, s * 1000)); this.timers.add(id); return id; }
  stop(silent) { this.state = "idle"; for (const t of this.timers) clearTimeout(t); this.timers.clear(); cancelAnimationFrame(this.raf); if (silent !== "keep") hush(); this.cur?.classList.remove("on"); this.kb.clear(); this.sys = null; expect([]); }

  /* ---------- приклад ---------- */
  demo(bpm, done) {
    this.stop(); this.wipe(); this.state = "demo"; const ctx = audio(), sel = select(this.o.score, this.o), k = 60 / bpm / Q, t0 = ctx.currentTime + 0.25, len = (sel.end - sel.t0) * k;
    muteFor(len + 0.5); this.band(t0, k, true);
    for (const st of sel.steps) for (const n of st.notes) { const at = t0 + (st.t - sel.t0) * k; const z = shape(this.o.score.id, this.o.score, n, st.bar, st.t), short = this.o.score.art === "sta" ? 0.45 : z.len; note(n.midi, { at, dur: n.d * k * short, vel: z.vel }); this.later(() => { this.kb.ensure([n.midi]); this.kb.mark(n.midi, n.hand === "L" ? "hL" : "hR"); }, at - ctx.currentTime); this.later(() => this.kb.mark(n.midi, null), at - ctx.currentTime + n.d * k * 0.9); }
    this.anim(t0, sel, k, () => { this.stop("keep"); done?.(); });
  }
  anim(t0, sel, k, end) { const f = () => { const t = (heard() - t0) / k + sel.t0; if (t >= sel.t0 - 20) this.cursorTo(Math.min(t, sel.end - 1), false); if (t >= sel.end) return end(); this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); // коли вкладка у тлі, кадри зупиняються
    this.later(() => { if (this.state !== "idle" && document.hidden) end(); }, t0 - audio().currentTime + (sel.end - sel.t0) * k + 1); }

  /* ---------- чекаю на тебе ---------- */
  wait(cb = {}) {
    this.stop(); this.wipe(); this.cb = cb; this.sel = select(this.o.score, this.o); this.m = new WaitMatcher(this.sel.steps); this.state = "wait"; this.t0 = heard(); this.played = []; this.offs = []; this.same = { d: 0, n: 0 }; this.show();
  }
  show() {
    const st = this.m.steps[this.m.i]; if (!st) return; this.cursorTo(st.t); this.kb.clear(); const ms = st.notes.map((n) => n.midi); this.kb.ensure(ms); expect(ms);
    if (this.o.hints >= 2) this.hint(); else if (this.o.hints === 1) { clearTimeout(this.ht); this.ht = this.later(() => this.hint(), 6); }
  }
  hint() { const st = this.m?.steps[this.m.i]; if (!st || this.state !== "wait") return; for (const n of st.notes) if (!this.m.hit.has(n.midi)) this.kb.mark(n.midi, n.hand === "L" ? "hL" : "hR", n.finger); }

  /* ---------- у темпі ---------- */
  tempo(bpm, cb = {}, { echoHand = false } = {}) {
    this.stop(); this.wipe(); this.cb = cb; const ctx = audio(), s = this.o.score, sel = (this.sel = select(s, this.o)), k = (this.k = 60 / bpm / Q); this.state = "tempo"; this.cursorTo(sel.t0);
    const beat = s.den === 8 ? (s.num % 3 ? Q / 2 : s.num === 3 ? Q / 2 : Q * 1.5) : Q * (4 / s.den), n = Math.round(s.barLen / beat), firstBar = s.bars[this.o.from], short = this.o.from === 0 && s.pickup ? s.barLen - s.pickup : 0;
    const count = s.barLen + short, tA = ctx.currentTime + 0.35, t0 = (this.t0 = tA + count * k); this.bpm = bpm; this.played = []; this.offs = []; this.state = "tempo";
    // метроном: вступ завжди, далі за бажанням
    const band = this.band(t0, k, true), four = !!s.swing && s.num === 4; // у свінгу метроном стукає на другу й четверту
    const total = count + (sel.end - sel.t0), sub = s.den === 8 && s.num % 3 === 0 && s.num > 3 ? 3 : 0, half = !sub && !s.swing && beat === Q && bpm < 60; // повільні долі ділимо навпіл тихим ударом
    for (let i = 0; i * beat < total - 1; i++) { const at = tA + i * beat * k, intro = i * beat < count - 1; if (intro || (!band && this.o.click && local.click && (!four || (i % n) % 2))) { click(at, i % n === 0); if (half) click(at + (beat * k) / 2, false, true); if (sub && intro) for (let j = 1; j < sub; j++) click(at + (j * beat * k) / sub, false); } if (intro) this.later(() => cb.count?.((i % n) + 1, n), at - ctx.currentTime); }
    this.later(() => cb.count?.(0), t0 - ctx.currentTime);
    if (echoHand && input.source !== "mic") for (const st of s.steps) if (st.t >= sel.t0 - 1 && st.t < sel.end - 1) for (const x of st.notes) if (this.o.hand !== "both" && x.hand !== this.o.hand) note(x.midi, { at: t0 + (st.t - sel.t0) * k, dur: x.d * k * 0.95, vel: 0.4 });
    this.anim(t0, sel, k, () => {});
    const watch = () => { if (this.state !== "tempo") return; const now = heard(), near = sel.steps.filter((st) => Math.abs(t0 + (st.t - sel.t0) * k - now) < 0.45); if (input.source === "mic") expect(near.flatMap((x) => x.notes.map((q) => q.midi)));
      const nx = sel.steps.find((st) => t0 + (st.t - sel.t0) * k > now - 0.05); if (nx) this.kb.ensure(nx.notes.map((q) => q.midi));
      if (this.o.hints >= 2 && nx && nx !== this.lastNx && t0 + (nx.t - sel.t0) * k - now < Math.max(0.5, Q * k * 1.1)) { this.lastNx = nx; this.kb.clear(); nx.notes.forEach((q) => this.kb.mark(q.midi, q.hand === "L" ? "hL" : "hR", q.finger)); }
      this.later(watch, 0.06); }; watch();
    // хто відстав, але ще грає, дограє до кінця: обірвані ноти не можна рахувати пропущеними
    const len = (sel.end - sel.t0) * k, unit = Q * k, tail = new Set(sel.steps.at(-1).notes.map((x) => x.midi)), need = sel.steps.reduce((a, x) => a + x.notes.length, 0);
    const close = () => { const now = heard(), last = this.played.at(-1), over = this.played.length >= need * 0.9 && tail.has(last?.midi); if (this.state === "tempo" && input.source !== "mic" && last && !over && now - last.t < 1.6 * unit && now < t0 + len + 8 * unit) return this.later(close, 0.1); this.finish(); };
    this.later(close, t0 - ctx.currentTime + len + (input.source === "mic" ? 0.45 : 0.25));
    return firstBar;
  }
  /** Програти щойно зігране в темпі, разом із супроводом, якщо він був. */
  get canReplay() { return this.state === "idle" && !!this.tape?.length; }
  replay(done) {
    if (!this.canReplay) return; const tape = this.tape, bpm = this.bpm, k = 60 / bpm / Q, ctx = audio(), t0 = ctx.currentTime + 0.25, sel = this.sel; hush(); this.state = "demo"; muteFor((sel.end - sel.t0) * k + 0.5); this.band(t0, k, true);
    for (const n of tape) note(n.midi, { at: t0 + n.t, dur: n.d, vel: n.v }); this.anim(t0, sel, k, () => { this.stop("keep"); done?.(); });
  }
  finish() {
    if (this.state !== "tempo") return; const mic = input.source === "mic", shift = (local.micLag || 0) / 1000, lag = lagNow(), beats = this.o.click && local.click;
    const pl = this.played.map((p) => ({ midi: p.midi, vel: p.vel, t: p.t - this.t0 - (p.src === "mic" ? shift : lag) })), offs = this.offs.map((o) => ({ midi: o.midi, t: o.t - this.t0 - lag }));
    // той самий удар мікрофон може віддати двічі
    const uniq = pl.filter((p, i) => !pl.slice(0, i).some((q) => q.midi === p.midi && p.t - q.t < 0.09));
    // мікрофон може вдруге «почути» ноту, яка ще тримається: це не зайва нота
    const at = (st) => (st.t - this.sel.t0) * this.k, own = (m) => this.sel.steps.flatMap((st) => st.notes.filter((n) => n.midi === m).map((n) => [at(st), n.d * this.k])), again = (p) => { const o = own(p.midi); return o.some(([a, d]) => p.t > a + 0.2 && p.t < a + d + 0.2) && !o.some(([a]) => Math.abs(p.t - a) < 0.35); };
    const rep = judge(this.sel, mic ? uniq.filter((p) => !again(p)) : uniq, { bpm: this.bpm, offs: mic ? null : offs, debias: mic, unit: (60 / this.bpm) * (this.o.score.den === 8 ? 0.5 : 1) });
    if (beats || this.hasBand) learnLag(rep, lag); this.record(rep, uniq, offs, lag);
    this.tape = uniq.filter((p) => p.t > -0.5).map((p) => { const off = mic ? null : offs.find((o) => o.midi === p.midi && o.t > p.t), w = this.sel.steps.flatMap((st) => st.notes.filter((n) => n.midi === p.midi).map((n) => [Math.abs(at(st) - p.t), n.d * this.k])).sort((a, b) => a[0] - b[0])[0]; return { midi: p.midi, t: p.t, d: Math.max(0.1, off ? off.t - p.t : w && w[0] < 0.4 ? w[1] : 0.4), v: p.vel ?? 0.7 }; });
    // сила й відпускання клавіш достовірні лише з кабелю
    if (this.played.length && this.played.every((p) => p.src === "midi")) { rep.cable = true; rep.from = this.sel.t0; rep.pedal = []; for (const p of pedals) { const t = p.t - this.t0 - lag, l = rep.pedal.at(-1); if (p.on) rep.pedal.push([t, Infinity]); else if (l) l[1] = t; } for (const n of rep.notes) if (n.vel) n.vel = Math.round(n.vel * 127); }
    if (rep.cable && rep.pitch < 0.5) { rep.shift = shiftOf(this.sel.steps, uniq); if (rep.shift) { this.stop("keep"); return this.cb.done?.(rep); } }
    this.stop("keep"); this.review(rep); this.cb.done?.(rep);
  }
  record(rep, played, offs, lag = 0) { if (!played.length) return; const s = this.o.score; keepPlay(packPlay({ sel: this.sel, played, offs, bpm: rep.mode === "tempo" ? this.bpm : 0, mode: rep.mode, source: input.source, way: link.state === "on" ? link.way : null, lag, rep, id: s.id, title: s.title })); }
  review(rep) {
    this.rep = rep;
    if (rep.notes) for (const n of rep.notes) this.paint(n.ref, n.state === "ok" ? "ok" : n.state === "missed" ? "bad" : "off");
    this.weak(rep.bars.filter((b) => b.bad / Math.max(1, b.n) > 0.12).map((b) => b.bar));
  }

  input(e) {
    if (e.type === "off") { this.kb.down(e.midi, false); if (this.state === "tempo" || this.state === "wait") this.offs.push(e); return; }
    this.kb.down(e.midi, true); if (e.src === "mic") setTimeout(() => this.kb.down(e.midi, false), 260);
    if (this.state === "tempo") { this.played.push(e); return; }
    if (this.state !== "wait") return; this.played.push(e);
    const now = this.m.steps[this.m.i], r = this.m.on(e.midi, e.t);
    // тричі поспіль хибно на ту саму відстань і жодної правильної ноти: можливо, увімкнено Transpose
    if (r.kind === "hit" || r.kind === "step") this.same = null; else if (this.same && e.src === "midi" && now?.notes.length === 1 && r.kind !== "dup") { const d = e.midi - now.notes[0].midi; this.same = { d, n: this.same.d === d ? this.same.n + 1 : 1 }; if (this.same.n >= 3 && Math.abs(d) <= 12) r.shift = d; }
    if (r.kind === "wrong" || r.kind === "octave") { this.kb.flash(e.midi, "wrong"); this.cb.wrong?.(r); if (this.o.hints === 1) this.hint(); }
    if (r.kind === "hit" || r.kind === "step" || r.kind === "done") { this.kb.mark(e.midi, null); if (this.o.hints) this.kb.flash(e.midi, "good", 220); const st = r.step; if (st) { const l = this.m.log[st.i - this.sel.steps[0].i] || this.m.log[this.m.i - 1]; st.notes.forEach((n) => this.paint(n.ref, this.m.log[this.m.i - 1].wrong.length ? "off" : "ok")); void l; } }
    if (r.kind === "step") { clearTimeout(this.ht); this.cb.step?.(this.m); this.show(); }
    if (r.kind === "done") { const rep = this.m.report(), at = (x) => ({ midi: x.midi, vel: x.vel, t: x.t - this.t0 }); this.record(rep, this.played.map(at), this.offs.map(at)); this.stop("keep"); this.review(rep); this.cb.done?.(rep); }
  }
}

/** Нотний приклад без керування: для пояснень і карток. */
export function paperOf(score, opt = {}) {
  const box = h("div.paper"); const draw = () => { const cs = getComputedStyle(box), W = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); if (W > 40) box.innerHTML = engrave(score, { width: W, scale: W < 520 ? 1 : 1.25, ...opt }).svg; };
  new ResizeObserver(() => { if (box.clientWidth !== box._w) { box._w = box.clientWidth; draw(); } }).observe(box); return box;
}
