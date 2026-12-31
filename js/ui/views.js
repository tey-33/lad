// Сторінки: сьогодні, курс, твори, тренажери, прогрес, налаштування, метод.
import { h, put, icon, seg, dialog, toast, pct, plural } from "./dom.js";
import { S, save, local, saveLocal, sync, connect, disconnect, push, reset, exportText, importText, device } from "../core/store.js";
import { buildPlan, pieceStage } from "../core/plan.js";
import { daySum, streak, SKILLS, SKILL_UA, skill } from "../core/state.js";
import { dayKey, DAY, isDue } from "../core/srs.js";
import { summary } from "../core/assess.js";
import { UNITS, LESSONS, JAZZ_UNITS, JAZZ, startUnit, startJazz } from "../content/course.js";
import { allPieces, pieceMap } from "./repo.js";
import { hasPiano, input } from "../audio/input.js";
import { openLesson } from "./lesson.js";
import { openPiece, patchPiece } from "./practice.js";
import { openDrill } from "./drills.js";
import { takesDialog } from "./jazz.js";
import { openAssessment, profile } from "./assessment.js";
import { sourceDialog } from "./stage.js";
import { fromMusicXML, fromMidi, unzipMxl, pack, guessLevel } from "../core/importers.js";
import { fromNotes } from "../core/score.js";
import qrcode from "../vendor/qrcode.mjs";

export const skillVals = () => Object.fromEntries([...SKILLS, "jazz"].map((k) => [k, skill(S, k)]));
export const goalOf = () => S.prefs.goal?.v ?? "jazz";
const back = (hash) => () => { if (location.hash === hash) dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = hash; };
const pref = (k, d) => S.prefs[k]?.v ?? d;
const setPref = (k, v) => { S.prefs[k] = { v, u: Date.now() }; save(); };
const measured = () => SKILLS.some((k) => S.skills[k]?.m);

/** Порядок уроків: з розділу, який відповідає рівню; раніші доступні, але план їх не нав'язує. */
export function lessonPath() { const st = pref("start", null); if (!st) return LESSONS; const order = UNITS.map((u) => u.id), i = Math.max(0, order.indexOf(st)); return UNITS.slice(i).flatMap((u) => u.lessons); }

const jazzPath = () => { const st = pref("startJazz", null), i = Math.max(0, JAZZ_UNITS.findIndex((u) => u.id === st)); return JAZZ_UNITS.slice(i).flatMap((u) => u.lessons); };

