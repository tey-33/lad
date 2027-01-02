// Розділ «Твори»: пошук, швидкий доступ за зірочкою, поради під вивчене й причина, чому твір ще зарано.
import { h, put, icon, dialog } from "./dom.js";
import { S, save, local, saveLocal } from "../core/store.js";
import { SONGS } from "../core/songs.js";
import { allPieces, adoptAll, rawScore, isFav } from "./repo.js";
import { pieceStage, begun } from "../core/plan.js";
import { needsOf, readiness, advise } from "../core/needs.js";
import { isDue, dayNum } from "../core/srs.js";
import { lessonById } from "../content/course.js";
import { THEORY } from "../content/theory.js";

const STG = { new: "Почато", parts: "Вчу частинами", hands: "Вчу руками окремо", tempo: "Піднімаю темп", solo: "Лишилось без підказок", ready: "Вивчено" };
const TAGS = [["all", "Усі жанри"], ["pop", "Поп і рок"], ["film", "Кіно, ігри, аніме"], ["jazz", "Джаз і блюз"], ["ua", "Українські"], ["classic", "Класика й регтайм"], ["folk", "Народні й прості"], ["mine", "Додані файлом"]];
const titleOf = (id) => lessonById[id]?.title || THEORY.find((t) => t.id === id)?.title || "";
const bars = (n) => h("span.stars", { role: "img", "aria-label": `складність ${n} з 8` }, Array.from({ length: 8 }, (_, i) => h(`i${i < n ? ".f" : ""}`)));
export const needs = (id) => SONGS[id]?.needs || (rawScore(id) ? needsOf(rawScore(id)) : []);
/** Картинка твору: його перші ноти. У кожного своя, і без чужих обкладинок. */
function cover(p) {
  const at = SONGS[p.id]?.intro || (() => { const sc = rawScore(p.id), o = []; for (const st of sc?.steps || []) { for (const n of st.notes) o.push([st.t, n.d, n.midi]); if (o.length > 26) break; } return o; })(); if (!at.length) return h("span.cover", { "data-tag": p.tag });
  const t0 = Math.min(...at.map((n) => n[0])), t1 = Math.min(t0 + 480 * 9, Math.max(...at.map((n) => n[0] + n[1]))), lo = Math.min(...at.map((n) => n[2])), hi = Math.max(...at.map((n) => n[2])), W = 44 / (t1 - t0), H = Math.min(4.6, 40 / (hi - lo + 1)), y0 = 28 + ((hi - lo + 1) * H) / 2;
  return h("span.cover", { "data-tag": p.tag, "aria-hidden": "true", svg: `<svg viewBox="0 0 56 56">${at.filter((n) => n[0] < t1).map(([t, d, m]) => `<rect x="${(6 + (t - t0) * W).toFixed(1)}" y="${(y0 - (m - lo + 1) * H).toFixed(1)}" width="${Math.max(2, Math.min(t1 - t, d) * W - 0.8).toFixed(1)}" height="${Math.max(1.8, H - 0.5).toFixed(1)}" rx="1"/>`).join("")}</svg>` });
}
export function setFav(id, on) { S.prefs[`fav.${id}`] = { v: on, u: Date.now() }; save(); }
const star = (p, redraw) => { const b = h("button.star", { "aria-pressed": String(isFav(p.id)), "aria-label": `Швидкий доступ: ${p.title}`, onclick: () => { setFav(p.id, !isFav(p.id)); redraw(); } }, icon("star")); return b; };
/** Твір зарано: чого ще не вчили, де цього навчать, і як відкрити однаково. */
function early(p) {
  const go = (x) => { d.close(); location.hash = x; }, first = p.miss[0];
  const d = dialog(p.title, h("p", "Цей твір краще трохи відкласти. Тут є те, чого ще не було в уроках:"), h("ul.early", p.miss.map((m) => h("li", h("b", m.text[0].toUpperCase() + m.text.slice(1)), h("span.soft", ` Навчить «${titleOf(m.id)}».`)))), h("p.soft", "План дня дійде до цих уроків сам. Тоді твір відкриється."), h("div.row", h("button.btn.main", { onclick: () => go(`#/lesson/${first.id}`) }, `До уроку «${titleOf(first.id)}»`), h("button.btn", { onclick: () => go(`#/piece/${p.id}`) }, "Однаково відкрити")));
}
const norm = (s) => s.toLowerCase().replace(/['’ʼ`".,()«»-]/g, " ").replace(/ё/g, "е").replace(/\s+/g, " ").trim();
/** Усі твори зі станом для цієї людини. */
export const shelf = () => allPieces().map((p) => { const x = S.pieces[p.id], b = begun(x), r = readiness(S, needs(p.id), p.level); return { ...p, ...r, state: b ? "open" : r.state, begun: b, fav: isFav(p.id), st: b ? pieceStage(x) : null }; }).sort((a, b) => a.level - b.level);

let q = "";
export function library(el, { add, remove }) {
  adoptAll(); const body = h("div.stack.lg"), list = h("div.stack.lg"), redraw = () => { const y = scrollY; draw(); scrollTo(0, y); };
  const sub = (p) => { const x = S.pieces[p.id]; if (p.begun) return `${STG[p.st]}${p.st === "parts" ? `: ${x.got} з ${x.of}` : ""}${x.card && isDue(x.card) ? ". Час перевірити на холодну" : ""}`; if (p.state === "locked") return `Ще не вчили: ${p.miss.slice(0, 2).map((m) => m.text).join("; ")}${p.miss.length > 2 ? ` і ще ${p.miss.length - 2}` : ""}`; return p.state === "hard" ? "Усе знайоме, але поки заскладно" : ""; };
  const row = (p) => { const s = sub(p), inner = [cover(p), h("div", h("b", p.title), p.by ? h("span.soft", p.by.replace(/\.$/, "")) : null, s ? h(`span.soft.st${p.state === "locked" ? ".lock" : p.st === "ready" ? ".ok" : ""}`, p.state === "locked" ? icon("lock") : null, s) : null), bars(p.level)];
    return h("li.piece", p.state === "locked" ? h("button.item.far", { onclick: () => early(p) }, inner) : h("a.item", { href: `#/piece/${p.id}` }, inner), star(p, redraw)); };
  const sec = (t, ps, note) => (ps.length ? h("section.stack", h("h2", t), note ? h("p.soft", note) : null, h("ul.list", ps.map(row))) : null);
  const draw = () => {
    const every = shelf(), tag = every.some((p) => p.tag === local.tag) ? local.tag : "all", all = every.filter((p) => tag === "all" || p.tag === tag), words = norm(q).split(" ").filter(Boolean);
    if (words.length) { const hit = all.filter((p) => { const t = norm(`${p.title} ${p.by} ${p.alt || ""}`); return words.every((w) => t.includes(w)); }); return put(list, hit.length ? sec(`Знайдено: ${hit.length}`, hit) : h("p", tag === "all" ? "Такого твору немає. Можна додати свій файлом." : "У цьому жанрі такого немає. Спробуй усі жанри.")); }
    const fav = all.filter((p) => p.fav), tips = advise(S, all, dayNum()), seen = new Set([...fav, ...tips].map((p) => p.id)), rest = all.filter((p) => !seen.has(p.id)), now = rest.filter((p) => p.state === "open"), later = rest.filter((p) => p.state !== "open").sort((a, b) => a.level + a.miss.length * 0.7 - b.level - b.miss.length * 0.7);
    put(list, fav.length ? sec("Швидкий доступ", fav) : tag === "all" ? h("section.stack", h("h2", "Швидкий доступ"), h("p.soft", "Познач твір зірочкою, і він з'явиться тут.")) : null,
      sec("Раджу зараз", tips, "Усе, що тут трапиться, вже було в уроках."), sec("Можна грати", now), later.length ? h("details.later", { open: local.later || null, ontoggle: (e) => { local.later = e.target.open; saveLocal(); } }, h("summary", h("h2", `Згодом: ${later.length}`), h("p.soft", "Відкриються, коли дійдемо до потрібних уроків.")), h("ul.list", later.map(row))) : null);
  };
  const every = allPieces(), find = h("input.find", { type: "search", placeholder: "Назва або автор", "aria-label": "Пошук твору", value: q, oninput: (e) => { q = e.target.value; draw(); } });
  put(body, h("div.row.between", h("h1", "Твори"), h("div", add)), h("div.row.finder", find, h("select.sel", { "aria-label": "Жанр", onchange: (e) => { local.tag = e.target.value; saveLocal(); draw(); } }, TAGS.filter(([k]) => k === "all" || every.some((p) => p.tag === k)).map(([k, t]) => h("option", { value: k, selected: k === (local.tag || "all") }, `${t}, ${k === "all" ? every.length : every.filter((p) => p.tag === k).length}`)))), list,
    h("p.soft.small", "Поділки показують складність від 1 до 8. Приблизно: 4 це Грейд 1, 5 Грейд 2, 6 Грейд 3–4, 7 і 8 від Грейду 5. Офіційно ці обробки ніхто не оцінював."), h("p.soft.small", "Свої твори додавай у форматі MusicXML або MIDI. Ноти в MusicXML точніші: їх віддають MuseScore, Sibelius і Finale. Файл читається на пристрої."), remove);
  draw(); put(el, body);
}
