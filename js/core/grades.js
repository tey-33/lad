// Грейди: що просить британський іспит ABRSM (Practical Grades, програма 2025–2028) і що з цього вже зроблено.
// Уривчасті гами й характер зараховуються лише через кабель: мікрофон не чує, коли відпущено клавішу. Це орієнтир, а не оцінка екзаменатора.
// Гами й темпи взято з переліків для кожного грейду; темп у чвертях, дві ноти на удар.

import { pieceStage } from "./plan.js";

const sep = (kind, keys, bpm) => keys.split(" ").map((key) => ({ kind, key, sep: true, bpm })), both = (kind, keys, bpm) => keys.split(" ").map((key) => ({ kind, key, bpm }));
const blues = (keys, bpm) => keys.split(" ").map((key) => ({ kind: "blues", key, bpm, jazz: true }));
/** Скільки творів грейду має прозвучати з характером і який рівень співу потрібен. */
const SOUL = [1, 1, 2, 2, 3, 3], VOICE = [1, 2, 3, 4, 5, 6];
/** lvl: рівень навичок за шкалою діагностики; jazz: рівень джазу; pieces: [складність, скільки]. */
export const GRADES = [
  { name: "Підготовчий грейд", about: "Initial Grade. Мелодія кожною рукою, перша спільна гра двома.", lvl: 3, jazz: 1.5, pieces: [2, 3], tech: [...sep("scale1", "C", 54), ...sep("minor1", "D", 54)] },
  { name: "Грейд 1", about: "Дві руки разом, тональності з одним знаком, перші арпеджіо.", lvl: 4, jazz: 2.5, pieces: [4, 3], tech: [...both("scale", "C", 60), ...sep("scale", "G F", 60), ...sep("minor", "A D", 60), ...both("contra", "C", 60), ...sep("arp", "G", 58), ...sep("arpm", "A", 58), ...blues("C", 60)] },
  { name: "Грейд 2", about: "Гами обома руками, до трьох дієзів, хроматична гама.", lvl: 5, jazz: 4, pieces: [5, 3], tech: [...both("scale", "G F", 66), ...both("minor", "A D", 66), ...sep("scale", "D A", 66), ...sep("minor", "E G", 66), ...both("contra", "C", 66), ...sep("chrom", "D", 66), ...sep("arp", "D A", 63), ...sep("arpm", "E G", 63), ...blues("F D", 66)] },
  { name: "Грейд 3", about: "Рука виходить за одну позицію, арпеджіо обома руками, бемольні тональності.", lvl: 6, jazz: 5, pieces: [6, 3], tech: [...both("scale", "D A", 80), ...both("minor", "E G", 80), ...sep("scale", "Bb Eb", 80), ...sep("minor", "B C", 80), ...both("contra", "E", 80), ...both("chromc", "D", 80), ...both("arp", "D A", 72), ...both("arpm", "E G", 72), ...sep("arp", "Bb Eb", 72), ...sep("arpm", "B C", 72), ...blues("G", 80)] },
  { name: "Грейд 4", about: "Багато чорних клавіш, розмір 6/8, помітно швидший темп.", lvl: 6.5, jazz: 6, pieces: [6, 5], tech: [...both("scale", "Bb Eb", 100), ...both("minor", "B C", 100), ...sep("scale", "B Gb Ab", 100), ...sep("minor", "F# F", 100), ...both("contra", "Eb", 100), ...both("contram", "C", 100), ...both("chrom", "Gb", 100), ...both("arp", "Bb Eb", 80), ...both("arpm", "B C", 80), ...sep("arp", "B Gb Ab", 80), ...sep("arpm", "F# F", 80), ...blues("Bb", 100)] },
  { name: "Грейд 5", about: "Майже всі тональності, характер і стиль твору.", lvl: 7, jazz: 7, pieces: [7, 3], tech: [...both("scale", "A E B Gb Db", 120), ...both("minor", "F# C# G# Eb Bb", 120), ...sep("stacc", "Ab", 120), ...sep("staccm", "F", 120), ...both("contra", "Db", 120), ...both("contram", "C#", 120), ...both("chromc", "Gb", 120), ...sep("dim7", "B", 88), ...both("arp", "A E B Gb Ab Db", 88), ...both("arpm", "F# C# G# Eb F Bb", 88)] },
];

