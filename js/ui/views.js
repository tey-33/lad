// Сторінки: сьогодні, курс, твори, тренажери, прогрес, налаштування, метод.
import { h, put, icon, seg, dialog, toast, pct, plural } from "./dom.js";
import { S, save, local, saveLocal, sync, connect, disconnect, push, reset, restore, exportText, importText, device } from "../core/store.js";
import { pieceStage, teacherNote, begun } from "../core/plan.js";
import { daySum, dayCounts, streakInfo, SKILLS, SKILL_UA, skill } from "../core/state.js";
import { dayKey, DAY, isDue } from "../core/srs.js";
import { summary } from "../core/assess.js";
import { LESSONS, JAZZ, STAGES, lessonById } from "../content/course.js";
import { THEORY } from "../content/theory.js";
import { known, nextTheory } from "../core/teach.js";
import { doneCount } from "../core/state.js";
import { lessonAt, partOf } from "../core/part.js";
import { icsFor, googleUrl } from "../core/remind.js";
import { GRADES, part } from "../core/grades.js";
import { copies } from "../core/backup.js";
import { nextLesson, gradeNow, report, stageUnits, startFrom, techNow } from "./path.js";
import { allPieces, pieceMap, adoptAll, keysNow } from "./repo.js";
import { hasPiano, input, midiSupported } from "../audio/input.js";
import { openLesson } from "./lesson.js";
import { openPiece, patchPiece } from "./practice.js";
import { openDrill } from "./drills.js";
import { takesDialog, tunesDialog } from "./jazz.js";
import { planToday, startSession, startExtra, canExtra, launch, streakText, goalOf, measured, debtList, noPianoLeft, skipPiano } from "./session.js";
import { settle } from "../core/owe.js";
import { openAssessment, profile } from "./assessment.js";
import { sourceDialog } from "./stage.js";
import { fromMusicXML, fromMidi, unzipMxl, pack, guessLevel } from "../core/importers.js";
import { fromNotes } from "../core/score.js";
import qrcode from "../vendor/qrcode.mjs";

export const skillVals = () => Object.fromEntries([...SKILLS, "jazz"].map((k) => [k, skill(S, k)]));
const back = (hash) => () => { if (location.hash === hash) dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = hash; };
const pref = (k, d) => S.prefs[k]?.v ?? d;
const setPref = (k, v) => { S.prefs[k] = { v, u: Date.now() }; save(); };

