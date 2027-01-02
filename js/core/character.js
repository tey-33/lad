// Характер гри за даними кабелю: сила кожної ноти, зв'язність, перевага мелодії, наростання. Тембру й краси звуку звідси не видно.
// Описи складено за авторськими позначками там, де вони відомі, і за звичаєм виконання. Пороги підібрано на розсуд.
import { barNo } from "./score.js";

const med = (a) => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length ? (b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2) : 0; };
const clamp = (x) => Math.max(0, Math.min(1, x)), cap = (t) => t[0].toUpperCase() + t.slice(1);

// w: слова; m: де мелодія (R, L, eq рівні голоси); t: дотик мелодії (leg, sta); l: p тихо, f голосно; s: фраза дихає;
// b: перша доля важча; e: рівний біг; g: [з, по, з, по] у других тактах голосніше, ніж у перших
const P = (w, o) => ({ w, ...o });
const LIST = {
  mary: P("лагідно й зв'язно", { t: "leg" }), ode1: P("спокійно й урочисто, зв'язно", { t: "leg" }), clair: P("тихо, як при свічці", { t: "leg" }), london: P("весело й упевнено", { b: 1 }), macdonald: P("жартівливо, з виразною першою долею", { b: 1 }),
  jacques: P("рівно й дзвінко", { m: "R" }), jingle: P("радісно, ноти легкі й короткі", { m: "R", t: "sta" }), twinkle: P("ніжно, мелодія над тихим супроводом", { m: "R", t: "leg" }), row: P("погойдуючись, як човен", { m: "R", b: 1 }), augustin: P("як вальс: перша доля важча", { m: "R", b: 1 }), auralee: P("співуче й тепло", { m: "R", t: "leg" }),
  newworld: P("дуже співуче, без поспіху", { m: "R", t: "leg", l: "p", s: 1 }), obruch: P("жартівливо й легко", { m: "R", t: "sta" }), doshch: P("ніжно й рівно", { m: "R", t: "leg" }), oyson: P("колискова: тихо й м'яко", { m: "R", t: "leg", l: "p" }),
  saints: P("святково, на повний голос", { m: "R", l: "f" }), birthday: P("урочисто, з вершиною ближче до кінця", { m: "R", s: 1 }), amazing: P("широко й співуче", { m: "R", t: "leg", s: 1 }), ode2: P("від спокою до урочистості", { m: "R", t: "leg", g: [1, 4, 13, 16] }), silent: P("тихо й зв'язно, як колискова", { m: "R", t: "leg", l: "p" }),
  aria: P("співуче, кожна фраза має вершину", { m: "R", t: "leg", s: 1 }), shchedryk: P("починається зовсім тихо й росте", { l: "p", s: 1 }), "shchedryk-full": P("починається зовсім тихо, далі росте й знову стихає", { s: 1 }), lullaby: P("м'яко, погойдуючись", { m: "R", t: "leg", l: "p" }), canon: P("рівно й широко", { m: "R", t: "leg", s: 1 }),
  "canon-full": P("кожне нове коло трохи повніше за попереднє", { t: "leg", g: [1, 8, 33, 48] }), "canon-big": P("кожне нове коло трохи повніше за попереднє", { g: [1, 4, 25, 36] }),
  mountain: P("крадькома, і з кожним тактом голосніше", { t: "sta", g: [1, 2, 7, 8] }), "mountain-full": P("починається крадькома, закінчується бурею", { g: [1, 8, 34, 45] }), kozak: P("жваво, з хвацькою першою долею", { m: "R", b: 1 }), kalyna: P("твердо, як марш", { m: "R", b: 1, l: "f" }),
  oldfrench: P("сумно й співуче", { m: "R", t: "leg", s: 1 }), candeur: P("м'яко й рівно, пальці ковзають", { t: "leg", e: 1, s: 1 }), greensleeves: P("співуче, з легким погойдуванням", { m: "R", t: "leg", s: 1 }), "greensleeves-full": P("співуче, з легким погойдуванням", { m: "R", t: "leg", s: 1 }),
  elise: P("тихо й зв'язно, ніби шепотом", { t: "leg", l: "p", s: 1 }), "elise-full": P("основна тема тиха, середина схвильована", { t: "leg", s: 1 }), minuet: P("граційний танець: перша доля опора, решта легкі", { m: "R", b: 1 }), "minuet-full": P("граційний танець: перша доля опора, решта легкі", { m: "R", b: 1, s: 1 }), "minuet-gm": P("танець, але задумливий", { m: "R", t: "leg", s: 1 }),
  morning: P("зосереджено, як тиха молитва", { t: "leg", l: "p", s: 1 }), marchwood: P("іграшковий марш: тихо, коротко, точно", { t: "sta", l: "p" }), arabesque: P("легко й грайливо, пальці біжать рівно", { m: "R", e: 1, s: 1 }), innocence: P("граційно й легко", { m: "R", t: "leg", e: 1, s: 1 }), pastorale: P("спокійно, як на лузі", { m: "R", t: "leg", s: 1 }),
  prelude: P("рівні хвилі, жодна нота не випирає", { e: 1, s: 1 }), "prelude-full": P("рівні хвилі, жодна нота не випирає", { e: 1, s: 1 }), gymno: P("повільно й відсторонено, мелодія ніби пливе", { m: "R", t: "leg", l: "p" }), gymnofull: P("повільно й відсторонено, мелодія ніби пливе", { m: "R", t: "leg", l: "p" }),
  k331: P("граційно й співуче", { m: "R", t: "leg", s: 1 }), op49: P("менует: легко, з опорою на першу долю", { m: "R", b: 1 }), "op49-full": P("менует: легко, з опорою на першу долю", { m: "R", b: 1, s: 1 }), ballade: P("таємничо: тихо, а тоді спалах", { s: 1 }),
  chopin7: P("ніжна мазурка з вершиною посередині", { m: "R", l: "p", g: [1, 3, 11, 13] }), chopin4: P("мелодія зітхає над тихими акордами, вершина в другій половині", { m: "R", t: "leg", g: [21, 25, 16, 18] }), chopin20: P("грізний початок, далі відлуння дедалі тихіше", { g: [9, 12, 1, 4] }),
  moonlight: P("дуже тихо й рівно, тріолі лише тло", { l: "p", e: 1 }), "moonlight-full": P("дуже тихо й рівно, тріолі лише тло", { l: "p", e: 1, s: 1 }), inv4: P("дві руки розмовляють на рівних", { m: "eq", e: 1 }), inv13: P("дві руки розмовляють на рівних", { m: "eq", e: 1 }),
  entertainer: P("бадьоро, але без поспіху, ліва як годинник", { m: "R", s: 1 }), "entertainer-full": P("бадьоро, але без поспіху, ліва як годинник", { m: "R", s: 1 }), maple: P("пружно й яскраво, ліва легка", { m: "R", s: 1 }), "maple-full": P("пружно й яскраво, ліва легка", { m: "R", s: 1 }),
  jthree: P("розслаблено, ніби розмовляєш", { s: 1 }), jcareless: P("співуче, з легким гойданням", { t: "leg" }), jswinglow: P("тепло й широко", { m: "R", t: "leg", s: 1 }), jhouse: P("похмуро, з наростанням усередині фраз", { t: "leg", s: 1 }), jriver: P("світло й рухливо", { s: 1 }), jfblues: P("твердо, як розповідь", { m: "R", s: 1 }), jminor: P("стримано й темно", { m: "R", s: 1 }), jtwofive: P("м'яко, ліва тихіша", { m: "R" }), jkozak: P("жваво й пружно", { m: "R", s: 1 }), jbossa: P("м'яко й рівно, без натиску", { m: "R", l: "p" }), jshch: P("легкий вальс, що поступово росте", { m: "R", s: 1 }), jwalk: P("бас крокує рівно, мелодія вільна", { m: "R" }), jballad: P("повільно, тихо й співуче", { m: "R", t: "leg", l: "p", s: 1 }),
};
export const characterOf = (id) => LIST[id] || null;
export const wordsOf = (id) => LIST[id]?.w || "";

