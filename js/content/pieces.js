// Твори. Усі мелодії в суспільному надбанні; спрощені обробки зроблено для «Ладу».
// level: 1…8 у тій самій шкалі, що й діагностика.

import { parseScore } from "../core/score.js";
import { SONGS } from "./songs.js";
import { CLASSICS } from "./classics.js";
import { FULL } from "./full.js";

const D = [];
const P = (id, title, by, level, o) => D.push({ id, title, by, level, ...o });

P("mary", "У Мері було ягнятко", "Американська дитяча", 1, { tempo: 88, R: "E4q:3 D:2 C:1 D | E E Eh | Dq D Dh | Eq G:5 Gh | Eq D C D | E E E E | D D E D | C4w" });
P("ode1", "Ода до радості, мелодія", "Людвіг ван Бетховен", 1, { tempo: 88, R: "E4q:3 E F:4 G:5 | G F E D | C:1 C D E | Eq. De Dh | Eq E F G | G F E D | C C D E | Dq. Ce Ch" });
P("clair", "При світлі місяця", "Французька народна", 1, { tempo: 84, R: "C4q:1 C C D:2 | Eh:3 D | Cq E D D | Cw | Cq C C D | Eh D | Cq E D D | C4w" });
P("jacques", "Братик Жак", "Французька народна", 2, { tempo: 88, R: "C4q:1 D E C | C D E C | E:3 F Gh:5 | Eq F Gh | G4e:4 A:5 G F Eq C | G4e A G F Eq C | C4q:2 G3:1 C4h:2 | Cq G3 C4h", L: "C3w:1 | w | w | w | w | w | Cq G2:5 C3h | Cq G2 C3h".replace(/\| w(?= )/g, "| C3w") });
P("jingle", "Дзвоники, приспів", "Джеймс Пірпонт", 2, { tempo: 100, R: "E4q:3 E Eh | Eq E Eh | Eq G:5 Cq.:1 De:2 | E4w | Fq:4 F Fq. Fe | Fq E Eq Ee E | Eq D D E | Dh G | Eq E Eh | Eq E Eh | Eq G Cq. De | E4w | Fq F Fq. Fe | Fq E Eq Ee E | Gq G F D | C4w", L: "C3w:5 | C3w | C3w | C3w | F3w:2 | C3w | D3w:4 | G3w:1 | C3w | C3w | C3w | C3w | F3w | C3w | G3w | C3w" });
P("twinkle", "Гори, гори, зіронько", "Французька мелодія, XVIII ст.", 2, { tempo: 84, R: "C4q:1 C G:4 G | A:5 A Gh | Fq:4 F E:3 E | D:2 D Ch | Gq:5 G F E | E D:2 Dh | Gq:5 G F E | E D Dh | C4q:1 C G G | A A Gh | Fq F E E | D D Ch", L: "C3h:5 E3:3 | F3:2 E3 | D3:4 C3 | G3:1 C3 | E3:3 D3 | C3 G3 | E3 D3 | C3 G3 | C3 E3 | F3 E3 | D3 C3 | G3 C3" });
P("newworld", "Largo з симфонії «З Нового Світу»", "Антонін Дворжак", 2, { tempo: 60, R: "E4q.:3 Ge:5 Gh | Eq. De Ch | Dq:2 E G:5 E | D4w | Eq. Ge Gh | Eq. De Ch | Dq E Dq. Ce | C4w", L: "[C3:5 G3:1]w | [C3 G3]w | [G2:5 D3:2]w | [G2 D3]w | [C3 G3]w | [C3 G3]w | [G2 D3]w | [C3 G3]w" });
P("saints", "Коли святі марширують", "Спірічуел", 3, { tempo: 112, R: "rq C4q:1 E:3 F:4 | G4w:5 | rq C E F | G4w | rq C E F | Gh E | C E | D4w:2 | Eq:3 E Dh | Ch. Cq | Eh G | Gq Fh.:4 | Fh Eq F | Gh E | C D | C4w", L: "C3w:5 | [C3:5 E3:3 G3:1]w | C3w | [C3 E3 G3]w | C3w | [C3 E3 G3]w | [C3 E3 G3]w | [B2:5 F3:2 G3:1]w | [B2 F3 G3]w | [C3 E3 G3]w | [C3 E3 G3]w | [C3:5 F3:2 A3:1]w | [C3 F3 A3]w | [C3 E3 G3]w | [B2 F3 G3]w | [C3 E3 G3]w" });
P("birthday", "З днем народження", "Мілдред і Петті Гілл", 3, { tempo: 92, time: "3/4", pickup: 1, R: "G4e:1 G | A4q:2 G C5:4 | B4h:3 Ge G | A4q G D5:5 | C5h:4 G4e:1 G | G5q:5 E5:3 C5:1 | B4:2 A4:1 F5e:5 F | E5q:4 C5:2 D5:3 | C5h", L: "rq | [C3:5 G3:1]h. | [G2:5 F3:1]h. | [G2 F3]h. | [C3 G3]h. | [C3 E3]h. | [F2:5 C3:1]h. | [C3 G3]q [C3 G3] [G2 F3] | [C3 E3]h" });
P("amazing", "О благодать", "Джон Ньютон, народна мелодія", 3, { tempo: 76, time: "3/4", pickup: 1, R: "G4q:1 | C5h:3 E5e:5 C | E5h:5 D5q:4 | C5h:3 A4q:2 | G4h:1 Gq | C5h E5e C | E5h D5q | G5h.:5 | G5h E5q:3 | G5h:5 E5e:3 C:1 | E5h D5q | C5h A4q | G4h Gq | C5h:3 E5e C | E5h D5q | C5h", L: "rq | [C3:5 G3:1]h. | [C3 G3]h. | [F2:5 C3:1]h. | [C3 G3]h. | [C3 G3]h. | [C3 G3]h. | [G2 D3]h. | [G2 D3]h. | [C3 G3]h. | [C3 G3]h. | [F2 C3]h. | [C3 G3]h. | [C3 G3]h. | [G2 D3]h. | [C3 G3]h" });
P("ode2", "Ода до радості, обидві руки", "Людвіг ван Бетховен", 3, { tempo: 96, R: "E4q:3 E F G | G F E D | C C D E | Eq. De Dh | Eq E F G | G F E D | C C D E | Dq. Ce Ch | D4q:2 D E C | D Ee F Eq C | D4q Ee F Eq D | C D G3h:1 | E4q:3 E F G | G F E D | C C D E | Dq. Ce Ch", L: "[C3:5 G3:1]w | [B2:5 G3:1]w | [C3 G3]w | [G2 G3]w | [C3 G3]w | [B2 G3]w | [C3 G3]w | [G2 G3]h [C3 G3] | G3w:1 | G3w | G3w | G3h G2 | [C3 G3]w | [B2 G3]w | [C3 G3]w | [G2 G3]h [C3 G3]" });
P("silent", "Тиха ніч", "Франц Грубер", 3, { tempo: 88, time: "3/4", R: "G4q.:2 Ae Gq | E4h.:1 | Gq. Ae Gq | E4h. | D5h:5 Dq | B4h.:3 | C5h:4 Cq | G4h.:1 | A4h:2 Aq | C5q.:4 B4e Aq | Gq. Ae Gq | Eh. | A4h Aq | C5q. B4e Aq | G4q. Ae Gq | E4h. | D5h:3 Dq | F5q.:5 De B4q:1 | C5h.:2 | E5h.:4 | C5q:4 G4:2 E4:1 | Gq.:4 Fe:3 D4q:1 | C4h. | C4h.", L: "C3q:5 G3:1 E3:3 | C3 G3 E3 | C3 G3 E3 | C3 G3 E3 | G2:5 F3:1 D3:2 | G2 F3 D3 | C3 G3 E3 | C3 G3 E3 | F2:5 C3:2 A2:3 | F2 C3 A2 | C3 G3 E3 | C3 G3 E3 | F2 C3 A2 | F2 C3 A2 | C3 G3 E3 | C3 G3 E3 | G2 F3 D3 | G2 F3 D3 | C3 G3 E3 | C3 G3 E3 | C3 G3 E3 | G2 F3 D3 | C3 G3 E3 | C3h." });
P("shchedryk", "Щедрик, початок", "Микола Леонтович", 4, { tempo: 132, time: "3/4", key: "Gm", R: "Bb4q:4 Ae:3 Bb Gq:1 | Bb4q Ae Bb Gq | Bb4q Ae Bb Gq | Bb4q Ae Bb Gq | Bb4q Ae Bb Gq | Bb4q Ae Bb Gq | Bb4q Ae Bb Gq | Bb4q Ae Bb Gq | Bb4q Ae Bb Gq | Bb4q Ae Bb Gq | Bb4q Ae Bb Gq | Bb4q Ae Bb Gq", L: "rh. | rh. | rh. | rh. | G3h.:1 | F3h.:2 | Eb3h.:3 | D3h.:4 | G3h.:1 | F3h. | Eb3h. | D3h." });
P("lullaby", "Колискова", "Йоганнес Брамс", 4, { tempo: 76, time: "3/4", pickup: 1, R: "E4e:1 E | Gq.:3 Ee Eq | Gh E4e:1 G:2 | C5q:5 B4q.:4 Ae:3 | Aq G:2 D4e:1 E:2 | Fq:3 D D4e E | Fh D4e:1 F:2 | B4e:5 A:4 G4q:3 B4:5 | C5h:4 C4e:1 C | C5h:5 A4e:3 F:1 | G4h:2 E4e:1 C | F4q:2 G A:4 | G4h:5 C4e:1 C | C5h A4e F | G4h E4e C | F4q E D | C4h", L: "rq | C3q:5 E3:3 G3:1 | C3 E3 G3 | C3 E3 G3 | C3 E3 G3 | G2:5 D3:2 F3:1 | G2 D3 F3 | G2 D3 F3 | C3 E3 G3 | F2:5 C3:2 F3:1 | C3 E3 G3 | G2 D3 F3 | C3 E3 G3 | F2 C3 F3 | C3 E3 G3 | G2 D3 F3 | [C3 E3 G3]h" });
P("canon", "Канон, спрощено", "Йоганн Пахельбель", 4, { tempo: 72, R: "E5h:5 D5:4 | C5:3 B4:2 | A4:1 G4 | A4:2 B4:3 | C5q:4 E5e:5 D C5q B4 | A4:1 C5:3 B4:2 G4:1 | F4e:1 G A B C5q:5 G4:2 | A4:3 C5:5 B4:4 D5:5 | C5w:4", L: "C3q:5 G3:1 G2:5 D3:2 | A2:5 E3:1 E2:5 B2:1 | F2:5 C3:1 C2:5 G2:1 | F2 C3 G2 D3 | C3 G3 G2 D3 | A2 E3 E2 B2 | F2 C3 C2 G2 | F2 C3 G2 D3 | [C3 E3 G3]w" });
P("greensleeves", "Зелені рукави", "Англійська народна", 5, { tempo: 96, time: "6/8", key: "Am", pickup: 0.5, R: "A4e:1 | C5q:3 De:4 E5e.:5 F5s Ee | D5q:4 B4e:2 G4e.:1 As Be | C5q:4 A4e:2 A4e. G#4s Ae | B4q:3 G#4e:2 E4q:1 A4e | C5q De E5e. F5s Ee | D5q B4e G4e. As Be | C5e.:4 B4s Ae G#4e.:2 F#4s G#4e | A4q.:3 Aq", L: "re | A2q.:5 E3:1 | G2:5 D3:1 | A2:5 E3 | E2:5 B2:1 | A2 E3 | G2 D3 | A2 E2 | A2 A2q" });
P("elise", "До Елізи, головна тема", "Людвіг ван Бетховен", 5, { tempo: 66, time: "3/8", key: "Am", pickup: 0.5, R: "E5s:5 D#5:4 | E5s:5 D# E B4:2 D5:4 C5:3 | A4e:1 rs C4:1 E4:2 A4:4 | B4e:5 rs E4:1 G#4:2 B4:4 | C5e:5 rs E4:1 E5:5 D#5:4 | E5s D# E B4 D5 C5 | A4e rs C4 E4 A4 | B4e rs E4:1 C5:4 B4:3 | A4q", L: "re | rq. | A2s:5 E3:2 A3:1 rs re | E2s:5 E3:2 G#3:1 rs re | A2s E3 A3 rs re | rq. | A2s E3 A3 rs re | E2s E3 G#3 rs re | A2s E3 A3 rs" });
P("minuet", "Менует соль мажор", "Крістіан Петцольд", 5, { tempo: 108, time: "3/4", key: "G", R: "D5q:5 G4e:1 A B C5 | D5q:5 G4:1 G | E5:3 C5e:1 D E F#5 | G5q:5 G4:1 G | C5:4 D5e:5 C B4 A | B4q:3 C5e:4 B4 A4 G4 | F#4q:2 G4e:1 A B G | A4h.:2 | D5q:5 G4e:1 A B C5 | D5q G4 G | E5 C5e D E F#5 | G5q G4 G | C5 D5e C B4 A | B4q C5e B4 A4 G4 | A4q:2 B4e:3 A G F#4 | G4h.:1", L: "[G3:5 B3:3 D4:1]h A3q:4 | B3h.:3 | C4h.:2 | B3h. | A3h.:3 | G3h.:4 | D4q:1 B3:3 G3:5 | D4q:1 D3e:5 C4:1 B3 A3 | B3h:2 A3q | G3:1 B3 G3 | C4h.:1 | B3q:2 C4e:1 B3 A3 G3 | A3h:1 F#3q:3 | G3h:2 B3q:1 | C4:1 D4 D3 | G3h:1 G2q:5" });
P("prelude", "Прелюдія до мажор, такти 1–11", "Йоганн Себастьян Бах", 6, { tempo: 66, ...bach([["C4", "E4", "G4", "C5", "E5"], ["C4", "D4", "A4", "D5", "F5"], ["B3", "D4", "G4", "D5", "F5"], ["C4", "E4", "G4", "C5", "E5"], ["C4", "E4", "A4", "E5", "A5"], ["C4", "D4", "F#4", "A4", "D5"], ["B3", "D4", "G4", "D5", "G5"], ["B3", "C4", "E4", "G4", "C5"], ["A3", "C4", "E4", "G4", "C5"], ["D3", "A3", "D4", "F#4", "C5"], ["G3", "B3", "D4", "G4", "B4"]]) });
P("gymno", "Гімнопедія № 1, початок (спрощений бас)", "Ерік Саті", 6, { tempo: 72, time: "3/4", key: "D", R: "rh. | rh. | rh. | rh. | rq F#5:4 A5:5 | G5:4 F#5:3 C#5:1 | B4:2 C#5 D5:4 | A4h.:1 | F#4h.~:1 | F#4h.~ | F#4h.~ | F#4h.".replaceAll("~:1", ":1~"), L: gymn(12) });
P("moonlight", "Місячна соната, перші такти", "Людвіг ван Бетховен", 7, { tempo: 54, key: "C#m", R: trip([["G#3 C#4 E4", 4], ["G#3 C#4 E4", 4], ["A3 C#4 E4", 2, "A3 D4 F#4", 2], ["G#3 B#3 F#4", 1, "G#3 C#4 E4", 1, "G#3 C#4 D#4", 1, "F#3 B#3 D#4", 1], ["E3 G#3 C#4", 4]]), L: "[C#2:5 C#3:1]w | [B1 B2]w | [A1 A2]h [F#1 F#2] | [G#1 G#2]h [G#1 G#2] | [C#2 C#3]w" });