/* ---------- Сьогодні ---------- */
export function today(el) {
  const mins = pref("minutes", 20), { blocks, cur, left, started } = planToday(), st = streakInfo(S), all = cur < 0;
  const title = all ? "На сьогодні все" : `${started ? "Лишилося" : "Сьогодні"} приблизно ${left} ${plural(left, "хвилина", "хвилини", "хвилин")}`, n = st.n;
  put(el, h("section.today.on-dark", local.wiped ? wipedNote(el) : null, h("div.today-head", h("div.stack", h("div.row", h("h1", title), n ? h(`span.strk${st.today ? ".on" : ""}`, `Стрік ${n} ${plural(n, "день", "дні", "днів")}`) : null), h("p.soft", all ? "Сон закріпить вивчене. Можна пограти щось для себе." : teacherNote(S, blocks)),
      h("div.row", all ? (canExtra() ? h("button.btn", { onclick: startExtra }, "Хочу ще") : null) : h("button.btn.main", { onclick: startSession }, icon("play"), started ? "Продовжити заняття" : "Почати заняття"))),
    h("div.row", seg([[10, "10 хв"], [20, "20 хв"], [35, "35 хв"]], mins, (v) => { setPref("minutes", v); today(el); }, "Тривалість"))),
    h("div.felt"), h("div.keys", blocks.map((b, i) => h(`button.pkey${b.done ? ".done" : ""}`, { onclick: () => launch(b) }, h("div.cap", i === cur ? h("span.now", { style: { color: "#fff" } }, started ? "Далі" : "Перше") : b.done ? h("span.tick", { style: { color: "#0a6446" } }, "Зроблено") : b.skip ? h("span", "Пропущено") : null, h("b", b.title), h("span", `${b.min} хв. ${b.done ? b.why : resume(b) || b.why}`)))))),
    owedBox(el, all),
    h("section.facts", h("div", h("h2", n ? `Стрік ${n} ${plural(n, "день", "дні", "днів")}` : "Стрік"), week(), h("p.soft", streakText(st), st.best > n ? ` Найдовший: ${st.best}.` : "")), h("div", h("h2", "Рівень"), levelLine())),
    h("p.soft", "Хочеш вибрати самостійно? ", h("a", { href: "#/course" }, "Курс"), ", ", h("a", { href: "#/pieces" }, "твори"), " і ", h("a", { href: "#/drills" }, "тренажери"), " завжди відкриті й теж рахуються у стрік. Незрозумілі слова пояснює ", h("a", { href: "#/words" }, "словничок"), "."),
    h("p.soft.small", "Чому заняття складене саме так: ", h("a", { href: "#/method" }, "на яких дослідженнях воно тримається"), "."));
}
/** Пропущене: нічого не губиться, і видно, що саме можна зробити просто зараз. */
function owedBox(el, all) {
  const list = debtList(), ready = list.filter((d) => d.now), left = all ? [] : noPianoLeft(), nl = (k) => `${k} ${plural(k, "завдання", "завдання", "завдань")}`;
  const off = left.length ? h("div.row", h("button.btn", { onclick: () => { skipPiano(); today(el); toast("Відкладено. Решту можна зробити без піаніно.", 4000); } }, "Зараз без піаніно"), h("span.soft", `Відкласти ${nl(left.length)}, для яких потрібен інструмент.`)) : null;
  if (!list.length) return off ? h("section", off) : null;
  return h("section.panel.stack", { id: "owed" }, h("h2", "Відпрацювати"), h("p.soft", hasPiano() && ready.length ? "Піаніно під'єднано, тож можна надолужити пропущене." : "Пропущене чекає тут. План повертає по одному завданню на день."),
    h("ul.list", list.map((d) => h("li.owed", h("button.item", { onclick: () => launch(d.b) }, h("div", h("b", d.b.title), h("span.soft", `${d.b.steps ? `Пропущених вправ: ${d.b.steps.length}. ` : ""}${d.now ? d.need === "time" || d.need === "mic" ? `${d.text}.` : "Можна зробити зараз." : `${d.text}.`}`))), h("button.btn.quiet", { "aria-label": `Прибрати зі списку: ${d.b.title}`, onclick: () => { settle(S, d.k); save(); today(el); } }, "Прибрати")))), off);
}
/** Завдання, яке минулого разу обірвалося посередині. */
function resume(b) {
  if (b.kind === "lesson") { const L = lessonById[b.lesson], i = lessonAt(S.lessons[b.lesson], L.steps.length).i; return i ? `Продовжиш із кроку ${i + 1} з ${L.steps.length}.` : ""; }
  const p = partOf(S, b.kind); return p?.i || p?.k ? "Продовжиш звідти, де було перервано." : "";
}
/** Прогрес зник через інший пристрій: або його стерли навмисно, або хтось має ключ. */
function wipedNote(el) {
  const at = new Date(local.wiped).toLocaleString("uk", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return h("div.alert", { role: "alert" }, h("p", h("b", "Спільний прогрес замінили з іншого місця. "), `Це сталося ${at}. Копію того, що було на цьому пристрої, збережено.`), h("p.soft", "Якщо це не твоя дія, видали ключ на ", h("a", { href: "https://github.com/settings/personal-access-tokens", target: "_blank", rel: "noopener" }, "GitHub"), ", поверни прогрес і під'єднай пристрої новим ключем."),
    h("div.row", h("button.btn.main", { onclick: async () => { const c = (await copies()).find((x) => x.why === "swap"); if (!c) return toast("Копії тут немає. Подивись на іншому пристрої."); await back2(c); today(el); } }, "Повернути прогрес"), h("button.btn", { onclick: () => { delete local.wiped; saveLocal(); today(el); } }, "Це моя дія")));
}
async function back2(c) { try { await restore(c); toast(`Повернуто прогрес: ${c.lessons} ${plural(c.lessons, "урок", "уроки", "уроків")}.`, 4000); } catch (e) { toast(e.message, 5000); } }
function week() { const d = [], now = Date.now(), wd = ["нд", "пн", "вт", "ср", "чт", "пт", "сб"], goal = pref("minutes", 20) * 60; for (let i = 6; i >= 0; i--) { const t = now - i * DAY, s = daySum(S, dayKey(t)); d.push(h(`div${i ? "" : ".is"}`, { title: `${Math.round(s.sec / 60)} хв` }, h("i", { style: { "--h": `${Math.min(100, (s.sec / goal) * 100)}%` } }), wd[new Date(t).getDay()], h("span", { style: { display: "block" } }, s.sec >= 30 ? `${Math.max(1, Math.round(s.sec / 60))} хв` : "–"))); } return h("div.week", d); }
/** П'ять тижнів, понеділок перший. Зафарбовано дні, що пішли у стрік. */
function streakBox() {
  const st = streakInfo(S), d = new Date(), wd = (d.getDay() + 6) % 7, D = (n) => `${n} ${plural(n, "день", "дні", "днів")}`;
  return h("div.stack", h("p", h("b", `Зараз ${D(st.n)}`), `, найдовший ${D(st.best)}.`), h("div.cal", ["пн", "вт", "ср", "чт", "пт", "сб", "нд"].map((x) => h("span", x)), Array.from({ length: 35 }, (_, i) => { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() - wd - 28 + i, 12), s = daySum(S, dayKey(t.getTime())), fut = i > 28 + wd, ok = dayCounts(s); return h(`i${ok ? ".on" : ""}${i === 28 + wd ? ".is" : ""}${fut ? ".fut" : ""}`, { title: `${t.toLocaleDateString("uk")}: ${Math.round(s.sec / 60)} хв` }, String(t.getDate())); })),
    h("p.soft.small", "День зараховано, якщо зроблено хоч одне завдання або п'ять хвилин будь-чого. Один пропуск на сім днів стрік не ламає."));
}
function levelLine() { const s = measured() ? summary(skillVals()) : null; if (!s) return h("div.stack", h("p", "Ще не виміряно. Діагностика займе до десяти хвилин."), gradeLine(), h("a.btn", { href: "#/test" }, "Пройти діагностику")); return h("div.stack", h("p", h("b", s.level.name), `. ${s.level.about}`), s.weak.length ? h("p.soft", `Зараз стримує: ${s.weak.map((k) => SKILL_UA[k].toLowerCase()).join(", ")}.`) : null, gradeLine(), h("a.btn", { href: "#/progress" }, "Подивитися профіль")); }
const gradeLine = () => { const r = report(gradeNow()); return h("p.soft", `Етап: ${r.name}, виконано ${r.ok} з ${r.need} умов.`); };
/* ---------- Курс ---------- */
export function course(el, focus) {
  const jz = goalOf() === "jazz", nx = nextLesson(), now = gradeNow(), all = jz ? [...LESSONS, ...JAZZ] : LESSONS, cnt = (ls) => `${ls.filter((l) => S.lessons[l.id]?.done).length} з ${ls.length}`;
  const unit = (u) => h("section.unit", { id: u.id }, h("div.stack", h("div.row", u.id === nx?.unit ? h("span.tag", "Ти тут") : null, u.jazz ? h("span.tag.jz", "Джаз") : null), h("h3.un", u.title), h("p.soft", u.about), u.id !== nx?.unit ? h("button.btn.quiet.small", { style: { "margin-left": "-18px" }, onclick: () => { startFrom(u.id); save(); toast(`План дня йтиме від розділу «${u.title}».`); course(el, u.id); } }, "Почати план звідси") : null),
    h("ul.list", u.lessons.map((l) => { const st = S.lessons[l.id]; return h("li", h("a.item", { href: `#/lesson/${l.id}` }, h(`span.mark${st?.done ? ".ok" : ""}`, st?.done ? icon("check") : null), h("div", h("b", l.title), h("span.soft", l.id === nx?.id ? "Наступний урок" : st?.done ? `Пройдено, точність ${pct(st.acc)}` : st?.at ? `Зупинка на кроці ${st.at + 1} з ${l.steps.length}` : `${l.steps.length} ${plural(l.steps.length, "крок", "кроки", "кроків")}`)))); })));
  put(el, h("div.stack", h("div.row.between", h("h1", "Курс"), h("span.soft", `Пройдено уроків: ${cnt(all)}`)),
      h("p.soft", jz ? "Один шлях згори донизу. Основи й джаз уже чергуються: кожен джазовий розділ спирається лише на те, що пройдено до нього, тож перемикатися не треба. Усе відкрите, можна й забігти вперед." : "Шлях згори донизу, лише основи. Усе відкрите, можна починати з потрібного місця."),
      h("div.row", h("a.btn", { href: "#/theory" }, `Теорія: ${thCount()} з ${THEORY.length} тем`)),
      jz ? null : h("button.btn", { onclick: () => { setPref("goal", "jazz"); course(el); } }, "Додати в шлях джаз"),
      nx ? h("div.row", h("a.btn.main", { href: `#/lesson/${nx.id}` }, icon("play"), `Далі: ${nx.title}`), nx.unit !== STAGES[0].units[0].id ? h("button.btn", { onclick: () => document.getElementById(nx.unit)?.scrollIntoView() }, "Показати на шляху") : null) : null),
    h("div.path", STAGES.map(({ grade: g }) => { const us = stageUnits(g), ls = us.flatMap((u) => u.lessons); return h("section.stage-g", h("div.stage-h", h("div", h("h2", GRADES[g].name), h("p.soft", GRADES[g].about)), h("a", { href: `#/progress/g${g}` }, `Уроки ${cnt(ls)}. ${g === now ? "Що ще треба" : "Вимоги"}`)), us.map(unit)); })));
  if (focus) document.getElementById(focus)?.scrollIntoView();
}

