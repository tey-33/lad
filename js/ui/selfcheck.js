// «Перевір себе»: як має бути, запис себе на камеру чи мікрофон, кілька чесних питань і що виправити.
import { h, put, icon, plural } from "./dom.js";
import { S, save, track } from "../core/store.js";
import { TOPICS, topicById } from "../content/selfcheck.js";
import { resultOf, ready, again } from "../core/selfcheck.js";
import { dayNum } from "../core/srs.js";
import { stage } from "./stage.js";
import { goalOf } from "./path.js";
import { input, startMic, stopMic } from "../audio/input.js";
import { hush } from "../audio/sound.js";

const MAX = 60;
/* Схеми: добре зеленим, погано червоним. */
const PIC = {
  seat: ["Посадка збоку: передпліччя паралельне підлозі, лікоть трохи попереду тулуба, стопи на підлозі", "0 0 320 220", '<path class="ln" d="M20 206H300"/><path class="ob" d="M70 142h66v9H70zM78 151v55M128 151v55M218 112h74v12h-74zM280 124v82"/><circle class="bd" cx="122" cy="34" r="15"/><path class="bd" d="M120 50C112 82 112 112 116 138M118 64C126 84 132 98 136 109M116 138H182M182 138V200h20"/><path class="ok" d="M136 109H206M206 109q12-3 18 3"/><path class="gd" d="M136 109H300"/>'],
  wrist: ["Три положення зап'ястя: провисло, рівно, задерте", "0 0 330 130", '<g class="no"><path d="M8 62 58 88 78 62q9-5 14 8"/></g><g class="ok"><path d="M120 68H172q24-8 32 10"/></g><g class="no"><path d="M232 70 270 46 296 62q10 4 12 16"/></g><path class="ln" d="M70 82h30M186 82h30M290 82h30"/><text x="52" y="118">провисло</text><text x="166" y="118">рівно</text><text x="278" y="118">задерте</text>'],
};
const pic = (k) => { const [t, vb, svg] = PIC[k], w = h("div.pic", { role: "img", "aria-label": t, svg: `<svg viewBox="${vb}" aria-hidden="true">${svg}</svg>` }); return w; };
const status = (t) => { const r = resultOf(S, t.id); if (!r) return ready(S, t, goalOf()) ? "Ще не перевіряли" : "Стане в пригоді трохи згодом"; const d = dayNum() - dayNum(r.at), ago = d <= 0 ? "сьогодні" : d === 1 ? "учора" : `${d} ${plural(d, "день", "дні", "днів")} тому`; return `${r.bad.length ? `Є що поправити: ${r.bad.length}` : r.dim?.length ? "Оцінено не все" : "Усе гаразд"}, ${ago}`; };

export function selfPage(el) {
  const list = TOPICS.filter((t) => !t.jazz || goalOf() === "jazz"), todo = list.flatMap((t) => (resultOf(S, t.id)?.bad || []).filter((i) => t.checks[i]).map((i) => [t, t.checks[i][1]]));
  put(el, h("div.stack", h("h1", "Перевір себе"), h("p.soft", { style: { "max-width": "68ch" } }, "Застосунок не бачить рук і не розуміє, чи гарно звучить. Це можеш помітити ти: записати себе, подивитися збоку й відповісти на кілька питань. Раз на кілька днів заняття саме запропонує одну тему.")),
    todo.length ? h("section.stack", h("h2", "Над чим працюєш"), h("ul.tips", todo.slice(0, 5).map(([t, x]) => h("li", h("b", `${t.title}. `), x)))) : null,
    h("section.stack", h("h2", "Теми"), h("ul.list", list.map((t) => { const r = resultOf(S, t.id); return h("li", h("a.item", { href: `#/self/${t.id}` }, h(`span.mark${r && again(r) > 7 ? ".ok" : ""}`, r && again(r) > 7 ? icon("check") : null), h("div", h("b", t.title), h("span.soft", `${t.short} ${status(t)}.`)))); }))),
    h("section.stack.prose", h("h2", "Коли себе замало"), h("p", "Запис допомагає оцінювати себе точніше, але новачок не завжди знає, що саме шукати. Якщо та сама відповідь «ні» тримається кілька тижнів, покажи відео вчителеві: вистачить одного уроку, можна й онлайн."), h("p", h("b", "Біль, печіння чи оніміння не тренують. "), "Зупинись, а якщо повторюється, звернися до лікаря."),
      h("h2", "Після п'ятого грейду"), h("p", "Курс тут закінчується, музика ні. Бери твори зі списків ABRSM на пів кроку складніші за те, що вже виходить, і додавай їх у «Твори» файлом. Порівнюй свій запис із двома різними виконавцями: що кожен робить із темпом, гучністю й паузами.")));
}

