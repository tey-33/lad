// Діагностика: адаптивний тест. Для кожної навички тримаємо розподіл імовірностей рівня 0…8
// і щоразу даємо завдання, складність якого найближча до поточної оцінки (модель Раша).

import { rng, midi, spell, chord, CHORDS, INTERVALS, keyName, noteName, mod, parseKey } from "./theory.js";
import { phrase } from "./generator.js";

const GRID = Array.from({ length: 33 }, (_, i) => i / 4);
export class Estimator {
  constructor(prior = 2, sd = 2.2) { this.p = norm(GRID.map((g) => Math.exp(-((g - prior) ** 2) / (2 * sd * sd)))); this.n = 0; this.asked = []; }
  get mean() { return GRID.reduce((a, g, i) => a + g * this.p[i], 0); }
  get sd() { const m = this.mean; return Math.sqrt(GRID.reduce((a, g, i) => a + (g - m) ** 2 * this.p[i], 0)); }
  /** score 0…1: часткові бали теж рахуються. guess: шанс вгадати. */
  add(b, score, guess = 0) {
    this.p = norm(GRID.map((g, i) => { const p = guess + (1 - guess) / (1 + Math.exp(-1.7 * (g - b))); return this.p[i] * p ** score * (1 - p) ** (1 - score); }));
    this.n++; this.asked.push([b, score]);
  }
  next(levels) { const m = this.mean; return [...levels].sort((a, b) => Math.abs(a - m - 0.15) - Math.abs(b - m - 0.15))[0]; }
  finished(min, max) { return this.n >= max || (this.n >= min && this.sd < 0.55) || (this.n >= 3 && this.asked.every(([, s]) => s < 0.3) && this.mean < 0.7); }
}
const norm = (a) => { const s = a.reduce((x, y) => x + y, 0) || 1; return a.map((x) => x / s); };

const range = (a, b) => { const o = []; for (let m = midi(a); m <= midi(b); m++) o.push(m); return o; };
const white = (a, b) => range(a, b).filter((m) => ![1, 3, 6, 8, 10].includes(mod(m, 12)));

/** Завдання з читання нот. Повертає {clef, notes:[pitch], fifths, limit, answer:[midi]} */
export function readingItem(lvl, r) {
  const T = "R", B = "L"; let clef = T, pool, fifths = 0, n = 1;
  switch (Math.max(1, Math.min(8, Math.round(lvl)))) {
    case 1: pool = white("C4", "G4"); break;
    case 2: pool = white("C4", "F5"); break;
    case 3: clef = r.pick([T, B]); pool = clef === T ? white("C4", "G5") : white("C3", "C4"); break;
    case 4: clef = B; pool = white("E2", "C4"); break;
    case 5: clef = r.pick([T, B]); pool = clef === T ? range("A3", "C6") : range("C2", "E4"); break;
    case 6: clef = r.pick([T, B]); pool = clef === T ? white("C4", "C5") : white("F2", "D3"); n = 2; break;
    case 7: clef = r.pick([T, B]); fifths = r.pick([2, 3, -2, -3]); pool = clef === T ? range("C4", "E5") : range("G2", "C4"); n = 1; break;
    default: clef = r.pick([T, B]); fifths = r.pick([0, 1, -1, 2]); n = 3; pool = null;
  }
  let ms;
  if (n === 3) { const root = clef === T ? r.int(57, 67) : r.int(43, 52); ms = chord(root, r.pick(["maj", "min"]), r.int(0, 2)); }
  else { const a = r.pick(pool); ms = [a]; if (n === 2) { const i = pool.indexOf(a), j = Math.min(pool.length - 1, i + r.int(1, 4)); if (j === i) ms = [pool[i - 2], a]; else ms.push(pool[j]); } }
  return { skill: "reading", b: lvl, clef, fifths, notes: ms.map((m) => spell(m, fifths)), answer: ms, limit: n === 1 ? 6 : 9, guess: 0.02 };
}

