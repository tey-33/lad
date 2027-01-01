// Пояснення для новачка: підкреслені терміни, словничок, кнопка «?» у вправі й легенда кольорів клавіатури.
import { h, put, dialog } from "./dom.js";
import { TERMS, HELP, termBy, termRe } from "../content/terms.js";
import { local, saveLocal } from "../core/store.js";

const RE = termRe(), find = (w) => { const k = termBy.find(([re]) => re.test(w)); return k && !/^Лад/.test(w) ? TERMS[k[1]] : null; };
export function termDialog(t) { const d = dialog(t[1], h("p", t[2]), h("div.row", h("button.btn.main", { onclick: () => d.close() }, "Зрозуміло"))); }
/** Підкреслити в абзацах кожен термін один раз на екран. Кнопки, посилання й живі повідомлення не чіпаємо. */
export function explain(root) {
  if (local.terms === false) return; const seen = new Set([...root.querySelectorAll("button.term")].map((b) => b.dataset.t));
  for (const el of root.querySelectorAll("p, li, h2, span.soft")) {
    if (el.dataset.x || el.closest("button, a, .msg, label, .tile, .sheetd, .pkey, [role=img], .terms, summary, .item")) continue; el.dataset.x = 1;
    for (const n of [...el.childNodes]) { if (n.nodeType !== 3 || n.data.length < 3) continue; const out = []; let at = 0; RE.lastIndex = 0;
      for (const m of n.data.matchAll(RE)) { const t = find(m[0]); if (!t || seen.has(t[1])) continue; seen.add(t[1]); out.push(n.data.slice(at, m.index), h("button.term", { type: "button", "data-t": t[1], onclick: (e) => { e.stopPropagation(); termDialog(t); } }, m[0])); at = m.index + m[0].length; }
      if (out.length) { out.push(n.data.slice(at)); n.replaceWith(...out); } }
  }
}
export function watchTerms(root) { let id; new MutationObserver(() => { clearTimeout(id); id = setTimeout(() => explain(root), 60); }).observe(root, { childList: true, subtree: true }); explain(root); }

const COLORS = [["tip", "Рожева: натискай її"], ["hR", "Синя: права рука"], ["hL", "Оранжева: ліва рука"], ["good", "Зелена: правильно"], ["wrong", "Червона: не та клавіша"]];
const swatch = ([c, t]) => h("span.lgi", h(`i.${c}`), t);
export function helpDialog(key) {
  const [t, steps] = HELP[key] || ["Підказка", ["Роби те, що написано на екрані. Помилятися можна."]], d = dialog(t, h("ol.tips", steps.map((x) => h("li", x))), h("h3", "Кольори клавіш"), h("div.lgs", [...COLORS.map(swatch), h("span.lgi", h("i"), "Біла чи чорна: звичайна клавіша, зараз не потрібна")]), h("div.row", h("button.btn.main", { onclick: () => d.close() }, "Зрозуміло"), h("button.btn", { onclick: () => { d.close(); wordsDialog(); } }, "Словничок")));
  return d;
}
/** Вправи, де легко загубитися, пояснюємо самі, але лише першого разу. */
export function firstTime(key) { const s = (local.seen ||= {}); if (s[key]) return; s[key] = 1; saveLocal(); helpDialog(key); }
const words = () => [...new Set(TERMS.map((t) => t[0]))].map((g) => h("section", h("h3", g), h("dl", TERMS.filter((t) => t[0] === g).flatMap((t) => [h("dt", t[1]), h("dd", t[2])]))));
export function wordsDialog() { dialog("Словничок", h("div.terms", words())); }
export function wordsPage(el) { put(el, h("div.stack", h("h1", "Словничок"), h("p.soft", "Підкреслене слово в уроках можна натиснути, і з'явиться пояснення. А тут усі слова разом.")), h("div.terms.prose", words())); }
/** Рядок над клавіатурою: лише ті кольори, які вже траплялися в цій вправі. text замінює пояснення. */
export function legend(box) { const on = new Set(); let over = {}; const draw = () => put(box, COLORS.filter(([c]) => on.has(c) && over[c] !== "").map(([c, t]) => swatch([c, over[c] || t]))); return { add(c) { if (!on.has(c)) { on.add(c); draw(); } }, text(o) { over = o; draw(); }, clear() { on.clear(); over = {}; draw(); } }; }
