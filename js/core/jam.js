// Джазові форми, фрази для переклички та технічні вправи. Лише дані й обчислення.

import { parseChanges, barsOf, moveChords, semisTo, guides } from "./jazz.js";
import { parseScore, fromNotes } from "./score.js";
import { seqScore } from "./assess.js";
import { mod, parseKey, SCALES, spell, STEPS } from "./theory.js";

/** Усі форми записано від «до»; решту тональностей переносить formOf. */
export const FORMS = {
  one: { t: "Один акорд", about: "Нічого не змінюється: думай лише про ритм.", src: "C7 | C7 | C7 | C7", style: "swing", bpm: 96, blues: true, cho: 3 },
  cblues: { t: "Блюз на три акорди", about: "Дванадцять тактів, з яких виріс джаз.", src: "C7 | F7 | C7 | C7 | F7 | F7 | C7 | C7 | G7 | F7 | C7 | G7", style: "swing", bpm: 100, blues: true, cho: 2 },
  jblues: { t: "Джазовий блюз", about: "Та сама форма з ходами «два, п'ять, один».", src: "C7 | F7 | C7 | C7 | F7 | F#dim7 | C7 | A7 | Dm7 | G7 | C7 A7 | Dm7 G7", style: "swing", bpm: 112, blues: true, cho: 2 },
  mblues: { t: "Мінорний блюз", about: "Темніший, з напруженим поверненням.", src: "Cm7 | Cm7 | Cm7 | Cm7 | Fm7 | Fm7 | Cm7 | Cm7 | Dm7b5 | G7b9 | Cm7 | G7b9", style: "swing", bpm: 108, minor: true, blues: true, cho: 2 },
  pop: { t: "Чотири акорди", about: "На цьому колі тримаються сотні пісень.", src: "C | G | Am | F", style: "pop", bpm: 88, cho: 4 },
  two5: { t: "Два, п'ять, один", about: "Найчастіший хід у джазі.", src: "Dm7 | G7 | Cmaj7 | C6", style: "swing", bpm: 104, cho: 4 },
  min5: { t: "Два, п'ять, один у мінорі", about: "Із хитким другим акордом.", src: "Dm7b5 | G7b9 | Cm7 | Cm6", style: "swing", bpm: 104, minor: true, cho: 4 },
  circle: { t: "Квінтове коло", about: "Мажор і паралельний мінор в одному колі.", src: "Dm7 | G7 | Cmaj7 | Fmaj7 | Bm7b5 | E7b9 | Am7 | A7", style: "ballad", bpm: 80, cho: 2 },
  turn: { t: "Ритм-ченджес, частина А", about: "По два акорди на такт.", src: "Cmaj7 Am7 | Dm7 G7 | Em7 A7 | Dm7 G7 | C7 | F7 | Cmaj7 G7 | C6", style: "swing", bpm: 120, cho: 3 },
  modal: { t: "Два лади", about: "Довго стоїмо на одній гамі, тоді все на півтону вище.", src: "Cm7 | Cm7 | Cm7 | Cm7 | Cm7 | Cm7 | Cm7 | Cm7 | Dbm7 | Dbm7 | Dbm7 | Dbm7 | Cm7 | Cm7 | Cm7 | Cm7", style: "swing", bpm: 126, minor: true, cho: 1 },
  bossa: { t: "Босанова в мінорі", about: "Рівні вісімки, м'який синкопований супровід.", src: "Cm7 | Cm7 | Bb7 | Bb7 | Abmaj7 | Abmaj7 | Dm7b5 | G7b9", style: "bossa", bpm: 120, minor: true, cho: 2 },
  waltz: { t: "Джазовий вальс", about: "Свінг на три.", src: "Cmaj7 | Am7 | Dm7 | G7 | Em7 | A7 | Dm7 | G7", style: "waltz", bpm: 132, beats: 3, cho: 2 },
};
/** Знаки при ключі для форми в тональності: мінор на три бемолі темніший. */
const fifthsOf = (key, minor) => { let f = parseKey(key).fifths - (minor ? 3 : 0); if (f < -6) f += 12; return f; };
export function formOf(id, key = "C", cho) {
  const F = FORMS[id], beats = F.beats || 4, semis = semisTo(key), fifths = fifthsOf(key, F.minor), src = moveChords(F.src, semis, fifths), bars = barsOf(src, beats), one = bars.length * beats, n = cho || F.cho, tonic = mod(semis, 12), segs = [];
  const base = parseChanges(src, bars).map((c) => ({ b: c.t / 480, d: c.d / 480, bar: c.bar, ch: c.ch })); for (let i = 0; i < n; i++) for (const s of base) segs.push({ ...s, b: s.b + i * one });
  const tn = spell(60 + tonic, fifths); return { ...F, id, key, src, beats, one, cho: n, total: one * n, bars: bars.length, base, segs, tonic, blues: F.blues ? tonic : null, keyName: STEPS[tn.step] + ({ 1: "#", "-1": "b" }[tn.alter] || "") + (F.minor ? "m" : ""), tn };
}

