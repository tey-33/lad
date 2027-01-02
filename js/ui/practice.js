// Робота над твором: вільна гра, підказаний наступний крок, тренер складного місця.
import { h, put, icon, seg, toast, pct, dialog } from "./dom.js";
import { wordsOf } from "../core/character.js";
import { stage, soulOf, tempoCtl, resultCard, doneNotes, closeStage, reveal, shiftBox, wrongText } from "./stage.js";
import { Run } from "./run.js";
import { weakSpot, heatOf, PassageCoach, slowest } from "../core/evaluate.js";
import { review, dayNum } from "../core/srs.js";
import { nudge } from "../core/state.js";
import { S, save, saveLocal, track, local } from "../core/store.js";
import { needsOf, missing, rhythmOf } from "../core/needs.js";
import { rawScore, getScore, metaOf, keysNow } from "./repo.js";
import { partsOf, nextTask, stepOf, record, partDone, startRatio, passed, GOOD } from "../core/parts.js";
import { pieceStage } from "../core/plan.js";
import { KEYS, barNo } from "../core/score.js";
import { input } from "../audio/input.js";

export const piece = (id) => S.pieces[id] || {};
export function patchPiece(id, p) { S.pieces[id] = { ...S.pieces[id], ...p, u: Date.now() }; save(); }

const HAND = { R: "права рука", L: "ліва рука", both: "обидві руки" };
/** Що саме зараз робити й навіщо: два короткі речення для новачка. */
function taskText(t, score, bpm) {
  const no = (b) => barNo(score, b);
  const all = partsOf(score), many = all.count > 1, u = t.part === null ? null : all[t.part], bars = `такти ${no(t.from)}–${no(t.to)}`;
  const head = t.kind === "join" ? `Разом частини ${all[t.part - 1].n} і ${u.n}, ${bars}` : t.kind === "recall" ? `Пригадаємо частину ${u.n}, ${bars}` : u && many ? `Частина ${u.n} з ${all.count}, ${bars}` : "Уся п'єса";
  const two = u ? u.R && u.L : true, one = u && !two ? HAND[u.R ? "R" : "L"] : null, cap = (x) => x[0].toUpperCase() + x.slice(1);
  const body = { hand: `${cap(HAND[t.hand])}, без метронома. Застосунок чекає на кожну ноту, тож не поспішай.`, both: `${cap(one || "обидві руки разом")}, без метронома. Застосунок чекає, доки зіграєш кожну ноту.`, tempo: `${cap(one || "обидві руки")} під метроном, темп ${bpm}. Спершу прозвучить відлік.`, join: `Дві вивчені частини без зупинки між ними, темп ${bpm}.`, recall: `Починаємо з того, що вже виходило: так воно закріплюється. Темп ${bpm}.`, whole: `Від початку до кінця, темп ${bpm}. Помилка не привід зупинятися.`, solo: `У справжньому темпі ${bpm}, без підказок і пальців.`, exam: `Зіграй від початку до кінця в темпі ${bpm}, без підказок. Вийде чисто, і вчити його по частинах не треба: твір одразу вважатиметься вивченим.`, ready: wordsOf(score.id) && input.source === "midi" && !(piece(score.id).soul >= 0.8) ? "Ноти готові. Тепер працюємо над характером: після гри застосунок скаже, що ще змінити в дотику й силі." : "П'єса готова. Грай для задоволення, а план нагадає, коли її повторити." }[t.kind];
  return [head, body];
}
const GO = (t, was, score) => { const n = t.part === null ? 0 : partsOf(score)[t.part].n; if (t.kind === "whole") return was?.kind === "whole" ? "Далі: трохи швидше" : "Далі: уся п'єса"; if (t.kind === "solo") return "Далі: без підказок"; if (t.kind === "join") return "Далі: дві частини разом"; if (was && (was.part !== t.part || was.kind === "join" || was.kind === "recall")) return `Далі: частина ${n}`; return { hand: t.hand === "L" ? "Далі: ліва рука" : "Далі: права рука", both: "Далі: обидві руки", tempo: was?.kind === "tempo" ? "Далі: швидше" : "Далі: під метроном" }[t.kind]; };
const same = (a, b) => a && b && a.kind === b.kind && a.part === b.part && a.hand === b.hand && a.ratio === b.ratio;
/** Один раз питаємо про інструмент, якщо у творі є ноти за межами короткої клавіатури. */
function askKeys(done) {
  const d = dialog("Скільки клавіш на твоєму інструменті?", h("p", "У цьому творі є дуже низькі або дуже високі ноти. Якщо таких клавіш немає, застосунок перенесе їх на октаву ближче."), h("div.row", [[61, "61"], [76, "76"], [88, "88"]].map(([v, t]) => h("button.btn", { onclick: () => { S.prefs.keys = { v, u: Date.now() }; save(); d.close(); } }, t))), h("p.soft.small", "Порахуй усі клавіші, білі й чорні. Змінити відповідь можна в налаштуваннях."));
  d.addEventListener("close", done, { once: true });
}

