// Єдиний потік «натиснули/відпустили» з MIDI, мікрофона, екрана та клавіатури комп'ютера.
// Час події t: секунди аудіогодинника в момент, коли людина почула б ідеально вчасний звук.

import { local } from "../core/store.js";
import { audio, heard, heardAt, note, release, snd } from "./sound.js";
import { Detector } from "./detector.js";
import { Gate } from "./gate.js";

const gate = new Gate(); snd.onPlay = (m, t, id) => gate.played(m, t, id !== null);

const subs = new Set();
export const input = { source: "touch", midi: null, midiNames: [], mic: null, micState: "off", level: 0, midiState: "idle", latency: 0, remote: false, bridge: null, cmd: null };
export const listen = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const watchers = new Set(); export const onInputChange = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };
const changed = () => { for (const f of watchers) f(input); }; export const inputChanged = changed;
const emit = (e) => { for (const f of [...subs]) f(e); };

export function press(m, src = "touch", vel = 0.7, t = heard()) { if (src !== "mic") note(m, { id: `k${m}`, dur: 0, vel }); emit({ type: "on", midi: m, vel, t, src }); }
export function lift(m, src = "touch", t = heard()) { if (src !== "mic") release(`k${m}`); emit({ type: "off", midi: m, t, src }); }

/* ---------- MIDI ---------- */
export const midiSupported = () => typeof navigator !== "undefined" && !!navigator.requestMIDIAccess;
export async function startMidi() {
  if (!midiSupported()) { input.midiState = "unsupported"; changed(); return false; }
  try {
    const acc = input.midi || (input.midi = await navigator.requestMIDIAccess());
    const wire = () => {
      input.midiNames = [];
      for (const p of acc.inputs.values()) { if (p.state === "disconnected") continue; input.midiNames.push(p.name || "MIDI"); p.onmidimessage = onMidi; }
      input.midiState = input.midiNames.length ? "on" : "none";
      if (input.remote); else if (input.midiNames.length) input.source = "midi"; else if (input.source === "midi") input.source = "touch";
      changed();
    };
    acc.onstatechange = wire; wire();
    return input.midiNames.length > 0;
  } catch { input.midiState = "denied"; changed(); return false; }
}
/** Останні рухи педалі [{on, t}]: потрібні, щоб не вважати педальну гру уривчастою. */
export const pedals = []; let pedal = false; const sustained = new Set(), downs = new Set(), taken = new Set();
/** Озвучити подію MIDI тут: клавіша, відпускання, педаль. */
export function sound(c, a, b) {
  if (c === 0x90 && b > 0) { sustained.delete(a); note(a, { id: `k${a}`, dur: 0, vel: b / 127 }); }
  else if (c === 0x80 || c === 0x90) { if (pedal) sustained.add(a); else release(`k${a}`); }
  else if (c === 0xb0 && a === 64) { pedal = b >= 64; if (!pedal) { for (const m of sustained) release(`k${m}`); sustained.clear(); } }
}
/** Хто грає вголос: false інструмент, true цей пристрій, "pc" комп'ютер із кабелем (лише коли він передає натискання сюди). */
const ownHere = () => local.ownSound === true || (local.ownSound === "pc" && !input.remote);
/** Подія MIDI, що сталася в мить stamp за performance.now(): з кабелю тут або з комп'ютера через link.js. */
export function feed([st, a, b], stamp) {
  const c = st & 0xf0, p = performance.now(), t = heardAt(Math.min(p, Math.max(p - 500, stamp || p))), on = c === 0x90 && b > 0;
  // клавіша-кнопка: не звучить тут і не потрапляє у вправу
  if (on && !downs.size && input.cmd?.(a)) { taken.add(a); return; } if (!on && (c === 0x80 || c === 0x90) && taken.delete(a)) return;
  if (c === 0xb0 && a === 64 && pedals.at(-1)?.on !== b >= 64) { pedals.push({ on: b >= 64, t }); if (pedals.length > 600) pedals.splice(0, 200); }
  if (!on || ownHere()) sound(c, a, b);
  if (on) { downs.add(a); emit({ type: "on", midi: a, vel: b / 127, t, src: "midi" }); } else if (c === 0x80 || c === 0x90) { downs.delete(a); emit({ type: "off", midi: a, t, src: "midi" }); }
}
const onMidi = (e) => (input.bridge ? input.bridge(e.data, e.timeStamp) : feed(e.data, e.timeStamp));
/** Зв'язок урвався: нічого не має лишитися натиснутим. */
export function silence(tell) { pedal = false; for (const m of sustained) release(`k${m}`); sustained.clear(); for (const m of [...snd.live.keys()]) release(m); if (tell) for (const m of [...downs]) emit({ type: "off", midi: m, t: heard(), src: "midi" }); downs.clear(); }