/* ---------- Перекличка ---------- */
// Власні фрази «Ладу» в до: рівень 1 має три ноти, 5 складається з двох тактів і терцій.
const L = { 1: ["C4q Eb Fh", "F4q Eb Ch", "C4q C Eb C", "Eb4q F Eb C", "C4q rq F Eb", "F4q F Ebh", "C4q Eb Ch"],
  2: ["C4q Eb Fe Eb Cq", "G4q Fe Eb Ch", "Eb4e F Gq Gh", "G4e G F Eb Ch", "C4e Eb F Eb Cq rq", "G4q rq Fe Eb Cq", "C4e C Ebq Fh"],
  3: ["re C4 Eb F Gq Eb", "F4e F# G Bb Gh", "C5q Bb4e G F Eb Cq", "G4e Bb C5 Bb4 Gq rq", "re G4 Bb G F Eb Cq", "Eb4e F F# F Ebq C", "re C5 re Bb4 Gh"],
  4: ["C4e Eb F F# Gq Bbe G | F4e Eb Cq rh", "re G4 Bb C5 rq Bb4e G | F4q Ebe C rh", "C5q rq Bb4e G F Eb | C4q rq rh", "G4e F Eb C re Eb Fq | F#4e G rq rh", "re C4 Eb Fe re F# Gq | Bb4e G F Eb C4q rq"],
  5: ["Eb4e E G A C5q A4e G | E4e C rq rh", "C5e A4 G E Ebe E Cq | rq G4e A Cq rq".replace("Cq rq", "C5q rq"), "re E4 G Bb A4e G Eb E | C4q rq rh", "G4e Ab A C5 Bb4e G E C | D4e Eb Eq rh", "C5e B4 Bb A Ab4q G | Eb4e E G4q rh"] };
export const lickCount = (lvl) => L[lvl].length;
/** Фраза → {bars, beats, notes:[{midi,b,d}]} зі свінгом темпу bpm. */
export function lick(lvl, i, { key = "C", bpm = 96, pool } = {}) {
  const list = pool || L[lvl], sc = parseScore({ title: "Фраза", tempo: bpm, swing: true, R: list[mod(i, list.length)] }), t = semisTo(key);
  return { bars: sc.bars.length, beats: sc.bars.length * 4, notes: sc.steps.map((s) => ({ midi: s.notes[0].midi + t, b: s.t / 480, d: s.notes[0].d / 480 })) };
}
/** Відповідь на фразу: чи ті ноти (октава неважлива) і чи вчасно. */
export function judgeTrade(want, got) {
  if (!got.length) return { pitch: 0, rhythm: 0, score: 0 };
  const w = want.map((n) => mod(n.midi, 12)), pitch = seqScore(w, got.map((n) => mod(n.midi, 12))); let j = 0, ok = 0;
  for (const n of want) { const k = got.findIndex((g, i) => i >= j && Math.abs(g.b - n.b) < 0.3); if (k >= 0) { ok++; j = k + 1; } }
  const rhythm = ok / want.length; return { pitch, rhythm, score: pitch * (0.6 + 0.4 * rhythm) };
}