/* ---------- Теорія ---------- */
const thState = (t) => (S.lessons[t.id]?.done ? "done" : known(S, t.id) ? "known" : ""), thCount = () => THEORY.filter((t) => thState(t)).length;
export function theoryPage(el) {
  const nx = nextTheory(S) || THEORY.find((t) => !thState(t));
  put(el, h("div.stack", h("h1", "Теорія"), h("p.soft", "Від першої ноти до квінтового кола. Кожна тема коротка: пояснення, звук, клавіші й кілька запитань. У заняття дня вони потрапляють по одній, а вправи питають лише про те, що вже пройдено."), nx ? h("div.row", h("a.btn.main", { href: `#/lesson/${nx.id}` }, icon("play"), `Далі: ${nx.title}`)) : null),
    [...new Set(THEORY.map((t) => t.group))].map((g) => h("section.stack", h("h2", g), h("ul.list", THEORY.filter((t) => t.group === g).map((t) => { const st = S.lessons[t.id], k = thState(t); return h("li", h("a.item", { href: `#/lesson/${t.id}` }, h(`span.mark${k ? ".ok" : ""}`, k ? icon("check") : null), h("div", h("b", t.title), h("span.soft", k === "done" ? `Пройдено, правильно ${pct(st.acc)}` : k ? "Знайоме за діагностикою" : st?.at ? `Зупинка на кроці ${st.at + 1} з ${t.steps.length}` : t.about)))); })))),
    h("p.soft", "Забулося слово? Ось ", h("a", { href: "#/words" }, "словничок"), "."));
}

/* ---------- Твори ---------- */
const bars = (n) => h("span.stars", { role: "img", "aria-label": `складність ${n} з 8` }, Array.from({ length: 8 }, (_, i) => h(`i${i < n ? ".f" : ""}`)));
const STG = { new: "Ще не починав", parts: "Вчу частинами", hands: "Вчу руками окремо", tempo: "Піднімаю темп", solo: "Лишилось без підказок", ready: "Готово" };
export function library(el) {
  adoptAll(); const every = allPieces().sort((a, b) => a.level - b.level), tag = local.tag || "all", all = every.filter((p) => tag === "all" || p.tag === tag || begun(S.pieces[p.id])), mine = all.filter((p) => begun(S.pieces[p.id])), rest = all.filter((p) => !begun(S.pieces[p.id]));
  const row = (p) => { const x = S.pieces[p.id]; return h("li", h("a.item", { href: `#/piece/${p.id}` }, h("div", h("b", p.title), h("span.soft", begun(x) ? `${p.by.replace(/\.$/, "")}. ${STG[pieceStage(x)]}${pieceStage(x) === "parts" ? `: ${x.got} з ${x.of}` : ""}${x.card && isDue(x.card) ? ". Час перевірити на холодну" : ""}` : p.by)), bars(p.level)), null); };
  const file = h("input", { type: "file", accept: ".musicxml,.xml,.mxl,.mid,.midi", hidden: true, onchange: (e) => e.target.files[0] && importFile(e.target.files[0], el) });
  put(el, h("div.row.between", h("h1", "Твори"), h("div", file, h("button.btn", { onclick: () => file.click() }, "Додати свій твір"))),
    mine.length ? h("section.stack", h("h2", "Вчу зараз"), h("ul.list", mine.map(row))) : null, h("section.stack", h("h2", mine.length ? "Решта" : "Вибери перший твір"), h("div.row", h("select.sel", { "aria-label": "Які твори показати", onchange: (e) => { local.tag = e.target.value; saveLocal(); library(el); } }, [["all", "Усі твори"], ["ua", "Українські"], ["jazz", "Джаз і блюз"], ["classic", "Класика й регтайм"], ["folk", "Народні й прості"], ["mine", "Мої"]].map(([k, t]) => h("option", { value: k, selected: k === tag }, `${t}, ${k === "all" ? every.length : every.filter((p) => p.tag === k).length}`)))), h("ul.list", rest.map(row))),
    h("p.soft.small", "Поділки показують складність від 1 до 8. Приблизно: 4 це Грейд 1, 5 Грейд 2, 6 Грейд 3–4, 7 і 8 від Грейду 5. Офіційно ці обробки ніхто не оцінював."),
    h("p.soft.small", "Свої твори додавай у форматі MusicXML або MIDI. Ноти в MusicXML точніші: їх віддають MuseScore, Sibelius і Finale. Файл читається на пристрої."),
    Object.keys(S.imports).some((k) => S.imports[k].notes) ? h("button.btn.quiet.danger", { onclick: () => removeDialog(el) }, "Вилучити доданий твір") : null);
}
async function importFile(f, el) {
  try {
    if (f.size > 4e6) throw new Error("Файл завеликий: до 4 МБ."); const buf = await f.arrayBuffer(), nm = f.name.toLowerCase(); let r;
    if (/\.midi?$/.test(nm)) r = fromMidi(buf); else { const t = nm.endsWith(".mxl") ? await unzipMxl(buf) : new TextDecoder().decode(buf), doc = new DOMParser().parseFromString(t.replace(/<!DOCTYPE[^>]*>/, ""), "application/xml"); if (doc.querySelector("parsererror")) throw new Error("Файл не читається як MusicXML."); r = fromMusicXML(doc); }
    if (r.raw.length > 6000) throw new Error("Завеликий твір: до 6000 нот."); if (r.title === "Без назви") r.title = f.name.replace(/\.[^.]+$/, "");
    const id = `my-${Date.now().toString(36)}`, notes = pack(r.raw), meta = { title: r.title.slice(0, 80), by: r.by.slice(0, 60), key: r.key, time: r.time, tempo: Math.max(30, Math.min(240, r.tempo)), pickup: r.pickup, level: guessLevel(r.raw, r.tempo) };
    const sc = fromNotes(meta, r.raw); if (!sc.steps.length) throw new Error("У файлі немає нот."); S.imports[id] = { ...meta, notes, u: Date.now() }; save(); toast(`Додано «${meta.title}», складність приблизно ${meta.level} з 8.`); location.hash = `#/piece/${id}`;
  } catch (e) { toast(e.message || "Не вдалося прочитати файл.", 5000); } void el;
}
function removeDialog(el) { const d = dialog("Вилучити твір", h("p", "Твір і прогрес за ним зникнуть на всіх пристроях."), Object.entries(S.imports).filter(([, v]) => v.notes).map(([id, v]) => h("div.set", h("span", v.title), h("button.btn.danger", { onclick: () => { S.imports[id] = { u: Date.now() }; patchPiece(id, { on: false }); d.close(); library(el); } }, "Вилучити")))); }