let asked = false;
export function openPiece(id, { cold = false, exit, onDone, plan = 0 } = {}) {
  const score = getScore(id), meta = metaOf(id); if (score && !keysNow() && !asked && (score.lo < KEYS[61][0] || score.hi > KEYS[61][1])) { asked = true; return askKeys(() => openPiece(id, { cold, exit, onDone, plan })); } if (!score) { toast("Цього твору вже немає."); return exit?.(); }
  const no = (b) => barNo(score, b), s = stage({ title: meta.title, exit }), two = score.usesR && score.usesL, last = score.bars.length - 1;
  if (cold) return coldTry(s, id, score, meta, exit, onDone);
  const st = { hand: "both", mode: "wait", hints: 2, bpm: Math.max(36, Math.round(score.tempo * 0.6)), from: 0, to: last, pick: null };
  let auto = plan && piece(id).weak, played = false; // у занятті дня починаємо з місця, яке не вийшло
  const miss = missing(S, needsOf(rawScore(id))), units = partsOf(score), today = dayNum(), find = () => nextTask(score, piece(id), { today, recall: !!plan }); let task = null, free = false, fails = 0;
  const floor = () => slowest(score.tempo, piece(id).pace), lift = (p, k, lv, x) => { const d = `up.${k}`; if (x >= 0.8 && p[d] === today) return; const a = S.skills[k]?.v ?? 0; if (nudge(S, k, lv, x) > a) p[d] = today; }; // той самий твір підіймає рівень раз на день, скільки б разів його не зіграти
  const take = (t) => { if (!same(t, task)) fails = 0; task = t; free = false; Object.assign(st, { hand: t.hand, mode: t.mode, hints: t.hints, from: t.from, to: t.to, pick: null }); if (t.ratio) st.bpm = Math.max(floor(), Math.round(score.tempo * t.ratio)); }; take(find());

  const main = () => {
    s.clear(); s.help("piece", true); const info = h("p.msg"), paper = h("div.paper"), out = h("div"), guide = h("div.panel.guide"); put(s.body, guide, info, paper, out);
    const run = (s.run = new Run(paper, s.kb, { score, ...st, fingers: st.hints > 0, onBar: (b) => {
      if (run.state !== "idle") return; free = true; if (st.pick === null || b < st.pick) { st.pick = b; st.from = b; st.to = b; say(`Такт ${no(b)}. Торкнись останнього такту уривка.`); } else { st.to = b; st.pick = null; say(`Уривок: такти ${no(st.from)}–${no(st.to)}.`); } run.set({ from: st.from, to: st.to }); drawTools(); drawGuide();
    } }));
    const say = (t, c = "") => { info.textContent = t; info.className = `msg ${c}`; };
    const drawGuide = () => {
      const p = piece(id), [head, body] = free ? ["Вільна гра", `${st.from || st.to < last ? `Такти ${no(st.from)}–${no(st.to)}` : "Уся п'єса"}, ${HAND[st.hand]}. Зроблене зарахується частинам, які ввійшли в уривок.`] : taskText(task, score, st.bpm);
      put(guide, h("div.stack", { style: { gap: "4px" } }, h("h2", head), h("p", body), wordsOf(id) && (free ? st.mode === "tempo" : ["tempo", "join", "recall", "whole", "solo", "ready"].includes(task.kind)) ? h("p.soft", `Характер: ${wordsOf(id)}. «Приклад» так і грає.`) : null, miss.length ? h("p.soft.small", `Ще не вчили: ${miss.map((m) => m.text).join("; ")}.`) : null, score.moved ? h("p.soft.small", "Ноти, для яких на твоєму інструменті немає клавіш, перенесено на октаву.") : null),
        free || task.kind === "exam" ? h("button.btn", { onclick: () => { take(find()); main(); } }, free ? "Повернутися до порядку" : "Вчити по кроках") : pieceStage(p) === "new" ? h("button.btn", { onclick: () => { take({ part: null, from: 0, to: last, kind: "exam", hand: "both", mode: "tempo", hints: 0, ratio: 1 }); main(); } }, "Я вже граю цей твір") : null,
        units.count > 1 ? h("div.parts", { role: "group", "aria-label": "Частини твору" }, units.filter((u) => u.same === undefined).map((u) => { const ok = partDone(score, p, u), cur = !free && task.part === u.i; return h(`button${ok ? ".ok" : ""}${cur ? ".cur" : ""}`, { "aria-label": `Частина ${u.n}, такти ${no(u.from)}–${no(u.to)}${ok ? ", вивчено" : ""}`, "aria-current": cur ? "step" : null, onclick: () => { if (run.state !== "idle") return; take(stepOf(score, piece(id), u)); main(); } }, String(u.n)); })) : null);
      const strip = guide.querySelector(".parts"), cur = strip?.querySelector(".cur"); if (cur) strip.scrollLeft = cur.offsetLeft - strip.offsetLeft - 90;
    };
    const show = () => { const m = units.count > 1 && st.from ? run.svg?.querySelector(`.mbar[data-bar="${st.from}"]`) : null, box = paper.closest(".s-body"); if (m && box) { box.scrollTop += m.getBoundingClientRect().top - box.getBoundingClientRect().top - 12; paper.scrollLeft += m.getBoundingClientRect().left - paper.getBoundingClientRect().left - 12; } };
    const go = () => {
      put(out); say(""); s.beat(); if (run.state !== "idle") { run.stop(); say("Зупинено."); return drawTools(); }
      run.set({ hand: st.hand, from: st.from, to: st.to, hints: st.hints, fingers: st.hints > 0 });
      const cb = { count: (n) => say(n ? String(n) : ""), wrong: (r) => { s.beat(); say(wrongText(r), "bad"); }, step: () => { s.beat(); say(""); }, done: (rep) => { s.beat(); finish(rep); } };
      if (st.mode === "wait") { run.wait(cb); say("Зіграй виділену ноту. Застосунок чекає."); } else run.tempo(st.bpm, cb, { echoHand: st.hand !== "both" });
      drawTools();
    };
    const finish = (rep) => {
      if (rep.shift) { put(out, shiftBox(rep.shift)); say(""); drawTools(); return reveal(out); }
      doneNotes(rep); const whole = st.from === 0 && st.to === last, was = free ? null : task, p = { ...piece(id), on: true }, k = !two ? "both" : st.hand;
      const w = weakSpot(rep, score.bars.length, p.heat); p.heat = heatOf(p.heat, rep); p.cnt = p.cnt?.d === today ? { d: today, n: p.cnt.n + (whole ? 1 : 0) } : { d: today, n: whole ? 1 : 0 };
      if (rep.mode === "wait" && rep.pace && k === "both") p.pace = rep.pace;
      p.weak = w ? { from: w.from, to: w.to, hand: st.hand, a: no(w.from), b: no(w.to) } : whole || (p.weak && st.from <= p.weak.from && st.to >= p.weak.to) ? null : p.weak;
      Object.assign(p, record(score, p, rep, { hand: k, from: st.from, to: st.to, bpm: st.bpm, today, kind: was?.kind }));
      if (whole) { p[k] = Math.max(p[k] || 0, rep.score); if (rep.mode === "tempo" && k === "both") { if (passed(rep)) p.tempo = Math.max(p.tempo || 0, st.bpm / score.tempo); if (passed(rep) && rep.score >= 0.88 && st.bpm >= score.tempo * 0.95 && st.hints === 0) p.solo = true; if (st.hints === 0) { lift(p, "play", meta.level, rep.score * Math.min(1, st.bpm / score.tempo)); if (rep.pitch >= 0.85 && Number.isFinite(rep.rhythm)) lift(p, "rhythm", rhythmOf(needsOf(rawScore(id))), rep.rhythm); } } }
      const soul = soulOf(rep, score); if (soul && whole && k === "both" && !soul.flat) p.soul = Math.max(p.soul || 0, soul.score);
      p.last = Date.now(); if (whole && k === "both" && !p.card && rep.score >= GOOD) p.card = review(null, 2);
      patchPiece(id, p); track({ did: `piece:${id}` }); played = true;
      if (units.count > 1 && p.got === p.of && !p.card) { p.card = review(null, 2); patchPiece(id, { card: p.card }); }
      if (k === "both" && rep.mode === "tempo") { if (passed(rep)) { if (p.ask) { p.ask = null; patchPiece(id, { ask: null }); } } else if (!p.tempo && rep.score < 0.7) { p.ask = Math.max(0.35, Math.round(Math.min(p.ask || 1, (Math.min(st.bpm, rep.pace || st.bpm) / score.tempo) * (rep.pace < st.bpm * 0.93 ? 1 : 0.9)) * 100) / 100); patchPiece(id, { ask: p.ask }); } }
      const easier = Math.max(floor(), rep.pace && rep.pace < st.bpm * 0.93 ? rep.pace : Math.round(st.bpm * 0.85)), exam = was?.kind === "exam" && !passed(rep), nx = was ? find() : null, end = nx?.kind === "ready", on = nx && !end && !exam && !same(nx, was) && !(nx.kind === was.kind && nx.part === was.part && nx.ratio < was.ratio), lower = was && was.mode === "tempo" && !on && !end && (exam || ++fails >= 2 || rep.pace < st.bpm * 0.93) && easier < st.bpm;
      const act = [on ? h("button.btn.main", { onclick: () => { take(nx); main(); } }, GO(nx, was, score)) : null, lower ? h("button.btn.main", { onclick: () => { st.bpm = easier; drawGuide(); go(); } }, `Повільніше: ${easier}`) : null, w ? h("button.btn", { class: on || lower ? "" : "main", onclick: () => coach(w) }, w.from === w.to ? `Відпрацювати такт ${no(w.from)}` : `Відпрацювати такти ${no(w.from)}–${no(w.to)}`) : null, exam ? h("button.btn", { onclick: () => { take(find()); main(); } }, "Вчити по кроках") : null, was ? null : nextBtn(rep, whole), h("button.btn", { class: on || lower || w ? "" : "main", onclick: go }, "Ще раз"), rep.mode === "tempo" && run.tape?.length ? h("button.btn", { onclick: () => { if (run.state !== "idle") { run.stop(); return drawTools(); } run.replay(drawTools); drawTools(); } }, icon("ear"), "Послухати себе") : null];
      const known = rep.mode === "wait" && whole && k === "both" && rep.score >= 0.95 && !on, tired = p.cnt.n >= 8 && !end;
      const note = known ? "Ноти вже в руках. Далі допоможе лише метроном: перемкни режим на «У темпі» й почни повільно." : tired ? `Сьогодні це вже ${p.cnt.n}-й раз. Мозок закріпить зроблене вночі, тож зараз корисніше взяти інше, а сюди повернутися завтра.` : null;
      put(out, resultCard(rep, { score, extra: h("div.stack", note ? h("p", note) : null, end ? h("p", "П'єса готова. План дня нагадає, коли зіграти її знову.") : exam ? h("p", "Щоб зарахувати весь твір, потрібно 85 % і без зупинок. Можна спробувати повільніше: зіграні частини теж зарахуються.") : was && !on ? h("p.soft", was.mode === "tempo" ? "Щоб іти далі, потрібно 85 % і без зупинок." : "Щоб іти далі, потрібно 85 %.") : null, h("div.row", act)) })); say(""); drawGuide(); drawTools(); reveal(out); onDone?.(rep);
    };
    const nextBtn = (rep, whole) => {
      if (rep.mode === "tempo" ? !passed(rep) : rep.score < 0.85) return null; let t, f;
      if (two && st.hand === "R" && whole) { t = "Тепер ліва рука"; f = () => { st.hand = "L"; }; } else if (two && st.hand === "L" && whole) { t = "Тепер разом"; f = () => { st.hand = "both"; }; }
      else if (st.mode === "wait") { const b = Math.max(floor(), Math.round(score.tempo * (piece(id).tempo || startRatio(score, piece(id))))); t = `Тепер під метроном, темп ${b}`; f = () => { st.mode = "tempo"; st.hints = 1; st.bpm = b; }; } else if (st.bpm < score.tempo) { const b = Math.min(score.tempo, Math.round(st.bpm * 1.12)); t = `Швидше: ${b}`; f = () => { st.bpm = b; }; } else if (st.hints > 0) { t = "Без підказок"; f = () => { st.hints = 0; }; }
      return t ? h("button.btn", { class: rep.score > 0.95 ? "main" : "", onclick: () => { f(); run.set({ hand: st.hand, hints: st.hints }); go(); } }, t) : null;
    };
    const coach = (w) => { const from = { ...st }; runCoach(s, { score, hand: st.hand, from: w.from, to: w.to, target: st.mode === "tempo" ? st.bpm : Math.round(score.tempo * 0.8), start: Math.round((st.mode === "tempo" ? st.bpm : score.tempo * 0.8) * 0.65), done: () => { const heat = { ...piece(id).heat }; for (let b = w.from; b <= w.to; b++) if (heat[b]) heat[b] = Math.round(heat[b] * 50) / 100; patchPiece(id, { on: true, weak: null, heat, last: Date.now() }); track({ did: `piece:${id}` }); played = true; Object.assign(st, from); if (!free) take(find()); main(); }, back: main, credit: () => { track({ did: `piece:${id}` }); played = true; } }); };
    const drawTools = () => {
      const busy = run.state !== "idle", part = st.from > 0 || st.to < last;
      const small = matchMedia("(max-width: 760px), (max-height: 460px)").matches, opts = () => [
          two ? opt("Рука", seg([["L", "Ліва"], ["both", "Обидві"], ["R", "Права"]], st.hand, (v) => { st.hand = v; free = true; run.set({ hand: v }); drawGuide(); }, "Рука")) : null,
          opt("Режим", seg([["wait", "Чекає на мене"], ["tempo", "У темпі"]], st.mode, (v) => { st.mode = v; free = true; drawGuide(); if (v === "tempo" && st.hints === 2) st.hints = 1; redraw(); }, "Режим")),
          st.mode === "tempo" ? tempoCtl(() => st.bpm, (v) => { st.bpm = v; }, Math.max(160, Math.round(score.tempo * 1.3))) : null,
          opt("Підказки", seg([[2, "Підказки"], [1, "Після помилки"], [0, "Без них"]], st.hints, (v) => { st.hints = v; run.set({ hints: v, fingers: v > 0 }); }, "Підказки")),
          score.chg ? opt("Супровід", seg([[true, "З бендом"], [false, "Сам"]], local.band !== false, (v) => { local.band = v; saveLocal(); if (v && input.source === "mic" && !local.phones) toast("Мікрофон чує бенд із динаміка. Надягни навушники й увімкни їх у налаштуваннях.", 5000); }, "Супровід")) : null];
      const opt = (t, c) => (small ? h("div.stack", { style: { gap: "6px" } }, h("span.soft.small", t), c) : c), box = h("div.stack.lg"), redraw = () => { if (small) put(box, opts()); drawTools(); };
      const open = () => { put(box, opts()); const d = dialog("Як грати", box, h("button.btn.main", { onclick: () => d.close() }, "Готово")); d.addEventListener("close", drawTools); };
      put(s.tools, h("button.btn.main", { onclick: go }, icon(busy ? "stop" : "play"), busy ? "Стоп" : "Грати"),
        busy ? null : [h("button.btn", { onclick: () => { put(out); run.set({ hand: st.hand, from: st.from, to: st.to }); run.demo(st.mode === "tempo" ? st.bpm : Math.round(score.tempo * 0.8), drawTools); drawTools(); } }, icon("ear"), "Приклад"),
          small ? h("button.btn", { onclick: open }, `${two ? { L: "Ліва", R: "Права", both: "Обидві" }[st.hand] + ", " : ""}${st.mode === "wait" ? "чекає" : `темп ${st.bpm}`}`) : opts(),
          part ? h("button.btn.quiet", { onclick: () => { st.from = 0; st.to = last; st.pick = null; free = true; run.set({ from: 0, to: last }); drawTools(); drawGuide(); } }, "Уся п'єса") : null,
          piece(id).weak ? h("button.btn", { onclick: () => coach(piece(id).weak) }, `Складне місце: ${no(piece(id).weak.from)}–${no(piece(id).weak.to)}`) : null,
          plan && played ? h("button.btn", { class: Date.now() - s.t0 > plan * 6e4 ? "main" : "", onclick: exit }, "Далі за планом") : null]);
    };
    drawTools(); drawGuide(); setTimeout(show, 60); if (auto) { const w = auto; auto = null; coach(w); }
  };
  main();
}