/* ---------- Гами й вправи ---------- */
const F2 = (s) => s.split("").map(Number);
const RH = { C: "123123412312345", G: "123123412312345", D: "123123412312345", A: "123123412312345", E: "123123412312345", B: "123123412312345", F: "123412312341234", Bb: "212312341231234", Eb: "312341231234123", Ab: "341231234123123", Db: "231234123123412", Gb: "234123123412312" };
const LH = { C: "543213214321321", G: "543213214321321", D: "543213214321321", A: "543213214321321", E: "543213214321321", B: "432143213214321", F: "543213214321321", Bb: "321432132143213", Eb: "321432132143213", Ab: "321432132143213", Db: "321432132143213", Gb: "432132143213214" };
const RM = { A: RH.C, E: RH.C, D: RH.C, G: RH.C, C: RH.C, F: RH.F, B: RH.C }, LM = { A: LH.C, E: LH.C, D: LH.C, G: LH.C, C: LH.C, F: LH.C, B: LH.B };
export const TECH = {
  scale: { t: "Мажорна гама", keys: ["C", "G", "F", "D", "Bb", "A", "Eb", "E", "Ab", "B", "Db", "Gb"], lvl: 4 },
  minor: { t: "Гармонічний мінор", keys: ["A", "E", "D", "G", "C", "B", "F"], lvl: 5 },
  arp: { t: "Арпеджіо", keys: ["C", "F", "G", "D", "A", "E"], lvl: 5 },
  hanon: { t: "Ганон, вправа 1", keys: ["C"], lvl: 4 },
  chrom: { t: "Хроматична гама", keys: ["C"], lvl: 5 },
  blues: { t: "Блюзова гама, свінг", keys: ["C", "F", "G", "Bb", "D"], lvl: 3, jazz: true },
  two5: { t: "Два, п'ять, один: терції й септими", keys: ["C", "F", "Bb", "Eb", "Ab", "G", "D", "A"], lvl: 5, jazz: true },
};
const line = (ms, fs, hand, d = 240, t0 = 0) => ms.map((m, i) => ({ t: t0 + i * d, d, midi: m, hand, finger: fs?.[i] || 0 }));
const upDown = (a) => [...a, ...a.slice(0, -1).reverse()];
/** Довести останню ноту до кінця такту, щоб вправа не обривалася. */
const hold = (ns) => { const e = ns[ns.length - 1], z = Math.ceil((e.t + 1) / 1920) * 1920; e.d = z - e.t; return ns; };
const cache = new Map();
export function techScore(kind, key = "C", hand = "both", bpm = 60) {
  const id = `${kind}.${key}.${hand}.${kind === "blues" ? bpm : 0}`; if (cache.has(id)) return cache.get(id);
  const T = TECH[kind], root = 60 + mod(semisTo(key), 12), r = root > 65 ? root - 12 : root, rh = [], lh = [], meta = { id, title: `${T.t}`, time: "4/4", tempo: 80, key };
  const both = (iv, fr, fl, d) => { rh.push(...hold(line(upDown(iv.map((x) => r + x)), upDown(fr), "R", d))); lh.push(...hold(line(upDown(iv.map((x) => r - 12 + x)), upDown(fl), "L", d))); }, two = (sc) => [...sc.slice(0, 7), ...sc.map((x) => x + 12)];
  if (kind === "scale") both(two(SCALES.major), F2(RH[key]), F2(LH[key]));
  else if (kind === "minor") { meta.key = `${key}m`; both(two(SCALES.harmonic), F2(RM[key]), F2(LM[key])); }
  else if (kind === "arp") { const w = "CFG".includes(key); both([0, 4, 7, 12, 16, 19, 24], F2("1231235"), F2(w ? "5421421" : "5321321"), 240); }
  else if (kind === "chrom") both(SCALES.major.slice(0, 1).concat(Array.from({ length: 12 }, (_, i) => i + 1)), F2("1313123131312"), F2("1313213131321"));
  else if (kind === "hanon") { const w = [0, 2, 4, 5, 7, 9, 11], at = (i) => 60 + 12 * Math.floor(i / 7) + w[mod(i, 7)], up = [0, 2, 3, 4, 5, 4, 3, 2], dn = [0, -2, -3, -4, -5, -4, -3, -2], ms = [], fr = [], fl = []; for (let i = 0; i < 6; i++) { ms.push(...up.map((x) => at(i + x))); fr.push(1, 2, 3, 4, 5, 4, 3, 2); fl.push(5, 4, 3, 2, 1, 2, 3, 4); } for (let i = 11; i > 5; i--) { ms.push(...dn.map((x) => at(i + x))); fr.push(5, 4, 3, 2, 1, 2, 3, 4); fl.push(1, 2, 3, 4, 5, 4, 3, 2); } ms.push(at(1 + 0) - 2); fr.push(1); fl.push(5); rh.push(...hold(line(ms, fr, "R"))); lh.push(...hold(line(ms.map((m) => m - 12), fl, "L"))); }
  else if (kind === "blues") { meta.swing = true; meta.tempo = bpm; const sc = [...SCALES.blues.slice(0, 6), ...SCALES.blues.map((x) => x + 12)]; rh.push(...hold(line(upDown(sc.map((x) => r + x)), upDown(F2("1234121234123")), "R"))); }
  else { const q = (m, t, d, h, f) => ({ t, d, midi: m, hand: h, finger: f }), F = formOf("two5", key, 1); meta.chords = F.src; meta.swing = true; meta.band = "swing"; let prev = null; for (const s of F.segs) { const v = guide2(s.ch, prev); prev = v; for (const m of v) rh.push(q(m, s.b * 480, 1920, "R", m === v[0] ? 1 : 5)); let b = 36 + s.ch.root; if (b < 38) b += 12; lh.push(q(b, s.b * 480, 1920, "L", b === 36 ? 5 : 0)); } }
  const raw = hand === "R" ? rh : hand === "L" && lh.length ? lh : [...rh, ...lh], sc = fromNotes(meta, raw); cache.set(id, sc); return sc;
}
const guide2 = (ch, prev) => guides(ch, prev, 53, 69);