export function earItem(lvl, r) {
  const l = Math.max(1, Math.min(8, Math.round(lvl))), base = r.int(55, 67);
  if (l === 1) { const up = r() < 0.5, d = r.int(5, 12); return { skill: "ear", b: l, q: "Друга нота вища чи нижча?", seq: [[base], [base + (up ? d : -d)]], opts: ["Вища", "Нижча"], right: up ? 0 : 1, guess: 0.5 }; }
  if (l === 2) { const up = r() < 0.5, d = r.int(1, 3); return { skill: "ear", b: l, q: "Друга нота вища чи нижча?", seq: [[base], [base + (up ? d : -d)]], opts: ["Вища", "Нижча"], right: up ? 0 : 1, guess: 0.5 }; }
  if (l === 3) { const maj = r() < 0.5; return { skill: "ear", b: l, q: "Який це акорд?", seq: [chord(base, maj ? "maj" : "min")], opts: ["Мажор, світлий", "Мінор, сумний"], right: maj ? 0 : 1, guess: 0.5 }; }
  if (l === 4 || l === 6) { const set = l === 4 ? [2, 4, 7, 12] : [1, 2, 3, 4, 5, 7, 8, 9, 12], ans = r.pick(set), o = r.shuffle([ans, ...r.shuffle(set.filter((x) => x !== ans)).slice(0, 3)]).sort((a, b) => a - b); return { skill: "ear", b: l, q: "Який це інтервал?", seq: [[base], [base + ans]], opts: o.map((x) => INTERVALS[x]), right: o.indexOf(ans), guess: 0.25 }; }
  if (l === 8) { const ks = ["maj", "min", "dim", "aug", "dom7"], ans = r.pick(ks); return { skill: "ear", b: l, q: "Який це акорд?", seq: [chord(base, ans)], opts: ks.map((x) => CHORDS[x].ua), right: ks.indexOf(ans), guess: 0.2 }; }
  const ph = phrase(l === 5 ? 2 : 5, r.int(1, 1e9)); // повтори на слух
  return { skill: "ear", b: l, q: "Повтори мелодію на клавішах. Перша нота підсвічена.", seq: ph.map((m) => [m]), echo: ph, guess: 0.02 };
}

export function harmonyItem(lvl, r) {
  const l = Math.max(1, Math.min(8, Math.round(lvl))), nm = (m, f = 0) => noteName(spell(m, f), "ua");
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const build = (root, type, inv = 0) => ({ skill: "harmony", b: l, q: `Натисни акорд ${cap(nm(root))} ${CHORDS[type].ua}${inv ? `, ${inv === 1 ? "перше" : "друге"} обернення` : ""}`, answer: chord(root, type, inv), anyOct: true, bass: inv > 0, tip: { maj: "Мажор: чотири півтони, потім три.", min: "Мінор: три півтони, потім чотири.", dom7: "Мажорний тризвук і ще три півтони зверху." }[type], guess: 0.02 });
  if (l === 1) { const m = r.pick(white("C4", "B4")); return { skill: "harmony", b: l, q: `Знайди на клавіатурі ноту «${nm(m)}»`, answer: [m], anyOct: true, guess: 0.1 }; }
  if (l === 2) { const m = r.pick([60, 62, 65, 67, 69]), n = r.pick([[4, "велику терцію", "Велика терція: чотири півтони, через одну білу."], [7, "чисту квінту", "Чиста квінта: сім півтонів, п'ять назв нот."], [2, "велику секунду", "Велика секунда: два півтони, сусідня назва."]]); return { skill: "harmony", b: l, q: `Від ноти «${nm(m)}» натисни ${n[1]} вгору (обидві ноти)`, answer: [m, m + n[0]], anyOct: true, tip: n[2], guess: 0.05 }; }
  if (l === 3) return build(r.pick([60, 65, 67]), "maj");
  if (l === 4) return build(r.pick([62, 64, 69, 60]), "min");
  if (l === 5) { const ks = r.shuffle(["C", "G", "F", "D", "Bb", "A"]).slice(0, 4), k = parseKey(ks[0]), o = r.shuffle(ks); const n = Math.abs(k.fifths); return { skill: "harmony", b: l, q: `Мажорна тональність, у якій ${n === 0 ? "немає знаків при ключі" : `${n} ${k.fifths > 0 ? (n === 1 ? "дієз" : "дієзи") : n === 1 ? "бемоль" : "бемолі"} при ключі`}. Це…`, opts: o.map((x) => keyName(x)), right: o.indexOf(ks[0]), guess: 0.25 }; }
  if (l === 6) return build(r.pick([60, 65, 67, 62, 69]), r.pick(["maj", "min"]), r.int(1, 2));
  if (l === 7) return build(r.pick([60, 62, 64, 65, 67, 69]), "dom7");
  const k = r.pick(["C", "G", "F", "D"]), kk = parseKey(k), root = 60 + mod(kk.tonic.midi, 12), d = r.pick([[2, "min", "другого"], [9, "min", "шостого"], [7, "dom7", "п'ятого (септакорд)"]]);
  return { ...build(root + d[0], d[1]), q: `${keyName(k)}: натисни акорд ${d[2]} ступеня` };
}

