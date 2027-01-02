// Маленькі помічники для розмітки. Тут же назви нот у текстах переходять на C, D, E, якщо так вибрано.
import { local } from "../core/store.js";
import { latinNotes } from "../core/theory.js";
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split("."), el = document.createElement(name || "div");
  if (cls.length) el.className = cls.join(" ");
  if (props === null || typeof props !== "object" || props.nodeType || Array.isArray(props)) { kids.unshift(props); props = {}; }
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = [el.className, v].filter(Boolean).join(" ");
    else if (k === "style" && typeof v === "object") for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k === "svg") el.innerHTML = v; // лише власна розмітка іконок і нот
    else if (k in el && !k.startsWith("aria") && k !== "list" && typeof v !== "string") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  add(el, kids); return el;
}
const add = (el, kids) => { for (const c of kids.flat(9)) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : local.names === "en" ? latinNotes(String(c)) : String(c)); };
export const put = (el, ...kids) => { el.replaceChildren(); add(el, kids); return el; };
export const $ = (s, r = document) => r.querySelector(s);
const I = {
  today: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v9M15 4v9M9 20v-7M15 20v-7"/>', course: '<path d="M4 5h7a2 2 0 0 1 1 1 2 2 0 0 1 1-1h7v14h-7a2 2 0 0 0-1 1 2 2 0 0 0-1-1H4zM12 6v13"/>', music: '<circle cx="7" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M10 18V6l11-2v12"/>', drill: '<path d="M8 21h8l3-16H5zM12 17 16 4"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  star: '<path d="M12 3.5l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17.3l-5.4 2.9 1.1-6.1L3.2 9.9l6.1-.8z"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.8"/><circle cx="8" cy="17" r="2.8"/>', close: '<path d="M5 5l14 14M19 5 5 19"/>', play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="1" fill="currentColor"/>', ear: '<path d="M11 5 6 9H3v6h3l5 4zM15.5 9a4 4 0 0 1 0 6M18.5 6a8.5 8.5 0 0 1 0 12"/>', check: '<path d="M4 12.5 9.5 18 20 6.5"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', keys: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v8M15 5v8M9 19v-6M15 19v-6"/>', wide: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>', plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
};
export const icon = (n) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "ic"); s.setAttribute("aria-hidden", "true"); s.innerHTML = I[n]; return s; };
let tt; export function toast(t, ms = 2600) { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("on"), ms); }
export function seg(opts, val, on, label) { const w = h("div.seg", { role: "group", "aria-label": label }); const draw = (v) => put(w, opts.map(([k, t]) => h("button", { type: "button", "aria-pressed": String(k === v), onclick: () => { draw(k); on(k); } }, t))); draw(val); return w; }
export function dialog(title, ...body) { const d = h("dialog.sheetd", { "aria-label": title }, h("div.row.between", h("h2", title), h("button.gear", { style: { color: "inherit" }, "aria-label": "Закрити", onclick: () => d.close() }, icon("close"))), h("div.stack", { style: { "margin-top": "14px" } }, body)); d.addEventListener("close", () => d.remove()); d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); document.body.append(d); d.showModal(); return d; }
export { plural } from "../core/words.js";
export const pct = (x) => `${Math.round(x * 100)} %`;