/* ---------- Мікрофон ---------- */
export async function startMic() {
  if (input.mic) return true;
  if (!navigator.mediaDevices?.getUserMedia) { input.micState = "unsupported"; changed(); return false; }
  try {
    const ctx = audio();
    try { if (navigator.audioSession) navigator.audioSession.type = "play-and-record"; } catch {}
    input.micState = "asking"; changed();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    await ctx.resume();
    await ctx.audioWorklet.addModule(new URL("./worklet.js", import.meta.url).href);
    const src = ctx.createMediaStreamSource(stream), tap = new AudioWorkletNode(ctx, "tap", { numberOfOutputs: 0 });
    const lat = stream.getAudioTracks()[0].getSettings?.().latency || 0.01;
    let base = null;
    const det = new Detector(ctx.sampleRate, {
      onLevel: (r) => { input.level = r; },
      onNote: (e) => { const t = base + e.time - lat - (ctx.outputLatency || 0); for (const n of e.notes) if (gate.pass(n.midi, t)) emit({ type: "on", midi: n.midi, vel: 0.7, t, src: "mic", expected: n.expected, conf: n.conf }); },
    });
    det.sens = input.sens || 1;
    tap.port.onmessage = ({ data }) => { if (base === null) base = data.t - 512 / ctx.sampleRate; det.push(data.b); };
    src.connect(tap);
    input.mic = { stream, src, tap, det }; input.micState = "on"; input.source = "mic"; changed();
    stream.getAudioTracks()[0].onended = () => stopMic();
    return true;
  } catch (e) { input.micState = e?.name === "NotAllowedError" ? "denied" : "error"; changed(); return false; }
}
export function stopMic() {
  if (!input.mic) return;
  input.mic.stream.getTracks().forEach((t) => t.stop()); input.mic.src.disconnect(); input.mic.tap.port.onmessage = null; input.mic = null; input.micState = "off";
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
  if (input.source === "mic") input.source = "touch"; changed();
}
export const setSens = (v) => { input.sens = v; if (input.mic) input.mic.det.sens = v; };
/** Підказати мікрофонові, які ноти зараз доречні. */
export const expect = (ms) => { input.want = ms; if (input.mic) input.mic.det.setExpected(ms); };
/** Поки застосунок сам грає приклад, почуте мікрофоном не зараховуємо. */
export const muteFor = (sec) => gate.close(audio().currentTime, sec + 0.25);
export const unmute = () => { if (snd.ctx) gate.open(snd.ctx.currentTime); };
export const hasPiano = () => input.source === "midi" || input.source === "mic";

/* ---------- Клавіатура комп'ютера ---------- */
const MAP = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16 };
export const pc = { base: 60, on: true }; const down = new Map();
addEventListener("keydown", (e) => {
  if (!pc.on || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.code === "KeyZ") pc.base = Math.max(36, pc.base - 12); if (e.code === "KeyX") pc.base = Math.min(84, pc.base + 12);
  if (e.code in MAP) { const m = pc.base + MAP[e.code]; down.set(e.code, m); press(m, "pc"); }
});
addEventListener("keyup", (e) => { if (down.has(e.code)) { lift(down.get(e.code), "pc"); down.delete(e.code); } });
addEventListener("blur", () => { for (const m of down.values()) lift(m, "pc"); down.clear(); });
export { snd };
