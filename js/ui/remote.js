// Керування з піаніно: п'ять крайніх правих білих клавіш натискають кнопки на екрані, щоб не тягнутися до телефона.
import { h, put, dialog, toast } from "./dom.js";
import { S, save } from "../core/store.js";
import { input, onInputChange } from "../audio/input.js";
import { audio } from "../audio/sound.js";
import { remoteKeys } from "../core/theory.js";
import { liveStage } from "./stage.js";

const N = 5, top = () => S.prefs.remote?.v || 0, seen = (b) => !b.disabled && b.getClientRects().length > 0;
export const remoteOn = () => input.source === "midi" && top() > 0;
const setTop = (v) => { S.prefs.remote = { v, u: Date.now() }; save(); mark(); };
/** Кнопки в порядку номерів: спершу головна, далі решта згори вниз. */
export function targets() {
  const d = [...document.querySelectorAll("dialog[open]")].at(-1); if (d) return [[...d.querySelectorAll(".btn.main")].find(seen) || d.querySelector(".gear")].filter(Boolean);
  const m = document.getElementById("main"), all = (r) => [...r.querySelectorAll(".btn")].filter(seen);
  if (!document.body.classList.contains("stage")) return /^(#\/?)?$/.test(location.hash) ? all(m).filter((b) => b.matches(".main")).slice(0, 1) : [];
  const res = m.querySelector(".res"), own = res && !document.body.classList.contains("playing") ? all(res) : [], l = own.length ? own : all(m);
  return [...l.filter((b) => b.matches(".main")), ...l.filter((b) => !b.matches(".main"))].slice(0, N);
}
let id; function mark() { clearTimeout(id); id = setTimeout(() => { const on = remoteOn() ? targets() : []; for (const b of document.querySelectorAll("[data-k]")) if (!on.includes(b)) delete b.dataset.k; on.forEach((b, i) => { if (b.dataset.k !== String(i + 1)) b.dataset.k = i + 1; }); }, 30); }

let learn = null, last = 0;
/** true: натискання було командою, у вправу воно не йде. */
function command(m) {
  if (learn) return learn(m);
  if (!remoteOn()) return false; const i = remoteKeys(top(), N).indexOf(m); if (i < 0) return false;
  // нота, яка потрібна у вправі, завжди лишається нотою
  const run = liveStage()?.run; if (input.want?.includes(m) || (run && run.state !== "idle" && run.sel?.steps.some((st) => st.notes.some((n) => n.midi === m)))) return false;
  const b = targets()[i]; if (!b) return false; const now = performance.now(); if (now - last < 350) return true; last = now;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) { toast("Торкнись екрана один раз: без цього браузер не вмикає звук.", 5000); return true; }
  audio(); liveStage()?.beat(); b.classList.add("hit"); setTimeout(() => b.classList.remove("hit"), 180); b.click(); return true;
}
/** П'ять крайніх клавіш із номерами кнопок. */
const strip = () => h("div.rk", { role: "img", "aria-label": "П'ять крайніх правих білих клавіш. Номери справа наліво: 1, 2, 3, 4, 5." }, h("i", "…"), [5, 4, 3, 2, 1].map((n) => h("b", String(n))));
export function remoteSetup() {
  const box = h("div.stack"), d = dialog("Керування з піаніно", box);
  const ready = () => { learn = null; put(box, strip(), h("p", "Найправіша біла клавіша натискає головну кнопку: «Грати», «Далі», «Стоп». Наступні чотири ліворуч від неї натискають інші кнопки."), h("p", "На кнопках тепер є номери. Клавіша діє, коли інших не натиснуто. Якщо вона потрібна у творі, то лишається нотою."), h("div.row", h("button.btn.main", { onclick: () => d.close() }, "Зрозуміло"))); mark(); };
  put(box, h("p", "Крайні праві клавіші можуть натискати кнопки на екрані, щоб не тягнутися до телефона."), h("p", h("b", input.source === "midi" ? "Натисни найправішу білу клавішу піаніно." : "Під'єднай кабель і натисни найправішу білу клавішу піаніно.")), h("div.row", h("button.btn.quiet", { onclick: () => { setTop(0); d.close(); } }, "Без цього")));
  const warn = h("p.msg.bad"); box.append(warn);
  learn = (m) => { if (m < 72 || !remoteKeys(m, 1).length) { warn.textContent = "Це не крайня. Потрібна остання біла праворуч."; return true; } last = performance.now(); setTop(m); ready(); return true; };
  d.addEventListener("close", () => { learn = null; mark(); });
}
/** Уперше пропонуємо самі: щойно відкрито вправу з під'єднаним кабелем. */
let asked = false; function offer() { if (asked || S.prefs.remote || input.source !== "midi" || !liveStage() || document.querySelector("dialog[open]") || document.body.classList.contains("playing")) return; asked = true; remoteSetup(); }
export const remoteOff = () => setTop(0);
export function watchRemote() {
  input.cmd = command; new MutationObserver(() => { mark(); if (!asked) setTimeout(offer, 500); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden", "disabled", "open"] });
  onInputChange(() => { document.body.classList.toggle("wired", input.source !== "touch"); mark(); offer(); }); mark();
}
