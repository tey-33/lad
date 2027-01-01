// «Дотик»: гучність і зв'язність через кабель. Після кожної спроби видно силу кожної ноти стовпчиками.
import { h, put, icon, pct } from "./dom.js";
import { tempoCtl, reveal, doneNotes, sourceDialog } from "./stage.js";
import { Run } from "./run.js";
import { TOUCH, touchScore, judgeTouch } from "../core/touch.js";
import { input } from "../audio/input.js";

const KINDS = Object.keys(TOUCH), NEED = 3;
export function touchDrill(s, { kinds, part } = {}, done) {
  const day = Math.floor(Date.now() / 864e5), list = kinds || [0, 1, 2].map((k) => KINDS[(day * 3 + k) % KINDS.length]); let i = part?.i || 0, sum = part?.sum || 0;
  const noCable = () => { s.clear(); s.kb.hidden = true; put(s.body, h("div.mid.stack.lg", { style: { "max-width": "600px" } }, h("h2", "Тут потрібен кабель"), h("p", "Силу натиску й мить, коли відпускаєш клавішу, інструмент передає лише через USB (MIDI). Мікрофон цього надійно не чує."), h("p", "Без кабелю те саме можна перевірити на слух: ", h("a", { href: "#/self/touch" }, "зв'язно й уривчасто"), ", ", h("a", { href: "#/self/phrase" }, "гучність і дихання"), ".")));
    put(s.tools, h("button.btn", { onclick: () => done({ acc: 0.8, text: "Сьогодні без вимірювання дотику." }) }, "Пропустити"), h("button.btn.main", { onclick: () => sourceDialog(() => input.source === "midi" && step()) }, "Під'єднати")); };
  const step = () => {
    if (input.source !== "midi") return noCable(); if (i >= list.length) return done({ acc: sum / list.length, text: `Вправ: ${list.length}. Середній результат ${pct(sum / list.length)}.` });
    s.clear(); s.help("touch"); const k = list[i], T = TOUCH[k], score = touchScore(k), info = h("p.msg", T.p), paper = h("div.paper"), out = h("div"); let bpm = T.bpm, best = 0, tries = 0; s.setDots(list.length, i);
    put(s.body, h("h2", T.h), info, paper, out); const run = (s.run = new Run(paper, s.kb, { score, hints: 1 }));
    const next = () => { sum += best; i++; part?.keep(i, sum); step(); };
    const idle = (ok) => put(s.tools, h("button.btn", { class: ok ? "" : "main", onclick: go }, icon("play"), tries ? "Ще раз" : "Грати"), tries ? null : h("button.btn", { onclick: () => run.demo(bpm) }, icon("ear"), "Які ноти"), tempoCtl(() => bpm, (v) => { bpm = v; }, 120), h("button.btn", { class: ok ? "main" : "quiet", onclick: next }, tries ? "Далі" : "Пропустити"));
    const go = () => { put(out); put(s.tools, h("button.btn", { onclick: () => { run.stop(); info.textContent = T.p; idle(false); } }, icon("stop"), "Стоп")); run.tempo(bpm, { count: (n) => { info.className = "msg"; info.textContent = n || ""; }, done: (rep) => {
      doneNotes(rep); tries++; const ns = rep.notes.filter((n) => n.vel); info.className = "msg"; info.textContent = ""; if (ns.length) s.beat();
      if (!rep.cable || ns.length < rep.total * 0.8) { info.textContent = ns.length ? "Спершу самі ноти: зіграй їх повільніше, дотик перевіримо потім." : "Не чую гри через кабель."; return idle(false); }
      // час подій рахуємо в темпі вправи, щоб половини фрази ділилися правильно
      const q = bpm / T.bpm, r = judgeTouch(k, ns.map((n) => ({ ...n, at: n.at * q }))); best = Math.max(best, r.score); if (r.flat && tries >= 1) best = Math.max(best, 0.6);
      put(out, h("div.res.panel", h("h2", r.ok ? "Вийшло" : tries < NEED ? "Спробуй ще" : "Повернемось до цього іншим разом"), h("p", r.text), bars(rep.notes))); reveal(out); idle(r.ok || tries >= NEED);
    } }); };
    idle(false);
  };
  step();
}
/** Сила кожної ноти стовпчиком: права й ліва рука кольорами клавіатури. */
function bars(ns) { const a = [...ns].sort((x, y) => x.at - y.at || x.midi - y.midi); return h("div", h("div.vels", { role: "img", "aria-label": `Сила нот за порядком: ${a.map((n) => n.vel || "немає").join(", ")}` }, a.map((n) => h(`i.${n.hand}`, { style: { height: `${Math.max(2, ((n.vel || 0) / 127) * 100)}%` } }))), h("p.soft.small", a.some((n) => n.hand === "L") ? "Висота стовпчика: сила натиску. Права й ліва різного кольору." : "Висота стовпчика: сила натиску.")); }