/* ---------- Сьогодні ---------- */
export function today(el) {
  const mins = pref("minutes", 20), away = local.away ?? false, plan = buildPlan(S, { minutes: mins, away, lessons: lessonPath(), jazz: jazzPath(), goal: goalOf(), pieces: pieceMap() });
  const blocks = measured() || Object.keys(S.lessons).length > 2 ? plan.blocks : [{ id: "test", kind: "test", title: "Діагностика", why: "Дізнаємось твій рівень і складемо план під тебе.", min: 8, done: false }, ...plan.blocks.slice(0, Math.max(2, plan.blocks.length - 1))];
  const cur = blocks.findIndex((b) => !b.done), left = blocks.filter((b) => !b.done).reduce((a, b) => a + b.min, 0);
  const title = cur < 0 ? "На сьогодні все" : cur === 0 ? `Сьогодні, ${left} ${plural(left, "хвилина", "хвилини", "хвилин")}` : `Лишилося ${left} ${plural(left, "хвилина", "хвилини", "хвилин")}`;
  const n = streak(S);
  put(el, h("section.today.on-dark", h("div.today-head", h("div", h("h1", title), h("p.soft", cur < 0 ? "Перерва зі сном закріпить вивчене. Можна пограти щось для себе." : away ? "План без інструмента: екран, слух і уява." : "Короткі різні блоки замість довгого повторювання одного.")),
    h("div.row", seg([[10, "10 хв"], [20, "20 хв"], [35, "35 хв"]], mins, (v) => { setPref("minutes", v); today(el); }, "Тривалість"), seg([[false, "З піаніно"], [true, "Без"]], away, (v) => { local.away = v; saveLocal(); today(el); }, "Чи є поруч інструмент"))),
    h("div.felt"), h("div.keys", blocks.map((b, i) => h(`button.pkey${b.done ? ".done" : ""}`, { onclick: () => launch(b) }, h("div.cap", i === cur ? h("span.now", { style: { color: "#fff" } }, "Почни тут") : b.done ? h("span.tick", { style: { color: "#0a6446" } }, "Зроблено") : null, h("b", b.title), h("span", `${b.min} хв. ${b.why}`)))))),
    h("section.facts", h("div", h("h2", n ? `${n} ${plural(n, "день", "дні", "днів")} занять поспіль` : "Цей тиждень"), week()), h("div", h("h2", "Рівень"), levelLine())),
    h("p.soft.small", "Чому заняття складене саме так: ", h("a", { href: "#/method" }, "на яких дослідженнях воно тримається"), "."));
}
function week() { const d = [], now = Date.now(), wd = ["нд", "пн", "вт", "ср", "чт", "пт", "сб"], goal = pref("minutes", 20) * 60; for (let i = 6; i >= 0; i--) { const t = now - i * DAY, s = daySum(S, dayKey(t)); d.push(h(`div${i ? "" : ".is"}`, { title: `${Math.round(s.sec / 60)} хв` }, h("i", { style: { "--h": `${Math.min(100, (s.sec / goal) * 100)}%` } }), wd[new Date(t).getDay()], h("span", { style: { display: "block" } }, s.sec >= 30 ? `${Math.max(1, Math.round(s.sec / 60))} хв` : "–"))); } return h("div.week", d); }
function levelLine() { const s = measured() ? summary(skillVals()) : null; if (!s) return h("div.stack", h("p", "Ще не виміряно. Діагностика займе до десяти хвилин."), h("a.btn", { href: "#/test" }, "Пройти діагностику")); return h("div.stack", h("p", h("b", s.level.name), `. ${s.level.about}`), s.weak.length ? h("p.soft", `Зараз стримує: ${s.weak.map((k) => SKILL_UA[k].toLowerCase()).join(", ")}.`) : null, h("a.btn", { href: "#/progress" }, "Подивитися профіль")); }
function launch(b) {
  const home = back("#/"); const need = ["piece", "cold", "sight", "tech"].includes(b.kind) && !hasPiano();
  const go = () => { if (b.kind === "test") return openAssessment(home); if (b.kind === "lesson") return openLesson(b.lesson, home); if (b.kind === "piece") return openPiece(b.piece, { exit: home }); if (b.kind === "cold") return openPiece(b.piece, { cold: true, exit: home }); if (b.kind === "mental") return openDrill("mental", b.piece ? { piece: b.piece } : {}, home); openDrill(b.kind, { n: b.kind === "sight" ? 2 : undefined }, home); };
  if (need && !local.asked) { local.asked = true; saveLocal(); return sourceDialog(go); } go();
}

/* ---------- Курс ---------- */
export function course(el, focus) {
  const jz = focus ? focus[0] === "j" : local.tab === "jazz", sum = measured() ? summary(skillVals()) : null, key = jz ? "startJazz" : "start", jv = skill(S, "jazz"), rec = pref(key, null) || (jz ? (jv === null ? "j1" : startJazz(jv).id) : sum ? startUnit(sum.overall).id : "u1");
  const cnt = (ls) => `${ls.filter((l) => S.lessons[l.id]?.done).length} з ${ls.length}`;
  put(el, h("div.stack", h("div.row.between", h("h1", "Курс"), seg([["base", `Основи, ${cnt(LESSONS)}`], ["jazz", `Джаз, ${cnt(JAZZ)}`]], jz ? "jazz" : "base", (v) => { local.tab = v; saveLocal(); if (focus) history.replaceState(null, "", "#/course"); course(el); }, "Доріжка")), h("p.soft", jz ? "Перший розділ можна пройти, не знаючи нот: вистачить слуху й трьох клавіш. Далі джаз іде поруч з основами. Для розділів із двома руками зручно мати пройденими перші чотири розділи основ." : "Усі розділи відкриті. Якщо щось уже вмієш, починай із потрібного місця: план дня підлаштується.")),
    h("div", (jz ? JAZZ_UNITS : UNITS).map((u) => h("section.unit", { id: u.id }, h("div.stack", u.id === rec ? h("span.tag", "Почни звідси") : null, h("h2", u.title), h("p.soft", u.about), u.id !== rec ? h("button.btn.quiet.small", { style: { "margin-left": "-18px" }, onclick: () => { setPref(key, u.id); toast(`План дня йтиме від розділу «${u.title}».`); course(el, u.id); } }, "Почати план звідси") : null),
      h("ul.list", u.lessons.map((l) => { const st = S.lessons[l.id]; return h("li", h("a.item", { href: `#/lesson/${l.id}` }, h(`span.mark${st?.done ? ".ok" : ""}`, st?.done ? icon("check") : null), h("div", h("b", l.title), h("span.soft", st?.done ? `Пройдено, точність ${pct(st.acc)}` : st?.at ? `Зупинився на кроці ${st.at + 1} з ${l.steps.length}` : `${l.steps.length} ${plural(l.steps.length, "крок", "кроки", "кроків")}`)))); }))))));
  if (focus) document.getElementById(focus)?.scrollIntoView();
}

