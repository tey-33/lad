// Імпорт власних творів: MusicXML (.musicxml, .xml, .mxl) і MIDI (.mid). Файл читається на пристрої.
import { Q } from "./score.js";
import { STEPS, pitch, midi } from "./theory.js";

const KEYS = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"];
const keyOf = (f) => KEYS[Math.max(-6, Math.min(6, f)) + 7];

/** Твір граємо без повторів, тож такти першої вольти, за якою йде друга, зайві. Повертає номери таких тактів. */
function firstEndings(part) {
  const out = new Set(); let cur = [], on = false, ready = null;
  [...part.children].filter((x) => x.tagName === "measure").forEach((me, i) => {
    const e = [...me.querySelectorAll("barline > ending")], nums = (x) => (x.getAttribute("number") || "").split(/[ ,]+/).filter(Boolean), start = e.find((x) => x.getAttribute("type") === "start"), stop = e.some((x) => x.getAttribute("type") !== "start");
    if (start) { if (nums(start).includes("1")) { cur = []; on = true; ready = null; } else if (ready) { ready.forEach((k) => out.add(k)); ready = null; } } else if (!on) ready = null;
    if (on) { cur.push(i); if (stop) { on = false; ready = cur; } }
  });
  out.delete(0); return out;
}
/** doc: розібраний XML-документ. Повертає {title,by,key,time,tempo,pickup,raw:[{t,d,midi,hand,finger}]} */
export function fromMusicXML(doc) {
  const $ = (el, s) => el?.querySelector(s), tx = (el, s) => $(el, s)?.textContent?.trim();
  if (!$(doc, "score-partwise")) throw new Error("Це не MusicXML або формат запису не підтримується.");
  const parts = [...doc.querySelectorAll("score-partwise > part")]; if (!parts.length) throw new Error("У файлі немає нот.");
  const raw = []; let time = null, fifths = 0, tempo = 0, pickup = 0, changed = false; const two = parts.length > 1 && !$(parts[0], "staves"), drop = firstEndings(parts[0]);
  parts.slice(0, two ? 2 : 1).forEach((part, pi) => {
    let div = 1, t0 = 0, len = Q * 4; const open = new Map();
    [...part.children].filter((x) => x.tagName === "measure").forEach((me, mi) => {
      if (drop.has(mi)) return; let t = t0, max = t0, prevOn = t0;
      for (const el of me.children) {
        if (el.tagName === "attributes") {
          if (tx(el, "divisions")) div = +tx(el, "divisions"); if (tx(el, "key fifths") && mi === 0) fifths = +tx(el, "key fifths");
          if (tx(el, "time beats")) { const tm = `${tx(el, "time beats")}/${tx(el, "time beat-type")}`; if (!time) time = tm; else if (tm !== time) changed = true; const [a, b] = tm.split("/").map(Number); len = (Q * 4 * a) / b; }
        } else if (el.tagName === "direction" || el.tagName === "sound") { const s = el.tagName === "sound" ? el : $(el, "sound[tempo]"); if (!tempo && s?.getAttribute("tempo")) tempo = Math.round(+s.getAttribute("tempo")); }
        else if (el.tagName === "backup") t -= (+tx(el, "duration") / div) * Q; else if (el.tagName === "forward") t += (+tx(el, "duration") / div) * Q;
        else if (el.tagName === "note") {
          if ($(el, "grace")) continue; const d = ((+tx(el, "duration") || 0) / div) * Q, ch = !!$(el, "chord"), on = ch ? prevOn : t;
          if ($(el, "pitch")) {
            const p = pitch(STEPS.indexOf(tx(el, "pitch step")), Math.round(+(tx(el, "pitch alter") || 0)), +tx(el, "pitch octave")), staff = tx(el, "staff") || "1", hand = two ? (pi ? "L" : "R") : staff === "1" ? "R" : "L", k = hand + p.midi, ties = [...el.querySelectorAll(":scope > tie")].map((x) => x.getAttribute("type"));
            if (ties.includes("stop") && open.has(k)) open.get(k).d += d; else { const n = { t: on, d, midi: p.midi, hand, finger: +(tx(el, "fingering") || 0) || 0 }; raw.push(n); open.set(k, n); }
            if (!ties.includes("start")) open.delete(k);
          }
          if (!ch) { prevOn = t; t += d; }
        }
        max = Math.max(max, t);
      }
      if (mi === 0 && max - t0 < len - 1) { pickup = (max - t0) / Q; t0 = max; } else t0 += len;
    });
  });
  if (changed) throw new Error("У творі змінюється розмір. Такі твори поки не підтримуються.");
  const mode = tx(doc, "key mode"), key = mode === "minor" ? { "-3": "Cm", "-2": "Gm", "-1": "Dm", 0: "Am", 1: "Em", 2: "Bm", 3: "F#m", 4: "C#m", "-4": "Fm", "-5": "Bbm", 5: "G#m" }[fifths] || keyOf(fifths) : keyOf(fifths);
  return { title: tx(doc, "work-title") || tx(doc, "movement-title") || "Без назви", by: tx(doc, 'creator[type="composer"]') || "", key, time: time || "4/4", tempo: tempo || 90, pickup, raw };
}

