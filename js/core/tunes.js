// Власні послідовності акордів: розуміє різний запис, показує помилку з номером такту.
import { parseChord, KEYS12 } from "./jazz.js";
import { mod, parseKey } from "./theory.js";

/* Запис із нотних збірок → те, що вміє супровід. Третє поле: чи втрачаємо барву. */
const ALIAS = [
  [/^(maj7|ma7|M7|Δ7?|j7|\^7?|maj|ma|M)$/, (m) => (/^(maj|ma|M)$/.test(m) ? "" : "maj7")], [/^(maj9|ma9|M9|Δ9|\^9)$/, () => "maj9"], [/^(maj7#11|Δ#11|maj7#5|maj13|maj11)$/, () => "maj7", 1],
  [/^(m7|mi7|min7|-7)$/, () => "m7"], [/^(m|mi|min|-)$/, () => "m"], [/^(m9|mi9|min9|-9)$/, () => "m9"], [/^(m6|mi6|min6|-6)$/, () => "m6"], [/^(m11|min11|-11|m13|-13)$/, () => "m9", 1], [/^(mmaj7|mM7|minmaj7|-Δ7?|-maj7|m69)$/, () => "m6", 1],
  [/^(m7b5|-7b5|min7b5|mi7b5|ø7?|h7?)$/, () => "m7b5"], [/^(dim7|o7|°7)$/, () => "dim7"], [/^(dim|o|°)$/, () => "dim"], [/^(\+|aug|#5)$/, () => "aug"],
  [/^(6|9|13|7|7b9|7alt|sus4|7sus4)$/, (m) => m], [/^(69|add9|2|add2)$/, () => "6", 1], [/^(7#9|7b13|7#5|\+7|aug7|7#5#9|7b9b13|7#9b13|alt|7b5)$/, () => "7alt", 1], [/^(7#11|9#11|13#11|11)$/, (m) => (m === "11" ? "7sus4" : "9"), 1], [/^(13b9|7b9#11|7#9#11|7b9#9)$/, () => "7b9", 1], [/^(sus|sus2)$/, () => "sus4", 1], [/^(7sus|9sus4?|13sus4?)$/, () => "7sus4", 1],
];
/** «C-7» → {name:"Cm7", lost} або null */
export function readChord(raw) {
  const m = /^([A-Ha-h])([#♯b♭]?)([^/]*)(\/[A-Ha-h][#♯b♭]?)?$/.exec(raw.replace(/[()]/g, "").replace(/6\/9/, "69")); if (!m || /[a-h]/.test(m[1])) return null;
  const root = (m[1] === "H" ? "B" : m[1]) + m[2].replace("♯", "#").replace("♭", "b"), suf = m[3].replace(/♯/g, "#").replace(/♭/g, "b").replace(/,/g, "");
  if (!suf) return { name: root, lost: !!m[4] }; for (const [re, to, lost] of ALIAS) if (re.test(suf)) return { name: root + to(suf), lost: !!(lost || m[4]) }; return null;
}
/** Текст → {src, bars, lost:[[було, стало]]}. Такти розділяє «|», а в рядку без рисок кожен акорд займає такт. */
export function readTune(text) {
  const cells = []; for (const line of text.split(/\r?\n/)) { const l = line.replace(/\|\||:\||\|:|\]|\[/g, "|").trim(); if (!l.replace(/\|/g, "").trim()) continue; if (l.includes("|")) cells.push(...l.split("|").map((x) => x.trim()).filter(Boolean)); else cells.push(...l.split(/\s+/)); }
  if (!cells.length) throw new Error("Напиши хоча б один акорд."); if (cells.length > 64) throw new Error("Завелика форма: до 64 тактів.");
  const lost = new Map(), out = cells.map((c, i) => { const ws = c.split(/\s+/).filter((w) => w !== "/"); if (ws.length === 1 && ws[0] === "%") { if (!i) throw new Error("Знак % повторює попередній такт, а тут він перший."); return "%"; } if (ws.length > 4) throw new Error(`Такт ${i + 1}: більше чотирьох акордів.`);
    return ws.map((w) => { const r = readChord(w); if (!r) throw new Error(`Такт ${i + 1}: не розумію «${w.slice(0, 20)}».`); parseChord(r.name); if (r.lost) lost.set(w, r.name); return r.name; }).join(" "); });
  return { src: out.join(" | "), bars: out.length, lost: [...lost] };
}
/** Здогад про тональність: куди вкладається найбільше акордів; перший і останній важать більше. */
export function guessKey(src) {
  const ch = src.split(/[\s|]+/).filter((x) => x && x !== "%").map(parseChord), MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10, 11]; let best = null;
  for (const key of KEYS12) for (const minor of [false, true]) { const t = mod(parseKey(key).tonic.midi, 12), sc = (minor ? MIN : MAJ).map((x) => mod(x + t, 12)); let v = ch.reduce((a, c) => a + c.pcs.filter((p) => sc.includes(p)).length / c.pcs.length, 0) / ch.length; for (const c of [ch[0], ch.at(-1)]) if (c.root === t && c.third === mod(t + (minor ? 3 : 4), 12)) v += c.fam === "dom" ? 0.06 : 0.14; const rest = ch.some((c) => c.root === t && ["maj7", "maj6", "maj9"].includes(c.type)) && !minor; if (rest) v += 0.1; if (ch.some((c, i) => i && c.root === t && c.fam !== "dom" && c.third === mod(t + (minor ? 3 : 4), 12) && ch[i - 1].third === mod(t + 11, 12))) v += 0.15; if (!best || v > best.v + 1e-9) best = { v, key, minor }; }
  return { key: best.key, minor: best.minor };
}
/** Запис зі сховища → форма для джему. */
export const tuneForm = (x) => ({ t: x.t, about: "Твої акорди.", src: x.src, style: x.style, bpm: x.bpm, beats: x.beats === 3 ? 3 : undefined, minor: !!x.minor, home: x.key, cho: Math.max(1, Math.min(4, Math.round(32 / x.src.split("|").length))) });
export const tunesOf = (state) => Object.fromEntries(Object.entries(state.prefs).filter(([k, p]) => k.startsWith("tune.") && p.v).sort((a, b) => a[1].u - b[1].u).map(([k, p]) => [k, tuneForm(p.v)]));