/** Верхня нота руки в кожному кроці: те, що слухач чує як мелодію. */
const line = (ns, hand) => { const m = new Map(); for (const n of ns) if (n.hand === hand && (!m.has(n.step) || n.midi > m.get(n.step).midi)) m.set(n.step, n); return [...m.values()].sort((a, b) => a.at - b.at); };
/** Зв'язки сусідніх нот: [{from, gap}]. Паузи, повтори тієї самої ноти й ноти під педаллю не рахуємо дірками. */
function joins(ns, sec, pedal) {
  const o = []; for (let i = 0; i + 1 < ns.length; i++) { const a = ns[i], b = ns[i + 1]; if (b.at - a.at - a.d * sec > 0.03 || b.midi === a.midi || b.step - a.step > 1 + 1e-9 && b.at - a.at > a.d * sec + 0.03 || b.pt - a.pt < 0.05) continue; const off = a.off ?? Infinity; o.push({ bar: a.bar, gap: pedal.some(([x, y]) => off >= x && off <= y) ? 0 : b.pt - off }); } return o;
}
const ITEM = { voice: "Мелодію чути", eq: "Руки на рівних", leg: "Зв'язно", sta: "Уривчасто", p: "Тихо", f: "Голосно", s: "Фраза дихає", b: "Перша доля", e: "Рівний біг", g: "Наростання", ped: "Чиста педаль" };

