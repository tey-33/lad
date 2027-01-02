// Дотик: гучність і зв'язність за даними MIDI. Мікрофон сили й відпускання клавіші надійно не дає, тому тут лише кабель.
// Пороги підібрано на розсуд, у шкалі сили MIDI 1–127; інструменти передають силу по-різному.
import { parseScore } from "./score.js";

const med = (a) => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length ? (b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2) : 0; };
const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1), clamp = (x) => Math.max(0, Math.min(1, x));

const UP = "C4q D E F | G4q F E D | C4w", LONG = "C4e D E F G A B C5 | C5e B4 A G F E D C | C4w";
export const TOUCH = {
  even: { t: "Рівно", h: "Усі ноти однаково гучні", p: "Слухай великий і четвертий палець: вони найчастіше випадають із ряду.", def: { R: UP }, bpm: 80 },
  legato: { t: "Зв'язно", h: "Кожна нота переходить у наступну", p: "Відпусти клавішу саме тоді, коли натискаєш наступну. Не раніше й не пізніше.", def: { R: UP }, bpm: 72 },
  stacc: { t: "Уривчасто", h: "Ноти короткі, а темп той самий", p: "Торкнись і відпусти, ніби клавіша гаряча. Зап'ястя вільне.", def: { R: UP }, bpm: 80 },
  echo: { t: "Луна", h: "Перший такт голосно, другий тихо", p: "Тихо не означає повільно: пальці так само певні, просто клавіша йде вниз повільніше.", def: { R: "C4q E G E | C4q E G E | C4w" }, bpm: 84 },
  cresc: { t: "Хвиля", h: "Угору голоснішай, униз стихай", p: "Розподіли силу: найгучніша нота лише вгорі.", def: { R: LONG }, bpm: 66 },
  balance: { t: "Дві руки", h: "Мелодія справа, тихий супровід зліва", p: "Уяви, що права співає, а ліва підказує пошепки.", def: { R: UP, L: "C3h G | C3h G | C3w" }, bpm: 72 },
};
export const touchScore = (k) => { const s = parseScore({ id: `touch-${k}`, title: TOUCH[k].t, tempo: TOUCH[k].bpm, ...TOUCH[k].def }); if (k === "stacc") s.art = "sta"; return s; };
/** Дотик у гамі. art: sta уривчаста, інакше зв'язна. {ok, text} або null, якщо даних мало. */
export function touchOfScale(ns, art) {
  const l = links(ns.filter((n) => n.state !== "missed")); if (l.length < 6) return null; const bad = l.filter((x) => (art === "sta" ? x.r > 0.62 : x.gap > 0.045)).length, ok = bad / l.length <= (art === "sta" ? 0.2 : 0.35);
  return { ok, text: ok ? "" : art === "sta" ? `Задовгі ноти: ${bad} з ${l.length}. Торкнись і одразу відпусти, темп не міняй.` : `Між нотами дірки: ${bad} з ${l.length}. Гама має литися, тримай клавішу до наступної.` };
}

/** Пари сусідніх нот однієї руки: яку частину відстані до наступної ноти клавішу тримали. */
export function links(ns) {
  const o = []; for (const h of ["R", "L"]) { const x = ns.filter((n) => n.hand === h).sort((a, b) => a.pt - b.pt); x.forEach((n, i) => { const m = x[i + 1]; if (m && m.pt - n.pt > 0.05 && n.off !== undefined) o.push({ r: (n.off - n.pt) / (m.pt - n.pt), gap: m.pt - n.off }); }); }
  return o;
}
/** Розбір вправи. ns: зіграні ноти [{hand, at, pt, vel 1–127, off}]. Повертає {ok, score, text, flat} */
export function judgeTouch(kind, ns) {
  const v = ns.map((n) => n.vel), R = ns.filter((n) => n.hand === "R").sort((a, b) => a.at - b.at), L = ns.filter((n) => n.hand === "L"), out = (score, good, bad) => ({ score: clamp(score), ok: score >= 0.8, text: score >= 0.8 ? good : bad });
  if (["even", "echo", "cresc", "balance"].includes(kind) && ns.length >= 6 && Math.max(...v) === Math.min(...v)) return { flat: true, score: 0, ok: false, text: "Інструмент передає однакову силу для всіх нот. Перевір, чи ввімкнено чутливість до натиску (Touch). Якщо її немає, зв'язність усе одно можна тренувати." };
  if (kind === "even") { const m = avg(v), sd = Math.sqrt(avg(v.map((x) => (x - m) ** 2))), far = [...R].sort((a, b) => Math.abs(b.vel - m) - Math.abs(a.vel - m))[0]; return out(1 - Math.max(0, sd - 5) / 15, "Рівний ряд.", `Найбільше випадає нота ${R.indexOf(far) + 1}: вона ${far.vel > m ? "гучніша" : "тихіша"} за інші.`); }
  if (kind === "legato") { const l = links(ns), short = l.filter((x) => x.gap > 0.045).length, long = l.filter((x) => x.gap < -0.12).length; return out(1 - (short + long) / (l.length || 1), "Ноти з'єднані.", short >= long ? `Між нотами є дірки: ${short} з ${l.length}. Тримай клавішу довше.` : `Ноти налазять одна на одну: ${long} з ${l.length}. Відпускай попередню одразу.`); }
  if (kind === "stacc") { const l = links(ns), bad = l.filter((x) => x.r > 0.55).length; return out(1 - bad / (l.length || 1), "Коротко й чітко.", `Задовгі ноти: ${bad} з ${l.length}. Відпускай клавішу вдвічі раніше.`); }
  if (kind === "echo") { const beat = 60 / TOUCH.echo.bpm, a = R.filter((n) => n.at < beat * 3.9).map((n) => n.vel), b = R.filter((n) => n.at > beat * 3.9 && n.at < beat * 7.9).map((n) => n.vel), d = med(a) - med(b); return out(d / 22, "Луну чути.", d < 4 ? "Обидва такти майже однакові. Перебільш різницю." : "Різниця є, але мала. Другий такт ще тихіше."); }
  if (kind === "cresc") { const half = 60 / TOUCH.cresc.bpm * 3.9, x = R.slice(0, 16), up = x.filter((n) => n.at < half).map((n) => n.vel), dn = x.filter((n) => n.at > half).map((n) => n.vel), rise = (a) => med(a.slice(-3)) - med(a.slice(0, 3)), u = rise(up), d = -rise(dn); return out(Math.min(u, d) / 18, "Хвиля росте й спадає.", u < 15 && u <= d ? "Угору сила майже не росте. Почни тихіше." : "Униз стихаєш замало. Не поспішай відпускати силу одразу, але дійди до тихого."); }
  const d = med(R.map((n) => n.vel)) - med(L.map((n) => n.vel)); return out(d / 15, "Мелодію чути понад супроводом.", d <= 0 ? "Ліва не тихіша за праву. Зіграй ліву майже беззвучно й додай праву." : "Права трохи попереду. Ліву ще тихіше.");
}
/** Одна порада після звичайної п'єси двома руками, якщо гра йшла через кабель. */
export function balanceTip(ns) {
  const g = (h) => ns.filter((n) => n.hand === h && n.vel).map((n) => n.vel), r = g("R"), l = g("L"); if (r.length < 6 || l.length < 6) return null;
  return med(l) - med(r) > 6 ? "Ліва рука гучніша за праву. Якщо мелодія справа, зіграй ліву вдвічі тихіше." : null;
}