/* ---------- Тренажери ---------- */
const T = [["notes", "Ноти на швидкість", "Картки, що повертаються саме тоді, коли ти от-от забудеш.", "reading"], ["rhythm", "Ритм", "Простукати однією чи двома руками. Можна без клавіш.", "rhythm"], ["ear", "Слух", "Інтервали, мажор і мінор, мелодії на слух.", "ear"], ["chords", "Акорди", "Зібрати акорд за назвою, обернення, ступені.", "harmony"], ["sight", "Читання з листа", "Щоразу новий аркуш під твій рівень. Без зупинок.", "play"], ["mental", "Гра подумки", "Розібрати ноти очима й зіграти з пам'яті.", "memory"], ["tech", "Гами й вправи", "Гами й арпеджіо з переліків грейдів, Ганон. Двічі чисто, і темп росте.", "play"], ["touch", "Дотик", "Рівність, зв'язність, голосно й тихо, мелодія над супроводом. Потрібен кабель USB.", null], ["sing", "Спів на слух", "Почути кілька нот і заспівати. Мікрофон покаже, чи влучає голос.", "ear"]];
const TJ = [["jam", "Джем", "Соло під бас, ударні й акорди. Дванадцять форм, усі тональності, запис і розбір.", "jazz"], ["trade", "Перекличка", "Почути фразу й одразу відповісти нею, не зупиняючи ритму.", "jazz"], ["comp", "Акомпанемент", "Акорди під живий бас. Дві ноти або повні.", "jazz"], ["symbols", "Знаки акордів", "Dm7, G7, Cmaj7: побачити й натиснути.", "jazz"], ["jear", "Джазовий слух", "Свінг, септакорди й гармонічні ходи.", "jazz"]];
export function drills(el) { put(el, h("div.stack", h("h1", "Тренажери"), h("p.soft", "Складність сама йде за твоєю точністю. Усе, крім читання з листа, зручно робити й без інструмента. Незрозуміле слово? Ось ", h("a", { href: "#/words" }, "словничок"), ".")), h("section.stack", h("div.tiles", T.map(tile))), h("section.stack", h("h2", "Те, чого застосунок не бачить"), h("div.tiles", h("a.tile", { href: "#/self" }, h("b", "Перевір себе"), h("span.soft", "Руки, посадка, звук, педаль, виступ. Запиши себе й дай відповідь на кілька питань.")))), h("section.stack", h("div.row.between", h("h2", "Джаз"), h("div.row", h("button.btn", { onclick: () => tunesDialog((id) => openDrill("jam", { form: id }, back("#/drills"))) }, "Мої акорди"), h("button.btn", { onclick: takesDialog }, "Мої соло"))), h("div.tiles", TJ.map(tile)))); }
function tile([k, t, p, sk]) { return h("button.tile", { onclick: () => openDrill(k, k === "tech" ? techNow() || {} : {}, back("#/drills")) }, h("b", t), h("span.soft", p), !sk ? null : h("span.lv", skill(S, sk) === null ? "Рівень підбереться сам" : `Рівень ${skill(S, sk).toFixed(1).replace(".", ",")} з 8`)); }