/** Перша спроба без розігріву: чесна перевірка того, що закріпилося. */
function coldTry(s, id, score, meta, exit, onDone) {
  const paper = h("div.paper"), info = h("p.msg", "Одна спроба, без розігріву й підказок. Помилка тут корисна: вона покаже, що повторити."), out = h("div"), p = piece(id), bpm = Math.max(slowest(score.tempo, p.pace), Math.round(score.tempo * Math.min(1, p.tempo || startRatio(score, p))));
  put(s.body, info, paper, out); const run = (s.run = new Run(paper, s.kb, { score, hints: 0, fingers: false }));
  put(s.tools, h("button.btn.main", { onclick: () => { put(s.tools); run.tempo(bpm, { count: (n) => { info.textContent = n || ""; }, done: (rep) => {
    doneNotes(rep); const g = rep.score >= 0.92 ? 3 : rep.score >= 0.8 ? 2 : rep.score >= 0.6 ? 1 : 0, card = review(p.card, g), w = weakSpot(rep, score.bars.length, p.heat);
    patchPiece(id, { card, last: Date.now(), heat: heatOf(p.heat, rep), weak: w ? { from: w.from, to: w.to, hand: "both", a: barNo(score, w.from), b: barNo(score, w.to) } : null }); track({ did: `cold:${id}` });
    const d = card.due - dayNum();
    info.textContent = ""; put(out, resultCard(rep, { score, title: g >= 2 ? "Закріпилось" : "Ще не закріпилось", extra: h("div.stack", h("p", d > 0 ? `Наступна перевірка через ${d} дн.` : "Повернемось до п'єси вже сьогодні."), h("div.row", w ? h("button.btn.main", { onclick: () => runCoach(s, { score, hand: "both", from: w.from, to: w.to, target: bpm, done: exit, back: exit }) }, "Відпрацювати слабке місце") : null, h("button.btn", { onclick: exit }, "Готово"))) })); reveal(out); onDone?.(rep);
  } }); } }, icon("play"), `Почати, темп ${bpm}`));
}