function bach(ch) {
  const R = [], L = [];
  for (const [a, b, c, d, e] of ch) { R.push(`re ${c}s ${d} ${e} ${c} ${d} ${e} `.replace("re ", "re ") .trim()); L.push(`${a}s ${b} rq re`); }
  // такт = дві однакові половини; наприкінці коротке до-мажорне завершення не додаємо: далі йде оригінал
  const two = (x) => `${x} ${x}`;
  return { R: R.map(two).join(" | "), L: L.map((x) => two(x.replace("rq re", "re rq"))).join(" | ") };
}
function gymn(n) { return Array.from({ length: n }, (_, i) => (i % 2 ? "D2q:5 [A3:3 C#4:2 F#4:1]h" : "G2q:5 [B3:4 D4:2 F#4:1]h")).join(" | "); }
function trip(bars) { return bars.map((b) => { const o = []; for (let i = 0; i < b.length; i += 2) for (let k = 0; k < b[i + 1]; k++) o.push(b[i].split(" ").map((n, j) => (j ? n : n + "et")).join(" ")); return o.join(" "); }).join(" | "); }

// Джазові «Святі»: та сама мелодія, але зі свінгом і супроводом
const saints = D.find((d) => d.id === "saints");
D.push(...SONGS, ...CLASSICS, ...FULL);
// Уривок для уроків: [повна версія, скільки перших тактів у них однакові]. У бібліотеці видно лише повну.
const EXCERPT = { elise: ["elise-full", 9], minuet: ["minuet-full", 16], prelude: ["prelude-full", 11], greensleeves: ["greensleeves-full", 9], shchedryk: ["shchedryk-full", 8], canon: ["canon-full", 0], mountain: ["mountain-full", 0], moonlight: ["moonlight-full", 4], op49: ["op49-full", 20], entertainer: ["entertainer-full", 19], maple: ["maple-full", 0], gymno: ["gymnofull", 0] };
for (const [id, [full, n]] of Object.entries(EXCERPT)) Object.assign(D.find((d) => d.id === id), { full, same: n });
export const PIECES = D;
export const byId = Object.fromEntries(D.map((d) => [d.id, d]));
const cache = new Map();
export function scoreOf(id, imports = {}) {
  if (cache.has(id)) return cache.get(id);
  const def = byId[id]; if (!def) return imports[id] ? null : null;
  const s = parseScore(def); cache.set(id, s); return s;
}