/**
 * Чи не змішала педаль сусідні гармонії. Порівнюємо такти: якщо в новому є чужі для старого звуки, а педаль тримає старі
 * понад пів секунди після зміни, виходить каша. Судимо лише різкі сполучення, тож спільні акорди й довга педаль на одному басі не заважають.
 */
export function mudOf(ns, pedal) {
  if (!pedal.length) return null; const has = ns.some((n) => n.hand === "L"), by = new Map(); for (const n of ns) if (!has || n.hand === "L") { if (!by.has(n.bar)) by.set(n.bar, []); by.get(n.bar).push(n); }
  const bars = [...by.keys()].sort((a, b) => a - b), pc = (l) => new Set(l.map((n) => n.midi % 12)), mud = []; let all = 0;
  for (let i = 1; i < bars.length; i++) { const a = by.get(bars[i - 1]), b = by.get(bars[i]), A = pc(a), B = pc(b), x = [...A].filter((m) => !B.has(m)), y = [...B].filter((m) => !A.has(m)); let half = 0, whole = 0; for (const m of x) for (const n of y) { const d = Math.min((m - n + 12) % 12, (n - m + 12) % 12); if (d === 1) half++; else if (d === 2) whole++; }
    if (!half && whole < 2) continue; const t = Math.min(...b.map((n) => n.pt)), old = a.filter((n) => x.includes(n.midi % 12)), on = (n, [p, q]) => q > n.pt && p < Math.min(t, n.off ?? t); if (!old.some((n) => pedal.some((p) => on(n, p)))) continue; all++; if (old.some((n) => pedal.some((p) => on(n, p) && p[1] > t + 0.5))) mud.push(bars[i]); }
  return all >= 2 ? { all, mud } : null;
}

/**
 * Розбір характеру. rep: результат гри в темпі з кабелю (vel 1–127, off). usual: звична сила людини в інших творах або null.
 * Повертає null, коли судити зарано: мало нот або ноти ще не ті. Інакше {w, items: [{k, t, ok, score, say}], score, ok, say, flat}
 */