/** Тренер уривка: повільно до чистого, тоді швидше, тоді назад у контекст. */
export function runCoach(s, { score, hand, from, to, target, start, done, back, credit }) {
  s.clear(); const no = (b) => barNo(score, b), c = new PassageCoach(target, start, slowest(score.tempo, piece(score.id)?.pace)), paper = h("div.paper"), info = h("p.msg", ""), stat = h("div.row.between.panel"); let paused = true, auto;
  put(s.body, stat, info, paper);
  const mini = () => ({ from: c.stage === "context" ? Math.max(0, from - 1) : from, to: c.stage === "context" ? Math.min(score.bars.length - 1, to + 1) : to });
  const run = (s.run = new Run(paper, s.kb, { score, hand, from, to, hints: 1 })); s.once.push(() => clearTimeout(auto));
  const draw = () => { const need = c.stage === "context" ? 1 : c.bpm >= c.target ? 3 : 2; put(stat, h("div", h("h3", c.stage === "context" ? "Повертаємо в п'єсу" : `Темп ${c.bpm} з ${c.target}`), h("p.soft.small", c.stage === "context" ? "Той самий уривок разом із сусідніми тактами." : "Чисто поспіль, тоді швидше.")), h("span.streak", { role: "img", "aria-label": `${c.streak} із ${need}` }, Array.from({ length: need }, (_, i) => h(`i${i < c.streak ? ".f" : ""}`))));
    put(s.tools, paused ? h("button.btn.main", { onclick: () => { paused = false; go(); } }, icon("play"), "Почати") : h("button.btn", { onclick: () => { paused = true; clearTimeout(auto); run.stop(); draw(); } }, icon("stop"), "Пауза"), paused ? h("button.btn", { onclick: () => { run.set(mini()); run.demo(c.bpm); } }, icon("ear"), "Приклад") : null, h("button.btn.quiet", { onclick: back }, "Назад до п'єси")); };
  const go = () => { draw(); run.set({ ...mini(), hints: c.fails ? 2 : c.streak ? 0 : 1 }); run.tempo(c.bpm, { count: (n) => { info.className = "msg"; info.textContent = n ? String(n) : ""; }, done: (rep) => {
    doneNotes(rep); const heardAny = rep.missed < rep.total; if (heardAny) s.beat(); else if (++idle >= 2) { paused = true; info.textContent = "Не чую гри. Натисни «Почати», коли будеш готовий."; idle = 0; return draw(); }
    const r = c.result(rep); if (heardAny && c.reps === 3) credit?.(); const T = { again: "Чисто. Ще раз так само.", faster: `Чисто. Піднімаємо до ${c.bpm}.`, slower: `Сповільнимось до ${c.bpm}. Мета: правильно, а не швидко.`, retry: rep.missed || rep.extra.length ? "Подивись на червоне й спробуй ще." : "Ноти правильні, вирівняй ритм.", context: "Є. Тепер разом із сусідніми тактами.", done: "Уривок на місці." };
    info.textContent = T[r]; info.className = `msg ${["retry", "slower"].includes(r) ? "bad" : "ok"}`;
    if (r === "done") { paused = true; put(stat, h("div", h("h2", "Складне місце пройдено"), h("p", `${c.reps} спроб, з них чистих ${c.good}. Завтра перевіримо на холодну: ніч закріплює краще за ще сто повторів.`))); return put(s.tools, h("button.btn.main", { onclick: done }, "Далі")); }
    draw(); auto = setTimeout(() => { if (!paused) go(); }, 1700);
  } }); }; let idle = 0;
  draw(); info.textContent = `Такти ${no(from)}–${no(to)}. Починаємо повільно.`;
}
export { closeStage, input, pct, local };
