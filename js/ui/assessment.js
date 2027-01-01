// Діагностика рівня: коротка адаптивна перевірка шести навичок.
import { h, put, icon, dialog, seg } from "./dom.js";
import { stage } from "./stage.js";
import { Estimator, readingItem, harmonyItem, memoryItem, earItem, summary, rng, seqScore, chordMatch } from "../core/assess.js";
import { rhythmSheet, sightSheet } from "../core/generator.js";
import { S, save, track } from "../core/store.js";
import { setSkill, SKILLS, SKILL_UA } from "../core/state.js";
import { startUnit, startJazz } from "../content/course.js";
import { nextLesson, gradeNow } from "./path.js";
import { partOf, keepPart, dropPart } from "../core/part.js";
import { GRADES } from "../core/grades.js";
import { staff, rhythmTask, choice, echoTask, buildTask, sightTask } from "./drills.js";
import { keyboard, fitRange } from "./keyboard.js";
import { listen, expect, hasPiano } from "../audio/input.js";
import { load } from "../audio/sound.js";
import { sourceDialog } from "./stage.js";
import { jazzItem } from "../core/jazz.js";
import { feel } from "./jazz.js";

const LV = [1, 2, 3, 4, 5, 6, 7, 8];
const BASE = ["reading", "rhythm", "ear", "harmony", "memory", "play"]; let ORDER = BASE;
const INTRO = { reading: ["Читання нот", "З'явиться нота. Натисни її на клавіатурі. Рахується і точність, і швидкість."], rhythm: ["Ритм", "Подивись на ритм, дочекайся вступу й простукай."], ear: ["Слух", "Послухай і дай відповідь. Не знаєш, вгадуй: на це зроблено поправку."], harmony: ["Акорди й тональності", "Що знаєш про акорди й тональності. Не знаєш, пропускай."], memory: ["Музична пам'ять", "Запам'ятай коротку мелодію з нот і зіграй її, коли ноти зникнуть."], play: ["Гра в темпі", "Зіграй незнайомий аркуш під метроном, не зупиняючись."], jazz: ["Джаз", "Свінг на слух, септакорди, знаки акордів і гармонічні ходи. Якщо це вперше, просто пропусти частину."] };