/* ---------- Прогрес ---------- */
export function progress(el, focus) {
  const v = skillVals(), sum = measured() ? summary(v) : null, tests = Object.values(S.tests).filter((t) => t.v).sort((a, b) => a.u - b.u); let tot = 0, nt = 0; for (const k of Object.keys(S.days)) { const d = daySum(S, k); tot += d.sec; nt += d.notes; }
  const cards = Object.entries(S.cards), slow = cards.filter(([, c]) => c.n >= 3).sort((a, b) => (b[1].ms || 0) + b[1].l * 800 - (a[1].ms || 0) - a[1].l * 800).slice(0, 5), done = doneCount(S);
  const last = Math.max(0, ...SKILLS.map((k) => S.skills[k]?.m || 0)), old = last && Date.now() - last > 14 * DAY;
  put(el, h("div.row.between", h("h1", "Прогрес"), h("a.btn", { href: "#/test", class: old || !last ? "main" : "" }, last ? "Повторити діагностику" : "Пройти діагностику")),
    h("section.panel.stack.lg", sum ? h("div", h("h2", sum.level.name), h("p.soft", sum.level.about)) : h("p", "Профіль заповниться після діагностики або перших тренувань."), profile(v, sum?.weak), h("p.soft.small", "Шкала від 0 до 8. Після діагностики рівні поволі рухаються за твоїми результатами у вправах.")),
    gradesBox(focus),
    tests.length > 1 ? h("section.panel.stack", h("h2", "Як змінювався рівень"), h("div", { style: { overflow: "auto" } }, h("table.t.num", h("thead", h("tr", h("th", "Дата"), SKILLS.map((k) => h("th", SKILL_UA[k])))), h("tbody", tests.slice(-6).reverse().map((t) => h("tr", h("td", new Date(t.u).toLocaleDateString("uk")), SKILLS.map((k) => h("td", t.v[k] === undefined ? "–" : t.v[k].toFixed(1).replace(".", ","))))))))) : null,
    h("section.facts", h("div", h("h2", "Стрік"), streakBox()), h("div", h("h2", "Разом"), h("p", `${Math.floor(tot / 3600)} год ${Math.round((tot % 3600) / 60)} хв занять, ${nt.toLocaleString("uk")} ${plural(nt, "нота", "ноти", "нот")}, ${done} з ${LESSONS.length + JAZZ.length} уроків.`)),
      slow.length ? h("div", h("h2", "Ноти, що гальмують"), h("ul.tips", slow.map(([id, c]) => h("li", `${noteLabel(id)}: ${((c.ms || 0) / 1000).toFixed(1).replace(".", ",")} с`)))) : null));
}
/** Грейди: вимоги, які застосунок може почути, і скільки вже є. */
function gradesBox(focus) {
  const now = gradeNow(), n1 = (x) => x.toFixed(1).replace(".", ","), f = focus ? +focus.slice(1) : now;
  const row = (x) => h(`li.need${x.ok ? ".ok" : ""}`, h("div.row.between", h("b", x.title), h("span.num", x.level ? (x.have === null ? "ще не виміряно" : `${n1(x.have)} з ${n1(x.need)}`) : `${x.have} з ${x.need}`)), h("div.meter", { role: "img", "aria-label": x.ok ? "виконано" : `${Math.round(part(x) * 100)} %` }, h("i", { style: { width: `${part(x) * 100}%` } })), x.text ? h("p.soft.small", x.text) : null);
  const box = h("section.panel.stack", { id: "grades" }, h("h2", "Грейди"), h("p.soft", "Сходинки британського іспиту ABRSM. Тут видно, що з вимог кожної вже виходить. Складати іспит не обов'язково: це спосіб бачити, куди рухаєшся."),
    GRADES.map((_, g) => { const r = report(g); return h("details.grade", { open: g === f }, h("summary", h("b", r.name), g === now ? h("span.tag", "Зараз") : null, h("span.soft", r.done ? "Усе виконано" : `${r.ok} з ${r.need}`)), h("p.soft", r.about), h("ul", r.rows.map(row)), h("a", { href: `#/course/${STAGES[g].units[0].id}` }, "Уроки цього етапу")); }),
    h("p.soft.small", "«Усе виконано» означає, що пора спробувати пробний іспит з учителем, а не що грейд складено. Стакато, зв'язність, силу, наростання, перевагу мелодії й те, чи не змішує педаль акорди, застосунок перевіряє через кабель, а спів через мікрофон. Чого він не оцінить: краси самого звуку, тонкої роботи педаллю й того, чи зворушує гра. Це скаже живий слухач або твій власний запис. Твори на іспиті беруть зі списку ABRSM. Грейдів 6–8 тут немає: для них потрібен живий учитель. Офіційні вимоги: ", h("a", { href: "https://www.abrsm.org/en-gb/instruments/piano", target: "_blank", rel: "noopener" }, "фортепіано"), ", ", h("a", { href: "https://www.abrsm.org/en-gb/instruments/jazz/jazz-piano", target: "_blank", rel: "noopener" }, "джазове фортепіано"), "."));
  if (focus) setTimeout(() => box.scrollIntoView(), 0); return box;
}
import { nm, low } from "./drills.js";
import { remoteSetup, remoteOff } from "./remote.js";
import { noteName, spell } from "../core/theory.js";
const noteLabel = (id) => `${low(nm(+id.slice(1)))} (${noteName(spell(+id.slice(1)), "en", true)}), ${id[0] === "R" ? "скрипковий" : "басовий"} ключ`;