export function memoryItem(lvl, r) {
  const ph = phrase(Math.max(1, lvl), r.int(1, 1e9));
  return { skill: "memory", b: lvl, phrase: ph, look: Math.round(4 + ph.length * 1.5), guess: 0.01 };
}
/** Частка правильної послідовності (для повтору на слух і з пам'яті). */
export function seqScore(want, got) {
  // найдовша спільна підпослідовність: одна зайва нота не псує все
  const m = want.length, n = got.length, t = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) t[i][j] = want[i - 1] === got[j - 1] ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1]);
  return Math.max(0, (t[m][n] - Math.max(0, n - m) * 0.5) / m);
}
/** Чи набраний акорд збігається (октава неважлива, але бас важливий для обернень). */
export function chordMatch(item, got) {
  if (!item.anyOct) return item.answer.length === got.length && item.answer.every((m) => got.includes(m));
  const pcs = (a) => [...new Set(a.map((m) => mod(m, 12)))].sort((a, b) => a - b).join();
  if (pcs(item.answer) !== pcs(got)) return false;
  return !item.bass || mod(Math.min(...got), 12) === mod(item.answer[0], 12);
}

export const LEVELS = [
  { at: 0, name: "Перший дотик", about: "Знайомство з клавішами й нотами." },
  { at: 1, name: "Початок", about: "Прості мелодії в одній позиції." },
  { at: 2, name: "Обидві руки", about: "Руки по черзі, перші ноти басового ключа." },
  { at: 3, name: "Впевнений початківець", about: "Мелодія з простим супроводом, вісімки." },
  { at: 4, name: "Елементарний", about: "Приблизно Грейд 1: тризвуки, одна-дві позиції в кожній руці." },
  { at: 5, name: "Елементарний плюс", about: "Приблизно Грейд 2: знаки при ключі, арпеджіо, легкі менуети." },
  { at: 6, name: "Середній", about: "Приблизно Грейд 3–4: незалежність рук, фактура, педаль." },
  { at: 7, name: "Середній плюс", about: "Приблизно Грейд 5 і вище. Далі потрібен живий учитель." },
];
export const levelOf = (v) => [...LEVELS].reverse().find((l) => v >= l.at) || LEVELS[0];

const WEIGHT = { reading: 1.2, rhythm: 1.1, ear: 0.7, harmony: 0.8, play: 1.8, memory: 0.5 };
/** Підсумок: загальний рівень, сильні та слабкі сторони. Невиміряне не вигадуємо. */
export function summary(skills) {
  const ks = Object.keys(WEIGHT).filter((k) => skills[k] !== undefined && skills[k] !== null);
  if (!ks.length) return null;
  const w = ks.reduce((a, k) => a + WEIGHT[k], 0), overall = ks.reduce((a, k) => a + skills[k] * WEIGHT[k], 0) / w;
  const sorted = [...ks].sort((a, b) => skills[a] - skills[b]);
  return { overall, level: levelOf(overall), weak: sorted.filter((k) => skills[k] < overall - 0.5).slice(0, 2), strong: sorted.reverse().filter((k) => skills[k] > overall + 0.5).slice(0, 2), missing: Object.keys(WEIGHT).filter((k) => !ks.includes(k)) };
}
export { rng };