export function openAssessment(exit, { plan = false } = {}) {
  ORDER = S.prefs.goal?.v === "classic" ? BASE : [...BASE, "jazz"];
  const s = stage({ title: "Діагностика", exit, dots: ORDER.length }), old = partOf(S, "test"), out = {}; let prior = 1.5, k = 0; const sig = ORDER.join();
  const keep = () => { keepPart(S, "test", { k, out: { ...out }, prior, sig }); save(true); };
  s.quiet = true;
  const begin = () => {
    s.clear(); s.kb.hidden = true; let ans = 1;
    if (old?.k && old.sig === sig && old.k < ORDER.length) { put(s.body, h("div.mid.stack.lg", { style: { "max-width": "560px" } }, h("h2", "Продовжимо діагностику"), h("p", `Пройдено частин: ${old.k} з ${ORDER.length}. Їхні результати збережено.`))); put(s.tools, h("button.btn", { onclick: () => { dropPart(S, "test"); save(true); openAssessment(exit, { plan }); } }, "Почати спочатку"), h("button.btn.main", { onclick: () => { Object.assign(out, old.out); prior = old.prior; k = old.k; load(); section(); } }, "Продовжити")); return; }
    put(s.body, h("div.mid.stack.lg", { style: { "max-width": "640px" } }, h("h2", "Дізнаємось, звідки починати"), h("p", `${ORDER.length === 7 ? "Сім" : "Шість"} коротких перевірок, разом 7–10 хвилин. Завдання підлаштовуються: після правильної відповіді складніше, після помилки легше. Тут трапляться незнайомі слова. Тисни «Не знаю»: усе це застосунок потім пояснить.`),
      h("div.stack", h("h3", "Який у тебе досвід?"), seg([[0.5, "Ніколи не грав"], [1.5, "Трохи"], [3.2, "Рік-два"], [5, "Більше"]], 1.5, (v) => { ans = v; prior = v; }, "Досвід")),
      h("div.stack", h("h3", "На чому граєш зараз?"), h("p.soft", "Із піаніно через кабель або мікрофон виміряємо й справжню гру. На екранних клавішах цю частину пропустимо."), h("button.btn", { onclick: () => sourceDialog(), style: { "align-self": "start" } }, "Вибрати спосіб гри"))));
    put(s.tools, h("button.btn.main", { onclick: () => { load(); section(); } }, "Почати")); void ans;
  };
  const section = () => {
    s.setDots(ORDER.length, k); const key = ORDER[k]; if (!key) return end(); if (key === "play" && !hasPiano()) { k++; return section(); }
    const [t, p] = INTRO[key]; s.clear(); s.kb.hidden = true; put(s.body, h("div.mid.stack", { style: { "max-width": "560px" } }, h("h2", t), h("p", p))); put(s.tools, h("button.btn.quiet", { onclick: () => { k++; keep(); section(); } }, "Пропустити частину"), h("button.btn.main", { onclick: () => loop(key) }, "Далі"));
  };
  const loop = (key) => {
    const vals = Object.entries(out).filter(([k]) => k !== "jazz").map(([, v]) => v), start = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length + prior) / 2 * (key === "jazz" ? 0.6 : 1) : prior, est = new Estimator(start, 2), r = rng(Date.now()), lim = { reading: [6, 12], rhythm: [3, 5], ear: [6, 9], harmony: [4, 7], memory: [3, 4], play: [2, 4], jazz: [5, 8] }[key];
    const next = () => { if (est.finished(...lim)) { out[key] = est.mean; k++; keep(); return section(); } const L = est.next(LV), add = (sc, guess = 0) => { est.add(L, Math.max(0, Math.min(1, sc)), guess); next(); }; TASK[key](s, L, r, add); };
    next();
  };
  const end = () => {
    const now = Date.now(); dropPart(S, "test"); for (const [key, v] of Object.entries(out)) setSkill(S, key, v, now, { m: now }); if (Object.keys(out).length) S.tests[`t${now}`] = { v: Object.fromEntries(Object.entries(out).map(([a, b]) => [a, Math.round(b * 100) / 100])), u: now }; save(); track({ did: "test", blocks: 1 });
    s.clear(); s.kb.hidden = true; const sum = summary(out); if (!sum) { put(s.body, h("p.mid.msg", "Усі частини пропущено, тож рівень не виміряно.")); return put(s.tools, h("button.btn.main", { onclick: exit }, "Готово")); }
    S.prefs.start = { v: startUnit(sum.overall).id, u: now }; if (out.jazz !== undefined || !S.prefs.startJazz) S.prefs.startJazz = { v: startJazz(out.jazz ?? 0).id, u: now }; save();
    const u = nextLesson(), gr = GRADES[gradeNow()].name;
    put(s.body, h("div.mid.stack.lg", { style: { "max-width": "720px" } }, h("div", h("h1", sum.level.name), h("p", sum.level.about)), profile(out, sum.weak), h("div.stack", sum.weak.length ? h("p", `Найбільше тебе зараз стримує: ${sum.weak.map((x) => SKILL_UA[x].toLowerCase()).join(" і ")}. План дня даватиме цьому більше часу.`) : h("p", "Навички розвинені рівномірно. План дня чергуватиме їх."), h("p", u ? `Далі шлях веде до уроку «${u.title}». Етап: ${gr}.` : "Усі уроки шляху пройдено."), sum.missing.length ? h("p.soft", `Не виміряно: ${sum.missing.map((x) => SKILL_UA[x].toLowerCase()).join(", ")}.`) : null, h("p.soft.small", "Оцінка орієнтовна, з похибкою приблизно пів рівня. Це не іспит. Повтори за два-три тижні, щоб побачити зміни."))));
    put(s.tools, plan ? h("button.btn.main", { onclick: exit }, "Далі за планом") : [h("button.btn", { onclick: exit }, "До плану на сьогодні"), u ? h("a.btn.main", { href: `#/course/${u.unit}` }, "Відкрити розділ") : null]);
  };
  begin();
}

