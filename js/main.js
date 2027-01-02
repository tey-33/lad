import { h, put, icon, $ } from "./ui/dom.js";
import { onStore, autoSync, sync, local, saveLocal, S } from "./core/store.js";
import { loadSongs } from "./core/songs.js";
import { startMidi, onInputChange, setSens, input } from "./audio/input.js";
import { relink } from "./audio/link.js";
import { closeStage, chip, sourceDialog, liveStage } from "./ui/stage.js";
import * as V from "./ui/views.js";
import { openLesson } from "./ui/lesson.js";
import { openPiece } from "./ui/practice.js";
import { openAssessment } from "./ui/assessment.js";
import { selfPage, openCheck } from "./ui/selfcheck.js";
import { watchRemote } from "./ui/remote.js";
import { wordsPage, watchTerms } from "./ui/explain.js";

const NAV = [["", "Сьогодні", "today"], ["course", "Курс", "course"], ["pieces", "Твори", "music"], ["drills", "Тренажери", "drill"], ["progress", "Прогрес", "chart"]];
const main = $("#main"), src = h("button.chip", { onclick: () => sourceDialog(), "aria-label": "Спосіб гри" });
let route = "", scroll = {}, fresh = false;
function chrome(cur) {
  const link = ([k, t]) => h("a", { href: `#/${k}`, "aria-current": k === cur ? "page" : null }, t);
  put($("#top"), h("div.bar", h("a.logo", { href: "#/" }, "Лад"), h("nav.links", { "aria-label": "Розділи" }, NAV.map(link)), src, h("a.gear", { href: "#/settings", "aria-label": sync.state === "error" ? "Налаштування. Синхронізація не вдалася" : "Налаштування" }, icon("gear"), sync.state === "error" ? h("span.led.err", { style: { position: "absolute", "margin-left": "26px", "margin-top": "-22px" } }) : null)));
  put($("#tabs"), NAV.map(([k, t, i]) => h("a", { href: `#/${k}`, "aria-current": k === cur ? "page" : null }, icon(i), t)));
}
const home = (x) => () => { location.hash = x; };
function render() {
  scroll[route] = scrollY; closeStage(); const [, r = "", arg = ""] = location.hash.split("/"); route = r; chip(src); chrome({ self: "drills", theory: "course" }[r] || r); put(main);
  const page = { "": V.today, course: (e) => V.course(e, arg), pieces: V.library, drills: V.drills, progress: (e) => V.progress(e, arg), settings: V.settings, method: V.method, self: selfPage, words: wordsPage, theory: V.theoryPage }[r];
  if (r === "lesson") return openLesson(arg, home(arg.startsWith("t.") ? "#/theory" : `#/course/${arg.split(".")[0]}`)); if (r === "piece") return openPiece(arg, { exit: home("#/pieces") }); if (r === "self" && arg) return openCheck(arg, home("#/self")); if (r === "test") return openAssessment(home("#/progress"));
  if (!page) { location.hash = "#/"; return; } page(main); document.title = `${NAV.find((n) => n[0] === r)?.[1] || { settings: "Налаштування", method: "Метод", self: "Перевір себе", words: "Словничок", theory: "Теорія" }[r]}, Лад`; if (!arg) scrollTo(0, 0); main.focus({ preventScroll: true });
}
addEventListener("hashchange", () => { if (fresh && !input.mic && !input.remote) return location.reload(); render(); });
onInputChange(() => { chip(src); if (input.source === "midi" && !local.cable) { local.cable = true; saveLocal(); } });
onStore((why) => { if (document.body.classList.contains("stage")) return; if (why === "sync") { chrome(route); if (route === "settings") { const b = $("#syncst"); if (b) V.drawSync(b.parentElement); } } else if (why === "merge" && route !== "settings" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !document.querySelector("dialog[open]")) { const y = scrollY; render(); scrollTo(0, y); } });
setSens(local.sens); watchTerms(main); watchRemote(); loadSongs().finally(() => { render(); autoSync(); });
// MIDI: якщо дозвіл уже є, під'єднуємось без запитань
relink(); navigator.permissions?.query({ name: "midi" }).then((p) => { if (p.state === "granted") startMidi(); }).catch(() => {});
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.search.includes("sw"))) {
  // нова версія вже завантажена: перечитуємо сторінку, але не посеред гри, діалогу, набору тексту чи з увімкненим мікрофоном
  const sw = navigator.serviceWorker, had = !!sw.controller, busy = () => document.body.classList.contains("stage") || document.querySelector("dialog[open]") || input.mic || input.remote || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  const renew = () => { if (fresh && !busy()) { fresh = false; location.reload(); } };
  sw.addEventListener("controllerchange", () => { if (had) { fresh = true; renew(); } });
  sw.register("sw.js").then((reg) => { let last = Date.now(); document.addEventListener("visibilitychange", () => { if (document.hidden) return; renew(); if (Date.now() - last > 6e5) { last = Date.now(); reg.update().catch(() => {}); } }); }).catch(() => {});
}
navigator.storage?.persist?.().catch(() => {});
if (new URLSearchParams(location.search).has("debug")) Promise.all([import("./audio/input.js"), import("./audio/link.js")]).then(([I, L]) => { window.lad = { ...I, ...L, S: () => S, stage: liveStage }; });
