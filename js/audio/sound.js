// Звук: рояль із записів (Salamander Grand, Alexander Holm, CC BY 3.0) і метроном.

import { mod } from "../core/theory.js";

const NAMES = { 0: "C", 3: "Ds", 6: "Fs", 9: "A" };
export const snd = { ctx: null, ready: false, vol: 1, bank: new Map(), live: new Map(), loading: null, band: null };
const BASE = new URL("../../assets/piano/", import.meta.url).href;

export function audio() {
  if (!snd.ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
    const ctx = (snd.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }));
    snd.master = ctx.createGain(); snd.master.gain.value = 0.9 * snd.vol;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003;
    snd.master.connect(comp); comp.connect(ctx.destination);
    snd.click = ctx.createGain(); snd.click.connect(ctx.destination);
  }
  if (snd.ctx.state !== "running") snd.ctx.resume().catch(() => {});
  return snd.ctx;
}
/** Час у шкалі того, що людина чує: на нього рівняємо натискання. */
export const heard = () => (snd.ctx ? snd.ctx.currentTime - (snd.ctx.outputLatency || snd.ctx.baseLatency || 0) : 0);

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
  const ctx = audio(), t = Math.max(ctx.currentTime, at || 0); snd.onPlay?.(m, t, id); let src;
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
const voices = new Set();
export const release = (id) => { snd.live.get(id)?.stop(); snd.live.delete(id); };
export function hush() { snd.band?.(); snd.band = null; for (const v of voices) v.stop(); voices.clear(); snd.live.clear(); if (snd.click) { const ctx = snd.ctx; snd.click.disconnect(); snd.click = ctx.createGain(); snd.click.connect(ctx.destination); } }

export function click(at, strong) {
  const ctx = audio(), o = ctx.createOscillator(), g = ctx.createGain(), t = Math.max(at, ctx.currentTime);
  o.type = "square"; o.frequency.value = strong ? 2350 : 1650; g.gain.setValueAtTime(strong ? 0.16 : 0.09, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.035);
  o.connect(g); g.connect(snd.click); o.start(t); o.stop(t + 0.05);
}
/** Програти послідовність [[midi,…],…] рівними долями. Повертає тривалість у секундах. */
export function sequence(seq, { gap = 0.6, vel = 0.7 } = {}) { const t0 = audio().currentTime + 0.08; seq.forEach((ns, i) => ns.forEach((m) => note(m, { at: t0 + i * gap, dur: gap * (i === seq.length - 1 ? 2 : 1.05), vel }))); return seq.length * gap + gap; }
export function success() { const t = audio().currentTime; [72, 76, 79].forEach((m, i) => note(m, { at: t + i * 0.07, dur: 0.35, vel: 0.25 })); }
