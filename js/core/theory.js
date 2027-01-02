// Ноти, тональності, інтервали, акорди. Жодного DOM: усе перевіряється тестами в Node.

export const STEPS = ["C", "D", "E", "F", "G", "A", "B"];
export const STEP_PC = [0, 2, 4, 5, 7, 9, 11];
export const SOLFEGE = ["до", "ре", "мі", "фа", "соль", "ля", "сі"];
const ALTER = { "-2": "𝄫", "-1": "♭", 0: "", 1: "♯", 2: "𝄪" };

export const mod = (a, n) => ((a % n) + n) % n;
export const isBlack = (m) => [1, 3, 6, 8, 10].includes(mod(m, 12));
export const freq = (m) => 440 * 2 ** ((m - 69) / 12);

export function parsePitch(s) {
  const m = /^([A-G])(##|#|bb|b|n)?(-?\d)$/.exec(s);
  if (!m) throw new Error(`Погана нота: ${s}`);
  const step = STEPS.indexOf(m[1]);
  const alter = { "##": 2, "#": 1, bb: -2, b: -1 }[m[2]] || 0;
  return pitch(step, alter, Number(m[3]));
}
export const pitch = (step, alter, oct) => ({ step, alter, oct, midi: 12 * (oct + 1) + STEP_PC[step] + alter });
export const midi = (s) => parsePitch(s).midi;
/** Порядковий номер на нотному стані: до першої октави (C4) = 28. */
export const diatonic = (p) => p.oct * 7 + p.step;

/** Знаки при ключі: fifths > 0 дієзи, < 0 бемолі. */
export function keyAlter(step, fifths) {
  const sharps = [3, 0, 4, 1, 5, 2, 6], flats = [6, 2, 5, 1, 4, 0, 3];
  if (fifths > 0 && sharps.slice(0, fifths).includes(step)) return 1;
  if (fifths < 0 && flats.slice(0, -fifths).includes(step)) return -1;
  return 0;
}
const MAJOR = { "-6": "Gb", "-5": "Db", "-4": "Ab", "-3": "Eb", "-2": "Bb", "-1": "F", 0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", 6: "F#" };
const MINOR = { "-6": "Eb", "-5": "Bb", "-4": "F", "-3": "C", "-2": "G", "-1": "D", 0: "A", 1: "E", 2: "B", 3: "F#", 4: "C#", 5: "G#", 6: "D#" };
export function parseKey(k) {
  const minor = k.endsWith("m"), name = minor ? k.slice(0, -1) : k;
  const table = minor ? MINOR : MAJOR;
  const f = Object.keys(table).find((x) => table[x] === name);
  if (f === undefined) throw new Error(`Погана тональність: ${k}`);
  const tonic = parsePitch(name + "4");
  return { name: k, fifths: Number(f), minor, tonic };
}

/** Записати midi нотою так, як прийнято в тональності. */
export function spell(m, fifths = 0) {
  const pc = mod(m, 12);
  let best = null;
  for (let step = 0; step < 7; step++) for (const alter of [0, 1, -1]) {
    if (mod(STEP_PC[step] + alter, 12) !== pc) continue;
    const inKey = keyAlter(step, fifths) === alter;
    const cost = inKey ? 0 : alter === 0 ? 1 : (alter > 0) === (fifths >= 0) ? 2 : 3;
    const odd = alter !== 0 && !inKey && [0, 5, 4, 11].includes(pc) ? 5 : 0;
    if (!best || cost + odd < best.cost) best = { cost: cost + odd, step, alter };
  }
  const oct = Math.floor((m - best.alter) / 12) - 1;
  return pitch(best.step, best.alter, oct);
}

/** Назва ноти для людини. style: "ua" (до, ре) або "en" (C, D). */
export function noteName(p, style = "ua", withOct = false) {
  if (typeof p === "number") p = spell(p);
  const base = style === "ua" ? SOLFEGE[p.step] : STEPS[p.step];
  return base + (ALTER[p.alter] || "") + (withOct ? sub(p.oct) : "");
}
/* «до», «мі-бемоль» у готовому реченні → C, E♭. Слово «до» часто прийменник, тож його чіпаємо лише там, де поруч видно, що це нота. */
const NAMES = ["до", "ре", "мі", "фа", "соль", "ля", "сі"], ANY = "(?:до|ре|мі|фа|соль|ля|сі)", ALT = "(?:-(?:дієз|бемоль)\\p{L}*)", SEP = "(?:, | й | і | та | або | чи |, і |, потім | – |–)";
const RN = new RegExp(`(?<![\\p{L}'’-])(${ANY})(${ALT})?(?![\\p{L}'’-])`, "giu"), AFTER = new RegExp(`^(?:»|[♯♭𝄪𝄫]| (?:(?:мажор|мінор)(?:у|і|ом|а)?|септакорд|нонакорд|терцдецимакорд|акорд|зменшений|збільшений|напівзменшений|великий|мінорний|мажорний|альтерований)(?![\\p{L}])|${SEP}«?(?:знову )?${ANY}(?![\\p{L}'’]))`, "iu"), BEFORE = new RegExp(`(?:«|(?<![\\p{L}'’-])${ANY}${ALT}?»?${SEP}«?(?:знову )?)$`, "iu");
/** Рядок, що починається з \u2060, лишається як є. */
export function latinNotes(t) {
  if (/^\s*до\s*$/i.test(t)) return t.replace(/до/i, "C"); // лише саме слово: це кнопка відповіді
  if (t[0] === "\u2060" || /C (?:це )?до, D/.test(t)) return t;
  return t.replace(RN, (m, n, alt, at) => { const i = NAMES.indexOf(n.toLowerCase()); if (i === 0 && !alt && !AFTER.test(t.slice(at + m.length)) && !BEFORE.test(t.slice(0, at))) return m; return STEPS[i] + (alt ? (/дієз/i.test(alt) ? "♯" : "♭") : ""); });
}
/** n крайніх правих білих клавіш справа наліво, починаючи з найвищої top. */
export function remoteKeys(top, n = 5) { const o = []; if (isBlack(top)) return o; for (let m = top; o.length < n; m--) if (!isBlack(m)) o.push(m); return o; }
const sub = (n) => String(n).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]);
export const keyName = (k, style = "ua") => {
  const key = typeof k === "string" ? parseKey(k) : k;
  const n = noteName(key.tonic, style);
  return `${n[0].toUpperCase()}${n.slice(1)} ${key.minor ? "мінор" : "мажор"}`;
};