export function openCheck(id, exit) {
  const t = topicById[id]; if (!t) return exit();
  const s = stage({ title: t.title, exit, dots: 3 }); s.src.hidden = true; let stream = null, rec = null, url = "", clock = 0, alive = true, mic = false;
  const off = () => { clearInterval(clock); if (rec?.state === "recording") { rec.onstop = null; rec.stop(); } rec = null; stream?.getTracks().forEach((x) => x.stop()); stream = null; if (mic) { mic = false; startMic(); } };
  s.cleanup.push(() => { alive = false; off(); if (url) URL.revokeObjectURL(url); });
  const show = (n, body, ...tools) => { s.clear(); s.kb.hidden = true; s.setDots(3, n); put(s.body, h("div.mid.stack.lg", { style: { "max-width": "680px" } }, body)); put(s.tools, tools); s.body.scrollTop = 0; s.beat(); };
  const intro = () => { off(); show(0, [h("h2", "Як має бути"), t.pic ? pic(t.pic) : null, h("ul.tips", t.how.map((x) => h("li", x))), h("div.panel.stack", h("h3", "Що зробити"), h("p", t.task), t.rec && t.shot ? h("p.soft", t.shot) : null), t.rec ? h("p.soft.small", "Запис лишається в пам'яті цієї сторінки, нікуди не надсилається і зникає, щойно вийдеш.") : null],
    t.rec ? h("button.btn", { onclick: () => ask() }, "Без запису") : null, t.rec ? h("button.btn.main", { onclick: prepare }, t.rec === "video" ? "Увімкнути камеру" : "Увімкнути мікрофон") : h("button.btn.main", { onclick: () => ask() }, "Уже зроблено")); };
  const fail = (e) => { off(); show(1, [h("h2", "Запис не вмикається"), h("p", e?.name === "NotAllowedError" ? "Браузер не дав доступу. Дозволь його для цього сайту біля адреси сторінки або зніми себе звичайною камерою телефона." : e?.name === "NotFoundError" ? `На цьому пристрої не видно ${t.rec === "video" ? "камери" : "мікрофона"}. Відкрий «Лад» на телефоні або зніми себе звичайною камерою.` : "Цей браузер не вміє записувати. Зніми себе звичайною камерою телефона, подивись і повертайся до питань.")], h("button.btn", { onclick: intro }, "Назад"), h("button.btn.main", { onclick: () => ask() }, "До питань")); };
  let face = "user";
  async function prepare() {
    try {
      off(); hush(); if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("none");
      if (input.micState === "on") { stopMic(); mic = true; }
      const got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: t.rec === "video" ? { facingMode: face, width: { ideal: 1280 }, height: { ideal: 720 } } : false });
      if (!alive) return got.getTracks().forEach((x) => x.stop()); stream = got;
    } catch (e) { return alive ? fail(e) : undefined; }
    const v = t.rec === "video" ? h("video.cam", { "aria-label": "Зображення з камери" }) : null; if (v) { v.muted = true; v.playsInline = true; v.autoplay = true; v.srcObject = stream; }
    const time = h("p.big-q.num", { role: "timer" }, "0:00"), go = h("button.btn.main", { onclick: () => (rec ? rec.stop() : start()) }, "Записати"), flip = v ? h("button.btn", { onclick: () => { face = face === "user" ? "environment" : "user"; prepare(); } }, "Інша камера") : null;
    const start = () => {
      const parts = []; try { rec = new MediaRecorder(stream); } catch (e) { return fail(e); } const type = rec.mimeType; rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
      rec.onstop = () => { const b = new Blob(parts, { type: type || parts[0]?.type || "" }); rec = null; off(); if (url) URL.revokeObjectURL(url); url = b.size ? URL.createObjectURL(b) : ""; if (alive) ask(); };
      rec.start(); const t0 = Date.now(); put(go, icon("stop"), "Зупинити"); if (flip) flip.hidden = true;
      clock = setInterval(() => { const x = Math.floor((Date.now() - t0) / 1000); s.beat(); time.textContent = `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`; if (x >= MAX && rec) rec.stop(); }, 250);
    };
    show(1, [h("h2", t.task), v, time, h("p.soft", v ? `${t.shot} Запис до хвилини.` : "Поклади пристрій за крок-два від інструмента. Запис до хвилини.")], h("button.btn", { onclick: intro }, "Назад"), flip, go);
  }
  const ask = () => {
    const ans = t.checks.map(() => null), video = t.rec === "video", m = url ? h(video ? "video.cam" : "audio", { src: url, controls: true, "aria-label": "Твій запис" }) : null; if (m) m.playsInline = true;
    const done = h("button.btn.main", { onclick: () => result(ans), disabled: true }, "Підсумок");
    const row = ([q], i) => { const box = h("div.seg", { role: "group", "aria-label": q }), draw = () => put(box, [[1, "Так"], [0, "Ні"], [2, video ? "Не видно" : "Не знаю"]].map(([k, x]) => h("button", { type: "button", "aria-pressed": String(ans[i] === k), onclick: () => { ans[i] = k; draw(); done.disabled = ans.includes(null); } }, x))); draw(); return h("div.set.ask", h("p", q), box); };
    show(2, [h("h2", url ? (video ? "Подивись на себе" : "Послухай себе") : "Дай собі відповідь"), m, m ? h("div.row", h("button.btn", { "aria-pressed": "false", onclick: (e) => { const on = m.playbackRate === 1; m.playbackRate = on ? 0.5 : 1; e.currentTarget.setAttribute("aria-pressed", String(on)); } }, "Удвічі повільніше")) : null, h("p.soft", "Відповідай про те, що на записі, а не про те, як хотілося."), h("div", t.checks.map(row))],
      t.rec ? h("button.btn", { onclick: intro }, "Ще раз спочатку") : null, done);
  };
  const result = (ans) => {
    const bad = ans.map((a, i) => (a === 0 ? i : -1)).filter((i) => i >= 0), dim = ans.map((a, i) => (a === 2 ? i : -1)).filter((i) => i >= 0), v = { at: Date.now(), bad, dim };
    S.prefs[`self.${id}`] = { v, u: Date.now() }; track({ did: `self:${id}`, blocks: 1 }); const fix = (i) => h("li", h("b", t.checks[i][0]), h("p", t.checks[i][1]));
    show(3, [h("h2", bad.length ? "Знайдено, що поправити" : dim.length ? "Треба роздивитися краще" : "Усе гаразд"), bad.length ? h("p", bad.length > 1 ? "Візьми лише перше. Кілька виправлень одразу руки не запам'ятають." : "Одна річ, зате ти знаєш яка.") : null, bad.length ? h("ol.tips.fix", bad.map(fix)) : null,
      dim.length ? h("div.stack", h("h3", "Не вдалося оцінити"), h("ul.tips.fix", dim.map(fix)), t.rec === "video" ? h("p.soft", "Перестав телефон ближче або вище й зніми ще раз.") : null) : null, h("p.soft", `Ця тема повернеться приблизно через ${again(v) === 7 ? "тиждень" : "місяць"}.`)],
      bad.length || dim.length ? h("button.btn", { onclick: intro }, "Спробувати ще") : null, h("button.btn.main", { onclick: exit }, "Готово"));
  };
  intro();
}
