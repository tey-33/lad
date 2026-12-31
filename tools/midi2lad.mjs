// MIDI → рядок для js/content. Приклад: node tools/midi2lad.mjs файл.mid [перший такт] [останній такт] [тональність] [затакт у чвертях]
import fs from "node:fs"; import { fromMidi } from "../js/core/importers.js"; import { fromNotes, parseScore } from "../js/core/score.js"; import { STEPS } from "../js/core/theory.js";
const DN = (d) => d.base + ".".repeat(d.dots) + (d.trip ? "t" : ""), PN = (n) => STEPS[n.step] + ({ 1: "#", 2: "##", "-1": "b", "-2": "bb" }[n.alter] || "");
export function toText(score, h, a, z) {
  let oct = null, dur = null; const out = [];
  for (let b = a; b <= z; b++) out.push(score.hands[h].filter((e) => e.bar === b).map((e) => {
    const nt = (n) => { const o = n.oct === oct ? "" : n.oct; oct = n.oct; return PN(n) + o; }, d = DN(e.dur), ds = d === dur ? "" : d; dur = d; const tie = e.tie ? "~" : "";
    if (e.rest) return "r" + ds; return e.notes.length > 1 ? `[${e.notes.map(nt).join(" ")}]${ds}${tie}` : nt(e.notes[0]) + ds + tie;
  }).join(" ")); return out.join(" | ");
}
export function convert(file, a = 0, z = 1e9, key, pickup) {
  const b = fs.readFileSync(file), r = fromMidi(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), grid = (x) => { const q = [Math.round(x / 60) * 60, Math.round(x / 80) * 80]; return Math.abs(q[0] - x) <= Math.abs(q[1] - x) ? q[0] : q[1]; };
  const raw = r.raw.map((n) => ({ ...n, t: grid(n.t), d: Math.max(60, grid(n.d)) })), s = fromNotes({ title: "x", key: key || r.key, time: r.time, tempo: r.tempo, pickup: pickup ?? r.pickup }, raw); z = Math.min(z, s.bars.length - 1);
  const def = { key: key || r.key, time: r.time, tempo: r.tempo }; if ((pickup ?? r.pickup) && a === 0) def.pickup = pickup ?? r.pickup; for (const h of ["R", "L"]) if (s.hands[h].length) def[h] = toText(s, h, a, z); return { def, bars: s.bars.length, title: r.title, notes: raw.length };
}
if (process.argv[1]?.endsWith("midi2lad.mjs")) { const [, , f, a, z, k, p] = process.argv, c = convert(f, a ? a - 1 : 0, z ? z - 1 : 1e9, k || undefined, p ? +p : undefined); parseScore({ title: "x", ...c.def }); console.log(JSON.stringify(c)); }