/* ---------- Налаштування ---------- */
export function settings(el) {
  const row = (t, p, c) => h("div.set", h("div", h("h3", t), p ? h("p.soft.small", p) : null), c), syncBox = h("div"), copyBox = h("div.stack");
  const theme = (v) => { local.theme = v; saveLocal(); if (v === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v; };
  put(el, h("h1", "Налаштування"), h("section.panel.stack", h("h2", "Спільний прогрес на телефоні й комп'ютері"), syncBox),
    h("section.panel", h("h2", "Мета"), row("Куди йде план дня", goalOf() === "jazz" ? "Основи й джаз чергуються в одному шляху." : "Класика, пісні й читання. Джазові уроки лишаються в курсі, але план їх не пропонує.", seg([["jazz", "Основи й джаз"], ["classic", "Лише основи"]], goalOf(), (v) => { setPref("goal", v); settings(el); }, "Мета")), row("Спів на слух", "Іноді в плані дня, потрібен мікрофон. Без нього слух тренується лише клавішами.", seg([[true, "Так"], [false, "Ні"]], pref("sing", true) !== false, (v) => { setPref("sing", v); }, "Спів на слух"))),
    h("section.panel", h("h2", "Гра"), row("Спосіб гри", { midi: "Кабель USB (MIDI)", mic: "Мікрофон", touch: "Клавіші на екрані" }[input.source], h("button.btn", { onclick: () => sourceDialog(() => settings(el)) }, "Змінити")),
      row("Клавіш на інструменті", "Якщо у творі є ноти, яких у тебе немає, застосунок перенесе їх на октаву ближче.", seg([[61, "61"], [76, "76"], [88, "88"]], keysNow(), (v) => { setPref("keys", v); }, "Клавіш на інструменті")),
      midiSupported() || input.remote ? row("Керування з піаніно", "П'ять крайніх правих білих клавіш натискають кнопки на екрані. Працює через кабель.", h("div.row", h("button.btn", { onclick: remoteSetup }, S.prefs.remote?.v ? "Налаштувати знову" : "Увімкнути"), S.prefs.remote?.v ? h("button.btn.quiet", { onclick: () => { remoteOff(); settings(el); } }, "Вимкнути") : null)) : null,
      row("Метроном під час гри", "Вступ звучить завжди.", seg([[true, "Так"], [false, "Ні"]], local.click, (v) => { local.click = v; saveLocal(); }, "Метроном")),
      row("Супровід у джазових п'єсах", "Бас, ударні й акорди.", seg([[true, "Так"], [false, "Ні"]], local.band !== false, (v) => { local.band = v; saveLocal(); }, "Супровід")),
      row("Я в навушниках", "Тоді мікрофон не чує супроводу, і його можна вмикати разом із розбором гри.", seg([[true, "Так"], [false, "Ні"]], !!local.phones, (v) => { local.phones = v; saveLocal(); }, "Навушники")),
      row("Затримка мікрофона", "Якщо граєш рівно, а застосунок каже «пізно», додай 20–40 мс.", h("label.row", h("input", { type: "number", min: -200, max: 300, step: 10, value: local.micLag, style: { width: "84px", "min-height": "44px", padding: "0 8px" }, onchange: (e) => { local.micLag = Math.max(-200, Math.min(300, +e.target.value || 0)); saveLocal(); } }), "мс"))),
    remindBox(),
    h("section.panel", h("h2", "Вигляд"), row("Назви нот", local.names === "en" ? "Клавіші, завдання й пояснення: C, D, E, F, G, A, B." : "\u2060Клавіші, завдання й пояснення: до, ре, мі, фа, соль, ля, сі.", seg([["ua", "\u2060До, ре, мі"], ["en", "C, D, E"]], local.names, (v) => { local.names = v; saveLocal(); const y = scrollY; settings(el); scrollTo(0, y); }, "Назви нот")), row("Розмір нот", "На телефоні ноти більші, якщо повернути його боком.", seg([["s", "Менші"], ["m", "Звичайні"], ["l", "Більші"]], local.noteSize || "m", (v) => { local.noteSize = v; saveLocal(); }, "Розмір нот")), row("Тема", null, seg([["auto", "Як у системі"], ["light", "Світла"], ["dark", "Темна"]], local.theme, theme, "Тема"))),
    h("section.panel.stack", h("h2", "Копії прогресу"), h("p", "Раз на день і перед кожною великою зміною застосунок сам зберігає копію на цьому пристрої. Ключ від GitHub до цих копій не дістає."), copyBox,
      h("div.row", h("button.btn", { onclick: () => { const a = h("a", { href: URL.createObjectURL(new Blob([exportText()], { type: "application/json" })), download: `lad-${dayKey()}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } }, "Зберегти у файл"), filePick(el)),
      h("details", h("summary", "Що робити, якщо ключ міг хтось побачити"), h("ol.tips", h("li", "Видали його: ", h("a", { href: "https://github.com/settings/personal-access-tokens", target: "_blank", rel: "noopener" }, "ключі на GitHub"), ". Він одразу перестане діяти."), h("li", "Тут натисни «Від'єднати цей пристрій», створи новий ключ і під'єднай усі пристрої."), h("li", "Якщо прогрес зіпсовано, поверни копію зі списку вище."))),
      h("div", h("button.btn.quiet.danger", { style: { "margin-left": "-18px" }, onclick: () => { const d = dialog("Стерти весь прогрес?", h("p", "Зникнуть рівні, уроки, твори й картки на всіх під'єднаних пристроях. Копія лишиться в цьому списку."), h("div.row", h("button.btn", { onclick: () => d.close() }, "Лишити"), h("button.btn.danger", { onclick: async () => { d.close(); await reset(); toast("Прогрес стерто."); settings(el); } }, "Стерти"))); } }, "Стерти прогрес"))),
    h("p.soft.small", "Звук рояля: Salamander Grand Piano, Alexander Holm, CC BY 3.0. Нотний шрифт Bravura і шрифт Geologica: SIL OFL 1.1. Класика: набори Mutopia Project (суспільне надбання) і PDMX (CC0). ", h("a", { href: "#/method" }, "Метод і джерела"), `. Пристрій: ${device}.`));
  drawSync(syncBox); drawCopies(copyBox, el);
}
/** Щоденна подія в календарі: сповіщення надсилає він, а не сайт. */
function remindBox() {
  const t = h("input", { type: "time", id: "rem", value: local.remind || "19:00", required: true, onchange: () => { if (t.value) { local.remind = t.value; saveLocal(); links(); } } }), g = h("a.btn", { target: "_blank", rel: "noopener" }, "Google Календар"), links = () => { g.setAttribute("href", googleUrl(t.value || "19:00", pref("minutes", 20))); }; links();
  const file = () => { const a = h("a", { href: URL.createObjectURL(new Blob([icsFor(t.value || "19:00", pref("minutes", 20))], { type: "text/calendar" })), download: "lad-nagaduvannia.ics" }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  return h("section.panel.stack", h("h2", "Нагадування"), h("p", "Додай щоденне заняття у свій календар, і телефон нагадуватиме сам. Вибери один спосіб, щоб не було двох подій."), h("div.field", { style: { "max-width": "180px" } }, h("label", { for: "rem" }, "О котрій"), t), h("div.row", g, h("button.btn", { onclick: file }, "Файл для іншого календаря")), h("p.soft.small", "Щоб змінити час, видали стару подію в календарі й додай нову."));
}
const WHY = { day: "", swap: "Перед заміною з іншого пристрою", reset: "Перед стиранням", restore: "Перед поверненням копії", import: "Перед додаванням файла" };
async function drawCopies(box, el, all = false) {
  const l = await copies(); if (!l.length) return put(box, h("p.soft", "Копій ще немає. Перша з'явиться, щойно буде що зберігати."));
  const when = (t) => new Date(t).toLocaleString("uk", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }), what = (c) => `${c.lessons} ${plural(c.lessons, "урок", "уроки", "уроків")}, ${c.pieces} ${plural(c.pieces, "твір", "твори", "творів")}, ${c.days} ${plural(c.days, "день", "дні", "днів")} занять`;
  const ask = (c) => { const d = dialog("Повернути цю копію?", h("p", `${when(c.at)}: ${what(c)}.`), h("p", "Вона замінить теперішній прогрес на всіх під'єднаних пристроях. Те, що є зараз, теж збережеться копією."), h("div.row", h("button.btn", { onclick: () => d.close() }, "Лишити як є"), h("button.btn.main", { onclick: async () => { d.close(); await back2(c); settings(el); } }, "Повернути"))); };
  put(box, h("div", (all ? l : l.slice(0, 3)).map((c) => h("div.set", h("div", h("h3", when(c.at)), h("p.soft.small", [WHY[c.why], what(c)].filter(Boolean).join(". "))), h("button.btn", { onclick: () => ask(c) }, "Повернути")))), !all && l.length > 3 ? h("button.btn.quiet.small", { style: { "margin-left": "-18px" }, onclick: () => drawCopies(box, el, true) }, `Показати всі, ${l.length}`) : null);
}
const filePick = (el) => { const f = h("input", { type: "file", accept: ".json", hidden: true, onchange: async (e) => { try { importText(await e.target.files[0].text()); toast("Копію додано до прогресу."); settings(el); } catch (x) { toast(x instanceof SyntaxError ? "Це не копія прогресу з «Ладу»." : x.message, 4000); } } }); return h("span", f, h("button.btn", { onclick: () => f.click() }, "Додати з файла")); };
export function drawSync(box) {
  if (sync.on) {
    const st = { busy: "Синхронізую…", ok: `Збережено ${new Date(sync.last).toLocaleString("uk", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.`, error: sync.error, idle: "Під'єднано." }[sync.state];
    return put(box, h("p", { id: "syncst", style: sync.state === "error" ? { color: "var(--bad)" } : {} }, st), h("p.soft.small", `Репозиторій ${sync.repo}. Прогрес із різних пристроїв зливається, а не затирається. Туди ж лягають записи спроб: які клавіші й коли натиснуто. За ними можна перевірити оцінки.`), h("div.row", { style: { "margin-top": "12px" } }, h("button.btn", { onclick: () => push() }, "Синхронізувати зараз"), h("button.btn", { onclick: showQr }, "Під'єднати телефон"), h("button.btn.quiet.danger", { onclick: () => { disconnect(); drawSync(box); } }, "Від'єднати цей пристрій")));
  }
  const tk = h("input", { type: "password", id: "tk", autocomplete: "off", spellcheck: "false", placeholder: "github_pat_…" }), rp = h("input", { type: "text", id: "rp", value: sync.repo, autocapitalize: "off", spellcheck: "false" }), err = h("p", { role: "alert", style: { color: "var(--bad)" } }), btn = h("button.btn.main", { type: "submit" }, "Під'єднати");
  put(box, h("p", "Зараз прогрес лежить лише на цьому пристрої. Щоб він був спільним, потрібен ключ до твого приватного репозиторію на GitHub. Це робиться один раз."),
    h("ol.tips", { style: { "margin-top": "10px" } }, h("li", h("a", { href: "https://github.com/settings/personal-access-tokens/new", target: "_blank", rel: "noopener" }, "Створи ключ на GitHub"), ": назва «lad», термін No expiration або найдовший, який дають."), h("li", "Repository access: Only select repositories, вибери ", h("b", sync.repo.split("/")[1]), "."), h("li", "Permissions, Repository permissions, Contents: Read and write."), h("li", "Скопіюй ключ і встав сюди. На телефон його перенесе QR-код.")),
    h("form.stack", { style: { "margin-top": "14px" }, onsubmit: async (e) => { e.preventDefault(); err.textContent = ""; btn.disabled = true; btn.textContent = "Перевіряю…"; try { await connect(tk.value, rp.value); toast("Під'єднано. Прогрес тепер спільний."); drawSync(box); } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = "Під'єднати"; } } }, h("div.field", h("label", { for: "tk" }, "Ключ"), tk), h("div.field", h("label", { for: "rp" }, "Репозиторій"), rp), err, btn, h("p.soft.small", "Ключ лишається в цьому браузері й надсилається тільки на api.github.com.")));
}
function showQr() { const q = qrcode(0, "M"); q.addData(sync.token); q.make(); dialog("Під'єднати телефон", h("p", "Наведи камеру телефона на код, скопіюй текст і встав його в «Налаштування» на телефоні."), h("div", { style: { display: "grid", "justify-items": "center" } }, h("div.qr", { svg: q.createSvgTag({ scalable: true, margin: 0 }) })), h("p.soft.small", "Це ключ до твого приватного репозиторію. Не показуй код стороннім і не публікуй знімок екрана.")); }

/* ---------- Метод ---------- */
const C = "https://consensus.app/papers/details/", tail = "/?utm_source=claude_code";
const R = [
  ["Помилку розбирають, а не проскакують", "Сімнадцять піаністів вчили той самий уривок. Наступного дня краще зіграли не ті, хто повторював довше, а ті, хто точно знаходив помилку, сповільнювався й повторював, доки вона не зникала. Дослідження невелике, учасники досвідчені.", "Після гри застосунок показує слабкі такти. «Відпрацювати» запускає тренера: повільно, два-три чисті рази поспіль, швидше, назад у п'єсу.", [["Duke, Simmons, Cash, 2009", "https://eric.ed.gov/?id=EJ824079"], ["Williamon, Valentine, 2000", `${C}w:acffc4b8-e79b-4262-a8b1-fef76d5206d2${tail}`]]],
  ["Ніч працює на тебе", "Двадцять дев'ять музикантів, які не грають на піаніно, вчили коротку послідовність. На другому занятті точніше грали лише ті, в кого між заняттями минула доба. В іншій, невеликій роботі новачки, що грали чотири дні по пів години, помилялися менше, ніж ті, хто відіграв дві години поспіль.", "План на 10–35 хвилин щодня й перевірка «на холодну»: вчорашня п'єса без розігріву.", [["Simmons, 2011", `${C}w:0cfad656-061e-4fc2-b23a-861b6fbb9334${tail}`], ["Besselink, 2019", `${C}w:8a3250af-82ed-4faa-8a71-93868c7af5db${tail}`]]],
  ["Згадувати корисніше, ніж перечитувати", "Інтервали між повтореннями й пригадування добре підтверджені в навчанні загалом. Саме для нотної грамоти прямих даних менше.", "Картки з нотами повертаються за графіком. Повільна відповідь теж вважається слабкою.", [["Carpenter та ін., 2022", `${C}w:8b7abddc-f3bf-4487-8185-c46694487418${tail}`]]],
  ["Підказки мають зникати", "В одному з експериментів люди з постійною підказкою на екрані краще виконували рух під час тренування, але гірше через тиждень. Метааналіз 2022 року каже, що дані про частоту зворотного зв'язку загалом слабкі. Огляд систем із підсвіченими клавішами показав: вони допомагають одразу, а перенос на звичайні ноти майже не перевіряли.", "Замість падаючих смужок справжній нотний стан. Підсвічування лише на перших спробах, фінальна спроба без нього, а розбір після гри.", [["Akizuki та ін., 2025", `${C}w:0811d88d-bf6c-4622-968e-fdf39760cb23${tail}`], ["McKay та ін., 2022", `${C}w:37d92b70-2ea1-4b64-b4f4-51562fdaabc9${tail}`], ["Wang, Wei, 2026", `${C}w:22a8865e-3431-45ae-93f7-a15e884926f1${tail}`]]],
  ["Можна вчитися без інструмента", "Шістнадцять піаністів вчили п'єси напам'ять лише подумки, і це спрацювало; разом із подальшою грою вийшло не гірше, ніж сама гра. Найбільше допомагали уявний звук і розбір будови.", "«Гра подумки»: розібрати, почути в голові під метроном, зіграти з пам'яті. Режим «Без піаніно» складає з цього та ритму, слуху й карток повне заняття.", [["Bernardi та ін., 2012", `${C}w:f2e50c39-51fa-4552-a4ef-c17f1a6a2980${tail}`]]],
  ["Читання з листа складається з частин", "Його передбачають досвід саме такого читання, внутрішній слух і швидкість обробки. Допомагають тренування ритму й знайомство зі стилем.", "Щодня новий аркуш, окремі тренажери ритму й слуху, правило «не зупиняйся».", [["Kopiez, Lee, 2008", `${C}w:b9552ad3-69ee-4106-8254-0649037e97fb${tail}`], ["Zhukov, McPherson, 2022", `${C}w:9b4c914f-a42a-4fd4-8291-0d213d0788bc${tail}`]]],
  ["Чергування: докази суперечливі", "Кларнетистам допомогло чергувати п'єси короткими блоками. Скрипалям у пізнішому дослідженні краще підійшли суцільні блоки.", "Заняття складене з різних блоків, але всередині блоку уривок доводиться до чистого.", [["Carter, Grahn, 2016", `${C}w:cb8dc613-ce20-4a39-ba7e-a8646a233b35${tail}`], ["Mathias, Goldman, 2024", `${C}w:38c70393-4b28-4f9d-9f9c-6497c0b9550b${tail}`]]],
  ["Джаз починається з вуха", "Шістдесят два студенти чотири дні вчилися імпровізувати: одні з нот, інші повторюючи почуте. Друга група виросла помітно більше. Подібне вийшло й у двадцяти початківців. Учасники вже володіли інструментом, тому для новачків це радше напрям, ніж гарантія.", "Перший джазовий урок не має жодної ноти, яку треба читати. «Перекличка» грає фразу, і ти одразу відповідаєш нею.", [["Watson, 2010", `${C}w:13e74279-f543-4c6d-9284-a180b57d6570${tail}`], ["Laughlin, 2001", `${C}w:822c93e7-2563-42e6-80c7-44c65bf38ffd${tail}`]]],
  ["Запис показує те, чого не помітно під час гри", "У невеликому дослідженні з шістьма студентами-піаністами після перегляду чи прослуховування запису самооцінка стала ближчою до оцінки експертів. У дослідженні з двадцятьма п'ятьма піаністами після прослуховування себе учасники краще оцінили другу спробу, але сторонні піаністи значущої різниці не почули. Тобто запис допомагає помічати, а виправляти все одно треба вправами. Усі учасники вже вміли грати, новачків не перевіряли.", "Розділ «Перевір себе»: запис на камеру або мікрофон і питання з конкретними ознаками, щоб знати, на що дивитися.", [["Wang та ін., 2026", "https://link.springer.com/chapter/10.1007/978-981-95-1525-7_21"], ["Disklavier, 2025", "https://pmc.ncbi.nlm.nih.gov/articles/PMC12078165"]]],
  ["Слухати власне соло", "У 73 студентів-духовиків якість імпровізації найкраще передбачала самооцінка, а другим було вміння повторити почуте. Це зв'язок, а не доказ причини. Сорок три школярі помітно зросли вже за шість тижнів занять, і порядок «спершу блюз» чи «спершу лади» нічого не змінив.", "Джем записує соло. Спершу слухаєш і оцінюєш себе, тільки тоді бачиш розбір і вибираєш одну мету.", [["May, 2003", `${C}w:f07050ba-e886-47a4-86b3-7da0f3ccdfce${tail}`], ["Marino та ін., 2023", `${C}w:e60f3b1c-119d-4c49-a2e7-17b7724a413d${tail}`]]],
  ["Свінг не ділиться на три", "Правило «дві третини й одна третина» справджується лише в певному темпі. Повільно довга нота довша, швидко вісімки майже рівні. У 456 записаних соло типове співвідношення близько 1,3 до 1.", "Супровід міняє свінг разом із темпом, а розбір соло показує твоє співвідношення без вироку «правильно» чи «ні».", [["Friberg, Sundström, 2002", `${C}w:d3616c5d-985d-4aa4-9048-5aa002f2d6de${tail}`], ["Corcoran, 2021", `${C}w:79b2b61a-a8d8-41c2-a0e1-f7df9fa9ec15${tail}`]]],
];
export function method(el) {
  put(el, h("article.prose", h("h1", "Як тут вчать і чому"), h("p", { style: { "margin-top": "12px" } }, "Правила занять спираються на дослідження. Де докази слабкі або суперечливі, так і написано. Сам застосунок у дослідженнях не перевіряли."),
    R.map(([t, why, how, src]) => [h("h2", t), h("p", why), h("p", h("b", "У застосунку: "), how), h("p.small.soft", "Джерела: ", src.map(([n, u], i) => [i ? "; " : "", h("a", { href: u, target: "_blank", rel: "noopener" }, n)]), ".")]),
    h("h2", "Чого застосунок не вміє"), h("ul.tips", h("li", "Не бачить рук. Перевірити себе допоможе розділ ", h("a", { href: "#/self" }, "«Перевір себе»"), ", а кілька живих уроків на старті дуже окупаються."), h("li", "Через мікрофон чує, які ноти зіграно й коли, але не силу і не тривалість. Для цього потрібен кабель."), h("li", "Рівень у діагностиці орієнтовний. Відповідність грейдам приблизна й не замінює іспиту."), h("li", "Екранні клавіші вчать читати, чути й запам'ятовувати, але не ставлять руку."))));
}
