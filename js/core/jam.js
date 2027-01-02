// Джазові форми, фрази для переклички та технічні вправи. Лише дані й обчислення.

import { parseChanges, barsOf, moveChords, semisTo, guides } from "./jazz.js";
import { parseScore, fromNotes } from "./score.js";
import { seqScore } from "./assess.js";
import { mod, parseKey, SCALES, spell, pitch, STEPS } from "./theory.js";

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
/** Власні форми користувача: їх підставляє екран джему. */
let own = () => ({}); export const setOwn = (f) => { own = f; }; export const formBy = (id) => (typeof id === "object" ? id : FORMS[id] || own()[id]); export const allForms = () => ({ ...FORMS, ...own() });
/** Знаки при ключі для форми в тональності: мінор на три бемолі темніший. */
const fifthsOf = (key, minor) => { let f = parseKey(key).fifths - (minor ? 3 : 0); if (f < -6) f += 12; return f; };
export function formOf(id, key = "C", cho) {
  const F = formBy(id), beats = F.beats || 4, semis = semisTo(key) - semisTo(F.home || "C"), fifths = fifthsOf(key, F.minor), src = moveChords(F.src, semis, fifths), bars = barsOf(src, beats), one = bars.length * beats, n = cho || F.cho, tonic = mod(semisTo(key), 12), segs = [];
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
const RM = { A: RH.C, E: RH.C, D: RH.C, G: RH.C, C: RH.C, F: RH.F, B: RH.C, "F#": RH.Ab, "C#": RH.Ab, "G#": RH.Ab, Eb: RH.Eb, Bb: RH.Bb }, LM = { A: LH.C, E: LH.C, D: LH.C, G: LH.C, C: LH.C, F: LH.C, B: LH.B, "F#": LH.Gb, "C#": LH.Db, "G#": LH.Db, Eb: "214321321432132", Bb: "213214321321432" };
/** Арпеджіо на дві октави: [права, ліва]. Перший палець не стає на чорну, крім акордів із самих чорних клавіш. */
const AW = ["1231235", "5421421"], A3 = ["1231235", "5321321"], AB = ["2124124", "2142142"];
const ARP = { C: AW, F: AW, G: AW, D: A3, A: A3, E: A3, B: A3, Bb: ["2124124", "3213213"], Eb: AB, Ab: AB, Db: AB, Gb: A3 }, ARM = { A: AW, D: AW, E: AW, G: AW, C: AW, B: AW, F: AW, "F#": AB, "C#": AB, "G#": AB, Eb: AW, Bb: ["2312312", "3213213"] };
/** Розбіжні гами на октаву: [права вгору, ліва вниз]. */
const CON = { C: ["12312345", "12312345"], E: ["12312345", "12312345"], Eb: ["31234123", "31234123"], Db: ["23123412", "31234123"] }, CONM = { C: CON.C, "C#": ["34123123", "31234123"] };
export const TECH = {
  scale: { t: "Мажорна гама", keys: ["C", "G", "F", "D", "Bb", "A", "Eb", "E", "Ab", "B", "Db", "Gb"], lvl: 4 },
  scale1: { t: "Мажорна гама, одна октава", keys: ["C", "G"], lvl: 3 },
  minor: { t: "Гармонічний мінор", keys: ["A", "E", "D", "G", "C", "B", "F", "F#", "C#", "G#", "Eb", "Bb"], lvl: 5, minor: true },
  minor1: { t: "Гармонічний мінор, одна октава", keys: ["D", "A"], lvl: 3, minor: true },
  contra: { t: "Розбіжна мажорна гама", keys: ["C", "E", "Eb", "Db"], lvl: 4, both: true },
  contram: { t: "Розбіжний гармонічний мінор", keys: ["C", "C#"], lvl: 6, minor: true, both: true },
  arp: { t: "Мажорне арпеджіо", keys: ["C", "F", "G", "D", "A", "E", "Bb", "Eb", "B", "Ab", "Db", "Gb"], lvl: 5 },
  arpm: { t: "Мінорне арпеджіо", keys: ["A", "E", "D", "G", "C", "B", "F", "F#", "C#", "G#", "Eb", "Bb"], lvl: 5, minor: true },
  hanon: { t: "Ганон, вправа 1", keys: ["C"], lvl: 4 },
  chrom: { t: "Хроматична гама", keys: ["C", "D", "Gb"], lvl: 5 },
  chromc: { t: "Розбіжна хроматична гама", keys: ["D", "Gb"], lvl: 5, both: true, tt: { D: "Розбіжна хроматична гама від ре", Gb: "Розбіжна хроматична гама, ліва від фа♯, права від ля♯" } },
  dim7: { t: "Зменшений септакорд", keys: ["B"], lvl: 6, tt: { B: "Зменшений септакорд від сі" } },
  stacc: { t: "Мажорна гама уривчасто", keys: ["C", "G", "F", "Ab"], lvl: 5, art: "sta" },
  staccm: { t: "Гармонічний мінор уривчасто", keys: ["A", "F"], lvl: 6, minor: true, art: "sta" },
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
  const T = TECH[kind], root = 60 + mod(semisTo(T.minor ? `${key}m` : key), 12), r = root > 65 ? root - 12 : root, rh = [], lh = [], meta = { id, title: `${T.t}`, time: "4/4", tempo: 80, key };
  const both = (iv, fr, fl, d) => { rh.push(...hold(line(upDown(iv.map((x) => r + x)), upDown(fr), "R", d))); lh.push(...hold(line(upDown(iv.map((x) => r - 12 + x)), upDown(fl), "L", d))); }, two = (sc) => [...sc.slice(0, 7), ...sc.map((x) => x + 12)];
  if (kind === "scale" || kind === "stacc") both(two(SCALES.major), F2(RH[key]), F2(LH[key]));
  else if (kind === "minor" || kind === "staccm") { meta.key = `${key}m`; both(two(SCALES.harmonic), F2(RM[key]), F2(LM[key])); }
  else if (kind === "scale1") both(SCALES.major.concat(12).slice(0, 8), F2("12312345"), F2("54321321"));
  else if (kind === "minor1") { meta.key = `${key}m`; both(SCALES.harmonic.concat(12).slice(0, 8), F2("12312345"), F2("54321321")); }
  else if (kind === "contra" || kind === "contram") { const m = kind === "contram", sc = (m ? SCALES.harmonic : SCALES.major).slice(0, 7).concat(12), [fr, fl] = (m ? CONM : CON)[key]; if (m) meta.key = `${key}m`; rh.push(...hold(line(upDown(sc.map((x) => r + x)), upDown(F2(fr)), "R"))); lh.push(...hold(line(upDown([...sc].reverse().map((x) => r - 24 + x)), upDown(F2(fl)), "L"))); }
  else if (kind === "arp" || kind === "arpm") { const m = kind === "arpm", [fr, fl] = (m ? ARM : ARP)[key], t = m ? 3 : 4; if (m) meta.key = `${key}m`; both([0, t, 7, 12, 12 + t, 19, 24], F2(fr), F2(fl), 240); }
  else if (kind === "chromc") { meta.key = "C"; const two = key === "Gb", n = two ? 25 : 13, a = two ? 70 : r, b = two ? 66 : r - 12, f = (m, w) => { const p = mod(m, 12); return [1, 3, 6, 8, 10].includes(p) ? 3 : w.includes(p) ? 2 : 1; }, up = Array.from({ length: n }, (_, i) => a + i), dn = Array.from({ length: n }, (_, i) => b - i); rh.push(...hold(line(upDown(up), upDown(up.map((m) => f(m, [0, 5]))), "R"))); lh.push(...hold(line(upDown(dn), upDown(dn.map((m) => f(m, [4, 11]))), "L"))); }
  else if (kind === "dim7") { meta.key = "C"; both([0, 3, 6, 9, 12, 15, 18, 21, 24], F2("123412345"), F2("543214321")); for (const n of [...rh, ...lh]) if (mod(n.midi, 12) === 8) n.p = pitch(5, -1, Math.floor(n.midi / 12) - 1); }
  else if (kind === "chrom") { meta.key = "C"; const n = key === "Gb" ? 25 : 13, iv = Array.from({ length: n }, (_, i) => i), f = (two) => iv.map((i) => { const p = mod(r + i, 12); return [1, 3, 6, 8, 10].includes(p) ? 3 : two.includes(p) && i ? 2 : 1; }); both(iv, f([0, 5]), f([4, 11])); }
  else if (kind === "hanon") { const w = [0, 2, 4, 5, 7, 9, 11], at = (i) => 60 + 12 * Math.floor(i / 7) + w[mod(i, 7)], up = [0, 2, 3, 4, 5, 4, 3, 2], dn = [0, -2, -3, -4, -5, -4, -3, -2], ms = [], fr = [], fl = []; for (let i = 0; i < 6; i++) { ms.push(...up.map((x) => at(i + x))); fr.push(1, 2, 3, 4, 5, 4, 3, 2); fl.push(5, 4, 3, 2, 1, 2, 3, 4); } for (let i = 11; i > 5; i--) { ms.push(...dn.map((x) => at(i + x))); fr.push(5, 4, 3, 2, 1, 2, 3, 4); fl.push(1, 2, 3, 4, 5, 4, 3, 2); } ms.push(at(1 + 0) - 2); fr.push(1); fl.push(5); rh.push(...hold(line(ms, fr, "R"))); lh.push(...hold(line(ms.map((m) => m - 12), fl, "L"))); }
  else if (kind === "blues") { meta.swing = true; meta.tempo = bpm; const sc = [...SCALES.blues.slice(0, 6), ...SCALES.blues.map((x) => x + 12)]; rh.push(...hold(line(upDown(sc.map((x) => r + x)), upDown(F2("1234121234123")), "R"))); }
  else { const q = (m, t, d, h, f) => ({ t, d, midi: m, hand: h, finger: f }), F = formOf("two5", key, 1); meta.chords = F.src; meta.swing = true; meta.band = "swing"; let prev = null; for (const s of F.segs) { const v = guide2(s.ch, prev); prev = v; for (const m of v) rh.push(q(m, s.b * 480, 1920, "R", m === v[0] ? 1 : 5)); let b = 36 + s.ch.root; if (b < 38) b += 12; lh.push(q(b, s.b * 480, 1920, "L", b === 36 ? 5 : 0)); } }
  // Піднятий сьомий ступінь мінору пишеться на своєму місці: у до♯ мінорі це сі♯, у соль♯ мінорі фа𝄪
  if (T.minor) { const k = parseKey(meta.key).tonic, st = mod(k.step - 1, 7); for (const n of [...rh, ...lh]) if (mod(n.midi - r, 12) === 11) n.p = [-1, 0, 1, 2].flatMap((a) => [1, 2, 3, 4, 5, 6, 7].map((o) => pitch(st, a, o))).find((p) => p.midi === n.midi); }
  const raw = hand === "R" ? rh : hand === "L" && lh.length ? lh : [...rh, ...lh], sc = fromNotes(meta, raw); if (T.art) sc.art = T.art; cache.set(id, sc); return sc;
}
const guide2 = (ch, prev) => guides(ch, prev, 53, 69);
