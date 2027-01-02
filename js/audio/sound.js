// Звук: рояль із записів (Salamander Grand, Alexander Holm, CC BY 3.0) і метроном.

import { mod } from "../core/theory.js"; import { Low } from "../core/pipe.js";

const NAMES = { 0: "C", 3: "Ds", 6: "Fs", 9: "A" };
export const snd = { ctx: null, ready: false, vol: 1, bank: new Map(), live: new Map(), loading: null, band: null, far: null }; // far: звук іде на інший пристрій, див. link.js
const BASE = new URL("../../assets/piano/", import.meta.url).href;

export function audio() {
  if (!snd.ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
    const ctx = (snd.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }));
    snd.master = ctx.createGain(); snd.master.gain.value = 0.9 * snd.vol;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003;
    snd.master.connect(comp); comp.connect(ctx.destination);
    snd.click = ctx.createGain(); snd.click.connect(ctx.destination); if (wake.size) hum();
  }
  if (snd.ctx.state !== "running") snd.ctx.resume().catch(() => {});
  return snd.ctx;
}
// Після 30 с тиші Chrome вимикає звуковий пристрій, і на Windows аудіогодинник відстає на третину (0,64 с за секунду).
// Тоді гра без метронома здавалася б нерівною. Поки триває вправа, подаємо нечутний сигнал (-100 дБ), щоб годинник не збивався.
const wake = new Set(); let hums = null;
function hum() { if (hums || !snd.ctx) return; hums = snd.ctx.createConstantSource(); hums.offset.value = 1e-5; hums.connect(snd.ctx.destination); hums.start(); }
export function awake(why, on) { on ? wake.add(why) : wake.delete(why); if (wake.size) hum(); else if (hums) { hums.stop(); hums.disconnect(); hums = null; } }
/** Час у шкалі того, що людина чує: на нього рівняємо натискання. */
export const heard = () => (snd.ctx ? snd.ctx.currentTime - (snd.ctx.outputLatency || snd.ctx.baseLatency || 0) : 0);

/** performance.now() мінус аудіогодинник, мс. Аудіогодинник іде сходинками до 10 мс, тож беремо найменше з кількох замірів. */
const low = new Low(); export const skew = () => low.add(performance.now() - snd.ctx.currentTime * 1000);
/** heard() для події, що сталася в мить stamp за performance.now(). */
export const heardAt = (stamp) => (snd.ctx ? (stamp - skew()) / 1000 - (snd.ctx.outputLatency || snd.ctx.baseLatency || 0) : 0);

export function load() {
  if (snd.loading) return snd.loading;
  const ctx = audio(), list = [];
  for (let m = 24; m <= 105; m++) if (NAMES[mod(m, 12)] !== undefined) list.push(m);
  list.sort((a, b) => Math.abs(a - 62) - Math.abs(b - 62));
  const one = async (m) => { try { const r = await fetch(`${BASE}${NAMES[mod(m, 12)]}${Math.floor(m / 12) - 1}.mp3`); snd.bank.set(m, await ctx.decodeAudioData(await r.arrayBuffer())); } catch { /* замінимо сусіднім */ } };
  snd.loading = (async () => { await Promise.all(list.slice(0, 12).map(one)); snd.ready = true; await Promise.all(list.slice(12).map(one)); })();
  return snd.loading;
}

export function note(m, { at = 0, dur = 1.2, vel = 0.7, id = null } = {}) {
  const ctx = audio(), t = Math.max(ctx.currentTime, at || 0); snd.onPlay?.(m, t, id); let src; if (snd.far) return farNote(m, t, dur, vel, id);
  let best = null; for (const k of snd.bank.keys()) if (best === null || Math.abs(k - m) < Math.abs(best - m)) best = k;
  const g = ctx.createGain(), amp = 0.25 + 0.75 * vel;
  if (best !== null && Math.abs(best - m) < 13) { src = ctx.createBufferSource(); src.buffer = snd.bank.get(best); src.playbackRate.value = 2 ** ((m - best) / 12); g.gain.setValueAtTime(amp, t); }
  else { src = ctx.createOscillator(); src.type = "triangle"; src.frequency.value = 440 * 2 ** ((m - 69) / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp * 0.3, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + 2.5); }
  src.connect(g); g.connect(snd.master); src.start(t);
  const stop = (when) => { try { g.gain.cancelScheduledValues(when); g.gain.setTargetAtTime(0, when, 0.09); src.stop(when + 0.7); } catch {} };
  if (dur) stop(t + dur);
  const h = { stop: () => stop(ctx.currentTime), end: t + (dur || 6) };
  if (id !== null) { snd.live.get(id)?.stop(); snd.live.set(id, h); }
  voices.add(h); src.onended = () => voices.delete(h);
  return h;
}
const voices = new Set(); let fars = 0;
function farNote(m, t, dur, vel, id) {
  const g = ++fars, far = snd.far, h = { stop: () => far({ o: "x", g }), end: t + (dur || 6) }; far({ o: "n", g, m, t, d: dur, v: Math.round(vel * 100) / 100 });
  if (id !== null) { snd.live.get(id)?.stop(); snd.live.set(id, h); } return h;
}
export const release = (id) => { snd.live.get(id)?.stop(); snd.live.delete(id); };
export function hush() { snd.far?.({ o: "h" }); snd.band?.(); snd.band = null; for (const v of voices) v.stop(); voices.clear(); snd.live.clear(); if (snd.click) { const ctx = snd.ctx; snd.click.disconnect(); snd.click = ctx.createGain(); snd.click.connect(ctx.destination); } }

/** soft: тихий удар посеред долі, щоб у повільному темпі було на що спертися. */
export function click(at, strong, soft) {
  const ctx = audio(); if (snd.far) return snd.far({ o: "c", t: Math.max(at, ctx.currentTime), s: !!strong, q: !!soft }); const o = ctx.createOscillator(), g = ctx.createGain(), t = Math.max(at, ctx.currentTime);
  o.type = "square"; o.frequency.value = strong ? 2350 : 1650; g.gain.setValueAtTime(strong ? 0.16 : soft ? 0.035 : 0.09, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.035);
  o.connect(g); g.connect(snd.click); o.start(t); o.stop(t + 0.05);
}
/** Програти послідовність [[midi,…],…] рівними долями. Повертає тривалість у секундах. */
export function sequence(seq, { gap = 0.6, vel = 0.7 } = {}) { const t0 = audio().currentTime + 0.08; seq.forEach((ns, i) => ns.forEach((m) => note(m, { at: t0 + i * gap, dur: gap * (i === seq.length - 1 ? 2 : 1.05), vel }))); return seq.length * gap + gap; }
export function success() { const t = audio().currentTime; [72, 76, 79].forEach((m, i) => note(m, { at: t + i * 0.07, dur: 0.35, vel: 0.25 })); }