/** Стислий .mxl: zip із MusicXML усередині. Повертає текст XML. */
export async function unzipMxl(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf); let e = buf.byteLength - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error("Архів .mxl пошкоджено.");
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true), files = [];
  for (let i = 0; i < n; i++) { const nl = dv.getUint16(p + 28, true); files.push({ name: new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)), method: dv.getUint16(p + 10, true), size: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true) }); p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true); }
  const f = files.find((x) => !x.name.startsWith("META-INF") && /\.(musicxml|xml)$/i.test(x.name)); if (!f) throw new Error("В архіві немає нот.");
  const s = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), data = u8.subarray(s, s + f.size); if (f.method === 0) return new TextDecoder().decode(data);
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
}

export function fromMidi(buf) {
  const d = new DataView(buf); let p = 0; const str = (n) => { let s = ""; for (let i = 0; i < n; i++) s += String.fromCharCode(d.getUint8(p + i)); p += n; return s; }, u32 = () => { p += 4; return d.getUint32(p - 4); }, u16 = () => { p += 2; return d.getUint16(p - 2); }, vl = () => { let v = 0, b; do { b = d.getUint8(p++); v = (v << 7) | (b & 127); } while (b & 128); return v; };
  if (buf.byteLength < 14 || str(4) !== "MThd") throw new Error("Це не MIDI-файл."); const hl = u32(); u16(); const nt = u16(), tpq = u16(); p = 8 + hl; if (tpq & 0x8000) throw new Error("MIDI з часовим кодом SMPTE не підтримується.");
  let tempo = 0, time = null, fifths = 0, title = ""; const tracks = [];
  for (let k = 0; k < nt && p < buf.byteLength - 8; k++) {
    if (str(4) !== "MTrk") throw new Error("MIDI-файл пошкоджено."); const len = u32(), end = p + len, open = new Map(), notes = []; let t = 0, st = 0;
    while (p < end) { t += vl(); let b = d.getUint8(p); if (b & 128) { p++; if (b < 0xf0) st = b; } else b = st;
      if (b === 0xff) { const ty = d.getUint8(p++), l = vl(), q = p; if (ty === 0x51 && !tempo) tempo = Math.round(6e7 / ((d.getUint8(q) << 16) | (d.getUint8(q + 1) << 8) | d.getUint8(q + 2))); if (ty === 0x58 && !time) time = `${d.getUint8(q)}/${2 ** d.getUint8(q + 1)}`; if (ty === 0x59) fifths = d.getInt8(q); if (ty === 3 && !title) { title = new TextDecoder().decode(new Uint8Array(buf, q, l)); } p = q + l; }
      else if (b === 0xf0 || b === 0xf7) { const l = vl(); p += l; }
      else { const c = b & 0xf0, a = d.getUint8(p++), v = c === 0xc0 || c === 0xd0 ? 0 : d.getUint8(p++); if ((b & 15) === 9) continue; if (c === 0x90 && v) open.set(a, t); else if ((c === 0x80 || c === 0x90) && open.has(a)) { notes.push({ t: open.get(a), e: t, midi: a }); open.delete(a); } } }
    p = end; if (notes.length) tracks.push(notes);
  }
  if (!tracks.length) throw new Error("У MIDI-файлі немає нот."); const g = Q / 4, snap = (x) => Math.round(((x / tpq) * Q) / g) * g, snapT = (x) => { const v = (x / tpq) * Q, a = snap(x), b = Math.round(v / 160) * 160; return Math.abs(v - b) + 12 < Math.abs(v - a) ? b : a; };
  const raw = []; const byHand = tracks.length >= 2 ? [...tracks].sort((a, b) => b.length - a.length).slice(0, 2).sort((a, b) => avg(b) - avg(a)) : null;
  const add = (n, hand) => { const t = snapT(n.t); raw.push({ t, d: Math.max(g, snapT(n.e) - t), midi: n.midi, hand, finger: 0 }); };
  if (byHand) byHand.forEach((tr, i) => tr.forEach((n) => add(n, i ? "L" : "R"))); else tracks[0].forEach((n) => add(n, n.midi >= 60 ? "R" : "L"));
  return { title: title.replace(/\0/g, "").trim() || "Без назви", by: "", key: keyOf(fifths), time: time || "4/4", tempo: tempo || 90, pickup: 0, raw };
}
const avg = (a) => a.reduce((s, n) => s + n.midi, 0) / a.length;
export const pack = (raw) => raw.map((n) => [Math.round(n.t), Math.round(n.d), n.midi, n.hand === "L" ? 1 : 0, ...(n.finger ? [n.finger] : [])]);
/** Груба оцінка складності імпортованого твору за шкалою 1…8. */
export function guessLevel(raw, tempo) {
  const end = Math.max(...raw.map((n) => n.t + n.d)), density = raw.length / (end / Q) * (tempo / 90), two = raw.some((n) => n.hand === "L") && raw.some((n) => n.hand === "R"), black = raw.filter((n) => [1, 3, 6, 8, 10].includes(n.midi % 12)).length / raw.length, ms = raw.map((n) => n.midi);
  return Math.max(1, Math.min(8, Math.round(-0.7 + density * 1.35 + (two ? 1 : 0) + black * 2 + (Math.max(...ms) - Math.min(...ms)) / 30)));
}
void midi;
