// Що треба вміти для твору. Видно із самих нот, тому працює і для пісень, доданих користувачем.
import { known, pathAt } from "./teach.js";

// k: [що це, урок чи тема (досить однієї з «a|b»), навичка й рівень, за яких це теж уже знайоме]
export const NEEDS = {
  bass: ["ліва рука й басовий ключ", "u2.1", "reading", 2],
  eighth: ["вісімки", "u3.1", "rhythm", 2],
  two: ["гра двома руками разом", "u4.1", "play", 2],
  dot: ["чверть із крапкою", "u3.3", "rhythm", 2.5],
  sharp: ["дієзи й бемолі", "t.sharp|u7.1", "reading", 3],
  chord: ["акорди з трьох нот", "u6.1|t.chord", "play", 3.5],
  key: ["три й більше знаків при ключі", "t.key|u7.3", "reading", 4.5],
  six: ["розмір 6/8", "u9.2", "rhythm", 4],
  synco: ["синкопи: ноти між долями", "j4.3|u14.1", "rhythm", 4.5],
  short: ["шістнадцяті або тріолі", "t.short", "rhythm", 5.5],
  swing: ["свінг", "j1.1"],
  sym: ["літери акордів над нотами, як C чи F7", "j2.1|u12.1"],
  sev: ["септакорди", "t.dom|j2.1"],
  sym7: ["джазові акорди, як Dm7 чи Cmaj7", "j5.1"],
};
/** Наскільки складний ритм твору: його ноти кажуть про це точніше, ніж загальний рівень. */
export const rhythmOf = (needs) => (needs.includes("short") || needs.includes("six") ? 5 : needs.includes("synco") ? 4 : needs.includes("dot") ? 3 : needs.includes("eighth") ? 2 : 1);
const memo = new WeakMap(), SIGNS = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, "F#": 6, "C#": 7, F: 1, Bb: 2, Eb: 3, Ab: 4, Db: 5, Gb: 6, Cb: 7, Am: 0, Em: 1, Bm: 2, "F#m": 3, "C#m": 4, "G#m": 5, Dm: 1, Gm: 2, Cm: 3, Fm: 4, Bbm: 5 };
/** Перелік ключів із NEEDS. Поодинокий випадок твору не закриває, потрібно кілька. */
export function needsOf(score) {
  if (memo.has(score)) return memo.get(score);
  const n = { two: 0, eighth: 0, dot: 0, short: 0, synco: 0, chord: 0, sev: 0, sharp: 0, left: 0 }, beat = score.den === 8 && score.num % 3 === 0 ? 720 : 480, near = (d, x) => Math.abs(d - x) < 12; let all = 0;
  for (const st of score.steps) {
    const by = { R: [], L: [] }, pos = (st.t - (score.pickup || 0)) % 480, off = Math.abs(pos - 240) < 20; for (const x of st.notes) { all++; by[x.hand].push(x); if ([1, 3, 6, 8, 10].includes(x.midi % 12)) n.sharp++; }
    if (by.R.length && by.L.length) n.two++; if (by.L.length) n.left++;
    for (const h of ["R", "L"]) { const g = by[h]; if (!g.length) continue; const d = g[0].d; if (near(d, 240) || (score.swing && d < 350)) n.eighth++; if (near(d, 720) && beat === 480) n.dot++; if (d < (score.swing ? 130 : 200)) n.short++; if (off && d > 400 && beat === 480) n.synco++; if (g.length >= 3) { n.chord++; const m = g.map((x) => x.midi), lo = Math.min(...m); if (m.some((x) => [10, 11].includes((x - lo) % 12))) n.sev++; } }
  }
  const syms = (score.chg || []).map((c) => c.ch.nice || ""), few = Math.max(3, all * 0.02), out = [];
  const add = (k, ok) => { if (ok) out.push(k); };
  add("bass", n.left >= 3); add("eighth", n.eighth >= few); add("two", n.two >= 3); add("dot", n.dot >= few); add("sharp", n.sharp >= few); add("chord", n.chord >= 3); add("key", (SIGNS[score.key?.name || score.key] ?? 0) >= 3); add("six", beat === 720); add("synco", n.synco >= Math.max(4, all * 0.03)); add("short", n.short >= Math.max(4, all * 0.03));
  add("swing", !!score.swing); add("sym", syms.length > 0); add("sev", n.sev >= 4); add("sym7", syms.some((s) => /m7|maj|Δ|ø|dim|°|9|13/.test(s)));
  memo.set(score, out); return out;
}
/** Чого з цього ще не вчили, за порядком уроків: [{k, text, id: урок або тема}] */
export function missing(S, needs) {
  return needs.filter((k) => NEEDS[k]).map((k) => { const [text, ids, sk, lv] = NEEDS[k], list = ids.split("|"); return list.some((id) => known(S, id)) || (sk && S.skills[sk]?.m && S.skills[sk].v >= lv) ? null : { k, text, id: list.sort((a, b) => pathAt(a) - pathAt(b))[0] }; }).filter(Boolean).sort((a, b) => pathAt(a.id) - pathAt(b.id));
}
/** Рівень, який зараз до снаги: менше з читання й гри. */
export const reach = (S) => { const v = ["reading", "play"].map((k) => S.skills[k]?.v).filter((x) => x !== undefined); return Math.max(1, Math.min(8, Math.round(v.length ? Math.min(...v) : 1))); };
/** state: open грай зараз, hard усе знайоме, але заскладно, locked є незнайоме. */
export function readiness(S, needs, level) { const miss = missing(S, needs); return { miss, state: miss.length ? "locked" : level > reach(S) + 2 ? "hard" : "open" }; }
/** Поради: те, до чого все готово, близьке до рівня, різних жанрів. list: [{id, level, tag, state, begun, fav}] */
export function advise(S, list, day, n = 4) {
  const w = reach(S), c = list.filter((p) => p.state === "open" && !p.begun && !p.fav).map((p, i) => ({ p, s: Math.abs(p.level - w) * 2 + (p.level > w ? 1 : 0) + ((i * 7 + day * 5) % 11) / 11 })).sort((a, b) => a.s - b.s), out = [];
  while (out.length < n && c.length) { const k = Math.max(0, c.findIndex((x) => !out.some((o) => o.tag === x.p.tag) && x.s < c[0].s + 4)); out.push(c.splice(k, 1)[0].p); } return out;
}