const best = (state, kind, key, hand) => state.prefs[`tech.${kind}.${key}.${hand}`]?.v || 0;
/** Яких рук ще бракує. Обома руками разом зараховується і за кожну окремо. */
export const handsLeft = (state, t) => { const ok = (h) => best(state, t.kind, t.key, h) >= t.bpm; return t.kind === "blues" ? (ok("R") ? [] : ["R"]) : ok("both") ? [] : t.sep ? ["R", "L"].filter((h) => !ok(h)) : ["both"]; };
const techOf = (g, goal) => GRADES[g].tech.filter((t) => goal === "jazz" || !t.jazz);

/**
 * Наступна гама з переліку грейду: {kind, key, hand, bpm, grade}. Щодня інша, з перших чотирьох незроблених.
 * Коли перелік закрито, береться наступний грейд.
 */
export function nextTech(state, g, { goal = "jazz", day = 0 } = {}) {
  for (let k = Math.max(0, g); k < GRADES.length; k++) { const l = techOf(k, goal).map((t) => ({ t, h: handsLeft(state, t) })).filter((x) => x.h.length).slice(0, 4); if (l.length) { const { t, h } = l[day % l.length]; return { kind: t.kind, key: t.key, hand: h[0], bpm: t.bpm, grade: k }; } }
  const all = techOf(GRADES.length - 1, goal), t = all[day % all.length]; return { kind: t.kind, key: t.key, hand: t.sep ? "R" : "both", bpm: t.bpm, grade: GRADES.length - 1 };
}
/** Найближчий грейд, де ця вправа потрібна швидше, ніж уже вийшло: {grade, bpm} або null. */
export function techGoal(state, kind, key, hand) { for (let g = 0; g < GRADES.length; g++) { const t = GRADES[g].tech.find((t) => t.kind === kind && t.key === key && (hand === "both" ? !t.sep : t.sep || kind === "blues") && best(state, kind, key, hand) < t.bpm); if (t) return { grade: g, bpm: t.bpm }; } return null; }

/** Що зроблено для грейду. lessons: уроки цього етапу; pieces: {id: {level, tag}}. */
export function gradeReport(state, g, { lessons = [], pieces = {}, goal = "jazz" } = {}) {
  const G = GRADES[g], sk = (k) => state.skills[k]?.v ?? null, [pl, pn] = G.pieces, rows = [], add = (id, title, have, need, text) => rows.push({ id, title, have: Math.min(have, need), need, ok: have >= need, text });
  const done = lessons.filter((l) => state.lessons[l.id]?.done).length; if (lessons.length) add("course", "Уроки етапу", done, lessons.length);
  const ready = Object.entries(state.pieces).filter(([id, p]) => pieces[id] && p.on && pieceStage(p) === "ready"), hard = ready.filter(([id]) => pieces[id].level >= pl).length, jz = ready.some(([id]) => pieces[id].tag === "jazz" && pieces[id].level >= Math.min(pl, 6));
  add("pieces", "Твори", goal === "jazz" && !jz ? Math.min(hard, pn - 1) : hard, pn, `Складність від ${pl}, у темпі й без підказок${goal === "jazz" ? ", серед них один джазовий" : ""}.`);
  add("soul", "Характер гри", ready.filter(([id, p]) => pieces[id].level >= pl && p.soul >= 0.8).length, SOUL[g], "Дотик, сила й наростання у твоїх творах. Перевіряється через кабель.");
  const tech = techOf(g, goal); add("tech", "Гами й арпеджіо", tech.filter((t) => !handsLeft(state, t).length).length, tech.length, `Чисто в темпі ${Math.max(...tech.map((t) => t.bpm))}${g ? `, арпеджіо ${Math.min(...tech.map((t) => t.bpm))}` : ""}.`);
  const lv = (id, title, ks, need, text) => { const v = ks.map(sk), x = v.includes(null) ? null : Math.min(...v); rows.push({ id, title, level: true, have: x, need, ok: x !== null && x >= need, text }); };
  lv("sight", "Читання з листа", ["reading", "rhythm"], G.lvl, "Слабша з двох навичок: читання нот і ритм."); lv("ear", "Слух", ["ear"], G.lvl - 0.5, "Інтервали, акорди, повторення почутого.");
  if (state.prefs.sing?.v !== false) add("sing", "Спів на слух", state.prefs["sing.lv"]?.v || 0, VOICE[g], "Заспівати почуте. Голос чує мікрофон, октава не важлива.");
  if (goal === "jazz") lv("jazz", "Джаз", ["jazz"], G.jazz, "Відповісти на фразу, зіграти соло, впізнати акорд.");
  const ok = rows.filter((r) => r.ok).length; return { grade: g, name: G.name, about: G.about, rows, ok, need: rows.length, done: ok === rows.length };
}
/** Частка виконання для смужки. */
export const part = (r) => Math.max(0, Math.min(1, (r.have || 0) / r.need));
