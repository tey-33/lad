// Супровід: контрабас, ударні й акорди. Усе синтезується тут, крім акордів: їх грає той самий рояль.
// Події приходять із core/jazz.js у долях; плануємо їх на півтори секунди вперед, щоб зупинятися миттєво.

import { audio, note, snd } from "./sound.js";

let noise = null;
function noiseBuf(ctx) { if (noise && noise.sampleRate === ctx.sampleRate) return noise; const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0); let x = 1234567; for (let i = 0; i < n; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; d[i] = (x >>> 0) / 2147483648 - 1; } return (noise = b); }

function hiss(ctx, out, t, { f, q = 0.8, type = "bandpass", g, d, a = 0.001 }) {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = noiseBuf(ctx); s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d); s.connect(fl); fl.connect(v); v.connect(out); s.start(t, (t * 7.31) % 0.9); s.stop(t + a + d + 0.02);
}
function tone(ctx, out, t, { f, f2, type = "sine", g, d }) {
  const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d * 0.6);
  v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + 0.002); v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v); v.connect(out); o.start(t); o.stop(t + d + 0.02);
}
const KIT = {
  ride(c, o, t, v) { hiss(c, o, t, { f: 7200, type: "highpass", g: 0.1 * v, d: 0.34 }); for (const f of [3170, 4390, 5630]) tone(c, o, t, { f, type: "square", g: 0.013 * v, d: 0.3 }); tone(c, o, t, { f: 2650, type: "triangle", g: 0.05 * v, d: 0.05 }); },
  hat(c, o, t, v) { hiss(c, o, t, { f: 8600, type: "highpass", g: 0.2 * v, d: 0.045 }); },
  shaker(c, o, t, v) { hiss(c, o, t, { f: 6200, q: 1.2, g: 0.3 * v, d: 0.05, a: 0.012 }); },
  brush(c, o, t, v) { hiss(c, o, t, { f: 3000, q: 0.5, g: 0.36 * v, d: 0.26, a: 0.05 }); },
  snare(c, o, t, v) { hiss(c, o, t, { f: 2400, q: 0.5, g: 0.42 * v, d: 0.13 }); tone(c, o, t, { f: 210, f2: 170, g: 0.2 * v, d: 0.09 }); },
  stick(c, o, t, v) { tone(c, o, t, { f: 1720, type: "triangle", g: 0.3 * v, d: 0.035 }); hiss(c, o, t, { f: 2600, q: 2, g: 0.2 * v, d: 0.02 }); },
  kick(c, o, t, v) { tone(c, o, t, { f: 105, f2: 48, g: 0.75 * v, d: 0.19 }); },
};
export function bassNote(ctx, out, m, t, d, v) {
  if (snd.far) return snd.far({ o: "b", m, t, d, v });
  const f = 440 * 2 ** ((m - 69) / 12), fl = ctx.createBiquadFilter(), g = ctx.createGain(); fl.type = "lowpass"; fl.Q.value = 1; fl.frequency.setValueAtTime(1500, t); fl.frequency.exponentialRampToValueAtTime(420, t + 0.18);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.42 * v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.2 * v, t + 0.2); g.gain.setValueAtTime(0.2 * v, t + Math.max(0.21, d - 0.04)); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.27, d + 0.05));
  for (const [ty, k, a] of [["triangle", 1, 1], ["sine", 2, 0.34], ["sine", 3, 0.13]]) { const o = ctx.createOscillator(), w = ctx.createGain(); o.type = ty; o.frequency.setValueAtTime(f * k * 0.985, t); o.frequency.linearRampToValueAtTime(f * k, t + 0.03); w.gain.value = a; o.connect(w); w.connect(fl); o.start(t); o.stop(t + Math.max(0.3, d + 0.08)); }
  fl.connect(g); g.connect(out); hiss(ctx, out, t, { f: 900, q: 0.7, g: 0.05 * v, d: 0.03 });
}
export function hitDrum(ctx, out, k, t, v) { snd.far ? snd.far({ o: "d", k, t, v }) : KIT[k](ctx, out, t, v); }

/** events: [{b, k, m|ms, d, v}] у долях; t0: час першої долі; spb: секунд на долю; loop: довжина кола в долях (0 без повтору). */
export function playBand(events, { t0, spb, loop = 0, times = 1 }) {
  stopBand(); const ctx = audio(), bus = ctx.createGain(); bus.gain.value = 0.85; bus.connect(snd.master); let i = 0, lap = 0, id; const list = events;
  const tick = () => {
    const till = ctx.currentTime + 1.6; // у вкладці на тлі таймер спрацьовує раз на секунду
    while (list.length) {
      if (i >= list.length) { if (!loop || ++lap >= times) { clearInterval(id); break; } i = 0; }
      const e = list[i], t = t0 + (lap * loop + e.b) * spb; if (t > till) break; i++; if (t < ctx.currentTime - 0.03) continue; const at = Math.max(ctx.currentTime, t);
      if (e.k === "bass") bassNote(ctx, bus, e.m, at, e.d * spb, e.v); else if (e.k === "comp") for (const m of e.ms) note(m, { at, dur: e.d * spb, vel: e.v * 0.6 }); else hitDrum(ctx, bus, e.k, at, e.v);
    }
  };
  id = setInterval(tick, 180); tick(); snd.band = () => { clearInterval(id); snd.far?.({ o: "s" }); bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02); setTimeout(() => bus.disconnect(), 200); };
  return snd.band;
}
export function stopBand() { snd.band?.(); snd.band = null; }