const TASK = {
  reading(s, L, r, add) {
    const it = readingItem(L, r); s.clear(); const kb = keyboard(fitRange(Math.min(...it.answer, it.clef === "R" ? 60 : 45), Math.max(...it.answer, it.clef === "R" ? 77 : 62), 14)); put(s.kb, kb.el); kb.el.style.height = "100%"; expect(it.answer); kb.ensure(it.answer);
    const t0 = performance.now(), got = new Set(); let over = false, id;
    const off = listen((e) => { kb.down(e.midi, e.type === "on"); if (e.type !== "on" || over) return; s.beat(); got.add(e.midi); kb.mark(e.midi, "hR"); if (!it.answer.includes(e.midi)) return fin(0); if (it.answer.every((m) => got.has(m))) { const sec = (performance.now() - t0) / 1000; fin(sec < it.limit ? 1 : sec < it.limit * 2 ? 0.6 : 0.35); } });
    const fin = (v) => { if (over) return; over = true; clearTimeout(id); setTimeout(() => add(v, it.guess), 260); };
    s.once.push(off, () => { clearTimeout(id); kb.destroy(); });
    put(s.body, h("div.mid.stack", h("p.big-q", it.answer.length > 1 ? "Натисни ці ноти" : "Натисни цю ноту"), staff(it.notes, it.clef, it.fifths))); put(s.tools, h("button.btn.quiet", { onclick: () => fin(0) }, "Не знаю"));
  },
  rhythm: (s, L, r, add) => rhythmTask(s, { score: rhythmSheet(L, r.int(1, 1e9), { bars: 2, two: L >= 4 && r() < 0.5 }), h: "Простукай ритм", tries: 1 }, (x) => add(x.acc > 0.88 ? 1 : x.acc > 0.75 ? 0.75 : x.acc > 0.55 ? 0.35 : 0)),
  ear(s, L, r, add) { const it = earItem(L, r); if (it.echo) return echoTask(s, { seq: it.echo, h: it.q, tries: 1 }, (a) => add(a >= 0.99 ? 1 : a > 0.7 ? 0.5 : 0, it.guess)); choice(s, { ...it, quick: true }, (a) => add(a, it.guess)); s.tools.append(h("button.btn.quiet", { onclick: () => add(0, 0) }, "Не знаю")); },
  harmony(s, L, r, add) { const it = harmonyItem(L, r); buildTask(s, it, (a) => add(a >= 1 ? 1 : 0, it.guess)); s.tools.append(h("button.btn.quiet", { onclick: () => add(0, it.guess) }, "Не знаю")); if (!it.opts) s.tools.firstElementChild.hidden = true; },
  memory(s, L, r, add) {
    const it = memoryItem(L, r); s.clear(); s.kb.hidden = true; let n = it.look, iv; const c = h("p.msg", ""), fin = () => { clearInterval(iv); echoTask(s, { seq: it.phrase, h: "Зіграй з пам'яті. Перша нота підсвічена", silent: true, tries: 1 }, (a) => add(a >= 0.99 ? 1 : a > 0.75 ? 0.5 : 0, 0.01)); };
    import("../core/score.js").then(({ fromNotes }) => import("./run.js").then(({ paperOf }) => { const sc = fromNotes({ title: "Мелодія", key: "C", time: "4/4", tempo: 80 }, it.phrase.map((m, i) => ({ t: i * 480, d: 480, midi: m, hand: "R" }))); put(s.body, h("div.mid.stack", h("p.big-q", "Запам'ятай мелодію"), paperOf(sc, { fingers: false }), c)); const tick = () => { c.textContent = `Ще ${n} с`; if (n-- <= 0) fin(); }; tick(); iv = setInterval(tick, 1000); s.once.push(() => clearInterval(iv)); s.beat(); })); put(s.tools, h("button.btn.main", { onclick: fin }, "Запам'ятав"));
  },
  jazz(s, L, r, add) { const it = jazzItem(L, r), sc = (a) => add(a >= 1 ? 1 : 0, it.guess); if (it.opts) choice(s, { ...it, hear: it.feel ? () => feel(it.feel) : null, quick: true }, sc); else buildTask(s, it, sc); s.tools.append(h("button.btn.quiet", { onclick: () => add(0, it.guess) }, "Не знаю")); if (!it.opts) s.tools.firstElementChild.hidden = true; },
  play: (s, L, r, add) => sightTask(s, { level: L, seed: r.int(1, 1e9), h: "Зіграй з листа" }, ({ rep }) => add(rep.score >= 0.88 ? 1 : rep.score >= 0.72 ? 0.7 : rep.score >= 0.5 ? 0.3 : 0)),
};

/** Профіль навичок: по вісім поділок на кожну. */
export function profile(vals, weak = []) {
  return h("div.prof", [...SKILLS, ...(vals.jazz !== undefined && vals.jazz !== null ? ["jazz"] : [])].map((k) => { const v = vals[k], no = v === undefined || v === null; return h(`div.p${no ? ".none" : ""}${weak.includes(k) ? ".weak" : ""}`, h("span", SKILL_UA[k]), h("div.t", { role: "img", "aria-label": no ? "ще не виміряно" : `${v.toFixed(1)} з 8` }, Array.from({ length: 8 }, (_, i) => h("i", { style: { "--f": `${Math.max(0, Math.min(1, (v || 0) - i)) * 100}%` } }))), h("b.num", no ? "–" : v.toFixed(1).replace(".", ","))); }));
}
void icon; void dialog; void seqScore; void chordMatch; void sightSheet;