/* ---------- Твори ---------- */
const bars = (n) => h("span.stars", { role: "img", "aria-label": `складність ${n} з 8` }, Array.from({ length: 8 }, (_, i) => h(`i${i < n ? ".f" : ""}`)));
const STG = { new: "Ще не починав", hands: "Вчу руками окремо", tempo: "Піднімаю темп", solo: "Лишилось без підказок", ready: "Готово" };
export function library(el) {
  const every = allPieces().sort((a, b) => a.level - b.level), tag = local.tag || "all", all = every.filter((p) => tag === "all" || p.tag === tag || S.pieces[p.id]?.on), mine = all.filter((p) => S.pieces[p.id]?.on), rest = all.filter((p) => !S.pieces[p.id]?.on);
  const row = (p) => { const x = S.pieces[p.id]; return h("li", h("a.item", { href: `#/piece/${p.id}` }, h("div", h("b", p.title), h("span.soft", x?.on ? `${p.by.replace(/\.$/, "")}. ${STG[pieceStage(x)]}${x.card && isDue(x.card) ? ". Час перевірити на холодну" : ""}` : p.by)), bars(p.level)), null); };
  const file = h("input", { type: "file", accept: ".musicxml,.xml,.mxl,.mid,.midi", hidden: true, onchange: (e) => e.target.files[0] && importFile(e.target.files[0], el) });
  put(el, h("div.row.between", h("h1", "Твори"), h("div", file, h("button.btn", { onclick: () => file.click() }, "Додати свій твір"))),
    mine.length ? h("section.stack", h("h2", "Вчу зараз"), h("ul.list", mine.map(row))) : null, h("section.stack", h("h2", mine.length ? "Решта" : "Вибери перший твір"), h("div.row", h("select.sel", { "aria-label": "Які твори показати", onchange: (e) => { local.tag = e.target.value; saveLocal(); library(el); } }, [["all", "Усі твори"], ["ua", "Українські"], ["jazz", "Джаз і блюз"], ["classic", "Класика й регтайм"], ["folk", "Народні й прості"], ["mine", "Мої"]].map(([k, t]) => h("option", { value: k, selected: k === tag }, `${t}, ${k === "all" ? every.length : every.filter((p) => p.tag === k).length}`)))), h("ul.list", rest.map(row))),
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
const T = [["notes", "Ноти на швидкість", "Картки, що повертаються саме тоді, коли ти от-от забудеш.", "reading"], ["rhythm", "Ритм", "Простукати однією чи двома руками. Можна без клавіш.", "rhythm"], ["ear", "Слух", "Інтервали, мажор і мінор, мелодії на слух.", "ear"], ["chords", "Акорди", "Зібрати акорд за назвою, обернення, ступені.", "harmony"], ["sight", "Читання з листа", "Щоразу новий аркуш під твій рівень. Без зупинок.", "play"], ["mental", "Гра подумки", "Розібрати ноти очима й зіграти з пам'яті.", "memory"], ["tech", "Гами й вправи", "Гами, арпеджіо, Ганон. Двічі чисто, і темп росте.", "play"]];
const TJ = [["jam", "Джем", "Соло під бас, ударні й акорди. Дванадцять форм, усі тональності, запис і розбір.", "jazz"], ["trade", "Перекличка", "Почути фразу й одразу відповісти нею, не зупиняючи ритму.", "jazz"], ["comp", "Акомпанемент", "Акорди під живий бас. Дві ноти або повні.", "jazz"], ["symbols", "Знаки акордів", "Dm7, G7, Cmaj7: побачити й натиснути.", "jazz"], ["jear", "Джазовий слух", "Свінг, септакорди й гармонічні ходи.", "jazz"]];
export function drills(el) { put(el, h("div.stack", h("h1", "Тренажери"), h("p.soft", "Складність сама йде за твоєю точністю. Усе, крім читання з листа, зручно робити й без інструмента.")), h("section.stack", h("div.tiles", T.map(tile))), h("section.stack", h("div.row.between", h("h2", "Джаз"), h("button.btn", { onclick: takesDialog }, "Мої соло")), h("div.tiles", TJ.map(tile)))); }
function tile([k, t, p, sk]) { return h("button.tile", { onclick: () => openDrill(k, {}, back("#/drills")) }, h("b", t), h("span.soft", p), h("span.lv", skill(S, sk) === null ? "Рівень підбереться сам" : `Рівень ${skill(S, sk).toFixed(1).replace(".", ",")} з 8`)); }

/* ---------- Прогрес ---------- */
export function progress(el) {
  const v = skillVals(), sum = measured() ? summary(v) : null, tests = Object.values(S.tests).filter((t) => t.v).sort((a, b) => a.u - b.u); let tot = 0, nt = 0; for (const k of Object.keys(S.days)) { const d = daySum(S, k); tot += d.sec; nt += d.notes; }
  const cards = Object.entries(S.cards), slow = cards.filter(([, c]) => c.n >= 3).sort((a, b) => (b[1].ms || 0) + b[1].l * 800 - (a[1].ms || 0) - a[1].l * 800).slice(0, 5), done = Object.values(S.lessons).filter((l) => l.done).length;
  const last = Math.max(0, ...SKILLS.map((k) => S.skills[k]?.m || 0)), old = last && Date.now() - last > 14 * DAY;
  put(el, h("div.row.between", h("h1", "Прогрес"), h("a.btn", { href: "#/test", class: old || !last ? "main" : "" }, last ? "Повторити діагностику" : "Пройти діагностику")),
    h("section.panel.stack.lg", sum ? h("div", h("h2", sum.level.name), h("p.soft", sum.level.about)) : h("p", "Профіль заповниться після діагностики або перших тренувань."), profile(v, sum?.weak), h("p.soft.small", "Шкала від 0 до 8. Після діагностики рівні поволі рухаються за твоїми результатами у вправах.")),
    tests.length > 1 ? h("section.panel.stack", h("h2", "Як змінювався рівень"), h("div", { style: { overflow: "auto" } }, h("table.t.num", h("thead", h("tr", h("th", "Дата"), SKILLS.map((k) => h("th", SKILL_UA[k])))), h("tbody", tests.slice(-6).reverse().map((t) => h("tr", h("td", new Date(t.u).toLocaleDateString("uk")), SKILLS.map((k) => h("td", t.v[k] === undefined ? "–" : t.v[k].toFixed(1).replace(".", ","))))))))) : null,
    h("section.facts", h("div", h("h2", "Останні сім днів"), week()), h("div", h("h2", "Разом"), h("p", `${Math.floor(tot / 3600)} год ${Math.round((tot % 3600) / 60)} хв занять, ${nt.toLocaleString("uk")} ${plural(nt, "нота", "ноти", "нот")}, ${done} з ${LESSONS.length + JAZZ.length} уроків.`)),
      slow.length ? h("div", h("h2", "Ноти, що гальмують"), h("ul.tips", slow.map(([id, c]) => h("li", `${noteLabel(id)}: ${((c.ms || 0) / 1000).toFixed(1).replace(".", ",")} с`)))) : null));
}
import { nm } from "./drills.js";
import { noteName, spell } from "../core/theory.js";
const noteLabel = (id) => `${nm(+id.slice(1)).toLowerCase()} (${noteName(spell(+id.slice(1)), "en", true)}), ${id[0] === "R" ? "скрипковий" : "басовий"} ключ`;

/* ---------- Налаштування ---------- */
export function settings(el) {
  const row = (t, p, c) => h("div.set", h("div", h("h3", t), p ? h("p.soft.small", p) : null), c), syncBox = h("div");
  const theme = (v) => { local.theme = v; saveLocal(); if (v === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v; };
  put(el, h("h1", "Налаштування"), h("section.panel.stack", h("h2", "Спільний прогрес на телефоні й комп'ютері"), syncBox),
    h("section.panel", h("h2", "Мета"), row("Куди йде план дня", goalOf() === "jazz" ? "Основи щодня, а поруч один джазовий крок." : "Класика, пісні й читання. Джазові уроки лишаються в курсі, але план їх не пропонує.", seg([["jazz", "Основи й джаз"], ["classic", "Лише основи"]], goalOf(), (v) => { setPref("goal", v); settings(el); }, "Мета"))),
    h("section.panel", h("h2", "Гра"), row("Спосіб гри", { midi: "Кабель USB (MIDI)", mic: "Мікрофон", touch: "Клавіші на екрані" }[input.source], h("button.btn", { onclick: () => sourceDialog(() => settings(el)) }, "Змінити")),
      row("Метроном під час гри", "Вступ звучить завжди.", seg([[true, "Так"], [false, "Ні"]], local.click, (v) => { local.click = v; saveLocal(); }, "Метроном")),
      row("Супровід у джазових п'єсах", "Бас, ударні й акорди.", seg([[true, "Так"], [false, "Ні"]], local.band !== false, (v) => { local.band = v; saveLocal(); }, "Супровід")),
      row("Я в навушниках", "Тоді мікрофон не чує супроводу, і його можна вмикати разом із розбором гри.", seg([[true, "Так"], [false, "Ні"]], !!local.phones, (v) => { local.phones = v; saveLocal(); }, "Навушники")),
      row("Затримка мікрофона", "Якщо граєш рівно, а застосунок каже «пізно», додай 20–40 мс.", h("label.row", h("input", { type: "number", min: -200, max: 300, step: 10, value: local.micLag, style: { width: "84px", "min-height": "44px", padding: "0 8px" }, onchange: (e) => { local.micLag = Math.max(-200, Math.min(300, +e.target.value || 0)); saveLocal(); } }), "мс"))),
    h("section.panel", h("h2", "Вигляд"), row("Назви нот", null, seg([["ua", "До, ре, мі"], ["en", "C, D, E"]], local.names, (v) => { local.names = v; saveLocal(); }, "Назви нот")), row("Тема", null, seg([["auto", "Як у системі"], ["light", "Світла"], ["dark", "Темна"]], local.theme, theme, "Тема"))),
    h("section.panel.stack", h("h2", "Копія у файл"), h("div.row", h("button.btn", { onclick: () => { const a = h("a", { href: URL.createObjectURL(new Blob([exportText()], { type: "application/json" })), download: `lad-${dayKey()}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } }, "Зберегти копію"), filePick(el), h("button.btn.quiet.danger", { onclick: () => { const d = dialog("Стерти весь прогрес?", h("p", "Зникнуть рівні, уроки, твори й картки на всіх під'єднаних пристроях. Скасувати це не можна. Спершу краще зберегти копію."), h("div.row", h("button.btn", { onclick: () => d.close() }, "Лишити"), h("button.btn.danger", { onclick: () => { reset(); d.close(); toast("Прогрес стерто."); settings(el); } }, "Стерти"))); } }, "Стерти прогрес"))),
    h("p.soft.small", "Звук рояля: Salamander Grand Piano, Alexander Holm, CC BY 3.0. Нотний шрифт Bravura і шрифт Geologica: SIL OFL 1.1. Класика: набори Mutopia Project зі статусом суспільного надбання. ", h("a", { href: "#/method" }, "Метод і джерела"), `. Пристрій: ${device}.`));
  drawSync(syncBox);
}
const filePick = (el) => { const f = h("input", { type: "file", accept: ".json", hidden: true, onchange: async (e) => { try { importText(await e.target.files[0].text()); toast("Копію додано до прогресу."); settings(el); } catch (x) { toast(x instanceof SyntaxError ? "Це не копія прогресу з «Ладу»." : x.message, 4000); } } }); return h("span", f, h("button.btn", { onclick: () => f.click() }, "Відкрити копію")); };
export function drawSync(box) {
  if (sync.on) {
    const st = { busy: "Синхронізую…", ok: `Збережено ${new Date(sync.last).toLocaleString("uk", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.`, error: sync.error, idle: "Під'єднано." }[sync.state];
    return put(box, h("p", { id: "syncst", style: sync.state === "error" ? { color: "var(--bad)" } : {} }, st), h("p.soft.small", `Репозиторій ${sync.repo}. Прогрес із різних пристроїв зливається, а не затирається.`), h("div.row", { style: { "margin-top": "12px" } }, h("button.btn", { onclick: () => push() }, "Синхронізувати зараз"), h("button.btn", { onclick: showQr }, "Під'єднати телефон"), h("button.btn.quiet.danger", { onclick: () => { disconnect(); drawSync(box); } }, "Від'єднати цей пристрій")));
  }
  const tk = h("input", { type: "password", id: "tk", autocomplete: "off", spellcheck: "false", placeholder: "github_pat_…" }), rp = h("input", { type: "text", id: "rp", value: sync.repo, autocapitalize: "off", spellcheck: "false" }), err = h("p", { role: "alert", style: { color: "var(--bad)" } }), btn = h("button.btn.main", { type: "submit" }, "Під'єднати");
  put(box, h("p", "Зараз прогрес лежить лише на цьому пристрої. Щоб він був спільним, потрібен ключ до твого приватного репозиторію на GitHub. Це робиться один раз."),
    h("ol.tips", { style: { "margin-top": "10px" } }, h("li", h("a", { href: "https://github.com/settings/personal-access-tokens/new", target: "_blank", rel: "noopener" }, "Створи ключ на GitHub"), ": назва «lad», термін до року."), h("li", "Repository access: Only select repositories, вибери ", h("b", sync.repo.split("/")[1]), "."), h("li", "Permissions, Repository permissions, Contents: Read and write."), h("li", "Скопіюй ключ і встав сюди. На телефон його перенесе QR-код.")),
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
  ["Слухати власне соло", "У 73 студентів-духовиків якість імпровізації найкраще передбачала самооцінка, а другим було вміння повторити почуте. Це зв'язок, а не доказ причини. Сорок три школярі помітно зросли вже за шість тижнів занять, і порядок «спершу блюз» чи «спершу лади» нічого не змінив.", "Джем записує соло. Спершу слухаєш і оцінюєш себе, тільки тоді бачиш розбір і вибираєш одну мету.", [["May, 2003", `${C}w:f07050ba-e886-47a4-86b3-7da0f3ccdfce${tail}`], ["Marino та ін., 2023", `${C}w:e60f3b1c-119d-4c49-a2e7-17b7724a413d${tail}`]]],
  ["Свінг не ділиться на три", "Правило «дві третини й одна третина» справджується лише в певному темпі. Повільно довга нота довша, швидко вісімки майже рівні. У 456 записаних соло типове співвідношення близько 1,3 до 1.", "Супровід міняє свінг разом із темпом, а розбір соло показує твоє співвідношення без вироку «правильно» чи «ні».", [["Friberg, Sundström, 2002", `${C}w:d3616c5d-985d-4aa4-9048-5aa002f2d6de${tail}`], ["Corcoran, 2021", `${C}w:79b2b61a-a8d8-41c2-a0e1-f7df9fa9ec15${tail}`]]],
];
export function method(el) {
  put(el, h("article.prose", h("h1", "Як тут вчать і чому"), h("p", { style: { "margin-top": "12px" } }, "Правила занять спираються на дослідження. Де докази слабкі або суперечливі, так і написано. Сам застосунок у дослідженнях не перевіряли."),
    R.map(([t, why, how, src]) => [h("h2", t), h("p", why), h("p", h("b", "У застосунку: "), how), h("p.small.soft", "Джерела: ", src.map(([n, u], i) => [i ? "; " : "", h("a", { href: u, target: "_blank", rel: "noopener" }, n)]), ".")]),
    h("h2", "Чого застосунок не вміє"), h("ul.tips", h("li", "Не бачить рук. Поставу, напруження й біль оцінить лише вчитель. Кілька живих уроків на старті дуже окупаються."), h("li", "Через мікрофон чує, які ноти зіграно й коли, але не силу і не тривалість. Для цього потрібен кабель."), h("li", "Рівень у діагностиці орієнтовний. Порівняння з Grade приблизне й не замінює іспиту."), h("li", "Екранні клавіші вчать читати, чути й запам'ятовувати, але не ставлять руку."))));
}