export function judgeCharacter(id, rep, score, { usual = null } = {}) {
  const c = LIST[id]; if (!c || !rep.cable || rep.mode !== "tempo" || rep.pitch < 0.85 || rep.stops?.length > 1) return null;
  const ns = rep.notes.filter((n) => n.state !== "missed" && n.vel); if (ns.length < 12) return null; const items = [], sec = 60 / rep.bpm / 480, pedal = rep.pedal || [], no = (b) => barNo(score, b), v = ns.map((n) => n.vel), hands = new Set(ns.map((n) => n.hand));
  if (Math.max(...v) === Math.min(...v)) return { w: c.w, items, score: 0, ok: false, flat: true, say: "Інструмент передає однакову силу для всіх нот. Перевір, чи ввімкнено чутливість до натиску (Touch)." };
  const add = (k, s, say) => items.push({ k, t: ITEM[k], score: clamp(s), ok: s >= 0.8, say }), lead = c.m === "L" || (!hands.has("R") && hands.has("L")) ? "L" : "R", mel = line(ns, lead), vm = mel.map((n) => n.vel), all = med(v);
  if (hands.size > 1 && (c.m === "R" || c.m === "L")) { const o = ns.filter((n) => n.hand !== lead).map((n) => n.vel), d = med(vm) - med(o); if (o.length > 5 && vm.length > 5) add("voice", (d + 3) / 9, d < 0 ? `${lead === "R" ? "Ліва" : "Права"} рука заглушує мелодію. Зіграй супровід майже пошепки, а мелодію вагою руки.` : "Мелодія ледь попереду. Супровід ще тихіше."); }
  if (hands.size > 1 && c.m === "eq") { const d = med(ns.filter((n) => n.hand === "R").map((n) => n.vel)) - med(ns.filter((n) => n.hand === "L").map((n) => n.vel)); add("eq", 1.6 - Math.abs(d) / 12, `${d > 0 ? "Права" : "Ліва"} рука помітно гучніша. Тут обидві ведуть одну розмову, тож жодна не має ховатися.`); }
  if (c.t === "leg") { const j = joins(mel, sec, pedal), bad = j.filter((x) => x.gap > 0.045); if (j.length >= 6) { const by = {}; for (const x of bad) by[x.bar] = (by[x.bar] || 0) + 1; const w = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; add("leg", 1.1 - bad.length / j.length, `Мелодія рветься: ${bad.length} з ${j.length} переходів із діркою${w ? `, найбільше в такті ${no(+w[0])}` : ""}. Тримай клавішу, доки не натиснеш наступну.`); } }
  if (c.t === "sta") { const x = ns.filter((n) => n.d <= 480 && n.hold !== undefined), long = x.filter((n) => n.hold > 0.62); if (x.length >= 6) add("sta", 1.1 - long.length / x.length, `Ноти задовгі: ${long.length} з ${x.length}. Торкнись і одразу відпусти, а темп хай лишається той самий.`); }
  if (c.l && usual) { const d = c.l === "p" ? usual - all : all - usual; add(c.l, 0.8 + d / 15, c.l === "p" ? "Для цього твору загучно. Тихо не означає мляво: пальці так само певні, клавіша просто йде вниз повільніше." : "Тут потрібен повніший звук. Додай ваги всієї руки, а не сили пальців."); }
  const bars = [...new Set(mel.map((n) => n.bar))].map((b) => med(mel.filter((n) => n.bar === b).map((n) => n.vel))), span = Math.max(...bars) - Math.min(...bars);
  if (c.s && bars.length >= 4) add("s", span / 10, "Усі такти майже однаково гучні. Веди фразу: трохи голосніше до вершини, тихіше до кінця.");
  if (c.b) { const ds = []; for (const h of hands) { const f = [], r = []; for (const n of ns) if (n.hand === h && !(score.pickup && n.bar === 0)) (Math.abs(n.at + rep.from * sec - score.bars[n.bar].t * sec) < 0.02 ? f : r).push(n.vel); if (f.length >= 3 && r.length >= 4) ds.push(med(f) - med(r)); } if (ds.length) add("b", (Math.max(...ds) + 1) / 5, "Перша доля такту не виділяється. Поклади на неї вагу руки, решту зіграй легше."); }
  if (c.e) { const d = []; for (const h of hands) { const l = ns.filter((n) => n.hand === h && n.d <= 240).sort((a, b) => a.at - b.at); for (let i = 1; i < l.length; i++) if (l[i].step - l[i - 1].step === 1) d.push(Math.abs(l[i].vel - l[i - 1].vel)); } if (d.length >= 10) { const m = med(d); add("e", 1.8 - m / 9, "Швидкі ноти нерівні за силою: одні випирають, інші провалюються. Зіграй повільно й слухай кожну."); } }
  if (c.g) { const [a1, a2, b1, b2] = c.g, seg = (x, y) => ns.filter((n) => no(n.bar) >= x && no(n.bar) <= y), a = seg(a1, a2), b = seg(b1, b2); if (a.length >= 4 && b.length >= 4) { const d = med(b.map((n) => n.vel)) - med(a.map((n) => n.vel)); add("g", d / 10, `Такти ${b1}–${b2} мають бути помітно голосніші за такти ${a1}–${a2}. ${d < 3 ? "Зараз різниці майже немає." : "Різниця є, перебільш її."}`); } }
  const md = mudOf(ns, pedal); if (md) add("ped", 1.1 - md.mud.length / md.all, `Педаль змішала сусідні акорди, ${md.mud.length > 1 ? "такти" : "такт"} ${md.mud.slice(0, 4).map(no).join(", ")}. Зіграй новий акорд, одразу підніми педаль і натисни знову.`);
  if (!items.length) return null; const worst = [...items].sort((a, b) => a.score - b.score)[0], sc = items.reduce((a, x) => a + Math.min(1, x.score / 0.8), 0) / items.length;
  return { w: c.w, items, score: Math.round(sc * 100) / 100, ok: items.every((x) => x.ok), say: worst.ok ? `${cap(c.w)}: саме так і прозвучало.` : worst.say, level: all };
}

/** Звична сила людини: середина за іншими творами, зіграними на цьому інструменті. Доки їх менше трьох, невідома. */
export const usualOf = (loud = {}, id = "") => { const a = Object.entries(loud).filter(([k]) => k !== id).map(([, x]) => x); return a.length >= 3 ? med(a) : null; };

/** Як зіграв би вчитель: сила 0…1 і частка тривалості для кожної ноти прикладу. */
export function shape(id, score, n, bar, t) {
  const c = LIST[id] || {}, no = barNo(score, bar), lead = c.m === "L" ? "L" : "R"; let v = c.l === "p" ? 0.5 : c.l === "f" ? 0.74 : 0.62;
  if (c.m === "R" || c.m === "L") v += n.hand === lead ? 0.06 : -0.12; else if (c.m !== "eq" && n.hand === "L") v -= 0.05;
  if (c.s) v += 0.16 * Math.sin((Math.PI * ((bar % 4) + 0.5)) / 4) - 0.1; if (c.b) v += Math.abs(t - score.bars[bar].t) < 1 ? 0.07 : -0.02;
  if (c.g) { const [a1, a2, b1, b2] = c.g, a = (a1 + a2) / 2, b = (b1 + b2) / 2; v += 0.11 * (2 * clamp((no - a) / (b - a)) - 1); }
  return { vel: Math.max(0.2, Math.min(0.95, v)), len: c.t === "sta" && n.d <= 480 ? 0.45 : c.t === "leg" ? 1.02 : 0.96 };
}