export const INTERVALS = ["прима", "мала секунда", "велика секунда", "мала терція", "велика терція", "чиста кварта", "тритон", "чиста квінта", "мала секста", "велика секста", "мала септима", "велика септима", "октава"];

export const CHORDS = {
  maj: { pcs: [0, 4, 7], ua: "мажор", sym: "" },
  min: { pcs: [0, 3, 7], ua: "мінор", sym: "m" },
  dim: { pcs: [0, 3, 6], ua: "зменшений", sym: "dim" },
  aug: { pcs: [0, 4, 8], ua: "збільшений", sym: "aug" },
  dom7: { pcs: [0, 4, 7, 10], ua: "септакорд", sym: "7" },
  maj7: { pcs: [0, 4, 7, 11], ua: "великий мажорний септакорд", sym: "maj7" },
  min7: { pcs: [0, 3, 7, 10], ua: "мінорний септакорд", sym: "m7" },
  m7b5: { pcs: [0, 3, 6, 10], ua: "напівзменшений септакорд", sym: "m7b5" },
  dim7: { pcs: [0, 3, 6, 9], ua: "зменшений септакорд", sym: "dim7" },
  maj6: { pcs: [0, 4, 7, 9], ua: "мажор із секстою", sym: "6" },
  min6: { pcs: [0, 3, 7, 9], ua: "мінор із секстою", sym: "m6" },
  sus4: { pcs: [0, 5, 7], ua: "акорд із квартою", sym: "sus4" },
  sus7: { pcs: [0, 5, 7, 10], ua: "септакорд із квартою", sym: "7sus4" },
  dom9: { pcs: [0, 4, 7, 10, 14], ua: "нонакорд", sym: "9" },
  maj9: { pcs: [0, 4, 7, 11, 14], ua: "великий мажорний нонакорд", sym: "maj9" },
  min9: { pcs: [0, 3, 7, 10, 14], ua: "мінорний нонакорд", sym: "m9" },
  dom13: { pcs: [0, 4, 10, 14, 21], ua: "терцдецимакорд", sym: "13" },
  dom7b9: { pcs: [0, 4, 7, 10, 13], ua: "септакорд із бемольною ноною", sym: "7b9" },
  alt: { pcs: [0, 4, 10, 15, 20], ua: "альтерований септакорд", sym: "7alt" },
};
/** Тони акорду від root (midi), inv: обернення. */
export function chord(root, type = "maj", inv = 0) {
  const ns = CHORDS[type].pcs.map((x) => root + x);
  for (let i = 0; i < inv; i++) ns.push(ns.shift() + 12);
  return ns;
}
export const SCALES = { major: [0, 2, 4, 5, 7, 9, 11, 12], minor: [0, 2, 3, 5, 7, 8, 10, 12], harmonic: [0, 2, 3, 5, 7, 8, 11, 12], dorian: [0, 2, 3, 5, 7, 9, 10, 12], mixo: [0, 2, 4, 5, 7, 9, 10, 12], blues: [0, 3, 5, 6, 7, 10, 12], pentMin: [0, 3, 5, 7, 10, 12] };

/** Детермінований генератор випадкових чисел: один seed дає один і той самий аркуш. */
export function rng(seed) {
  let a = (typeof seed === "string" ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) : seed) >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.shuffle = (arr) => { const b = [...arr]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  return f;
}
