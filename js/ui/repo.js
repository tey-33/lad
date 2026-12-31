// Твори курсу та імпортовані твори в одному місці.
import { PIECES, byId, scoreOf } from "../content/pieces.js";
import { fromNotes } from "../core/score.js";
import { S } from "../core/store.js";
const cache = new Map();
const tagOf = (p) => (p.jazz ? "jazz" : /Українськ|Леонтович|Чарнецьк/.test(p.by) ? "ua" : /народн|дитяча|Спірічуел|канон|Французька мелодія|Пірпонт|Гілл|Пултон/.test(p.by) ? "folk" : "classic");
export const allPieces = () => [...PIECES.map((p) => ({ id: p.id, title: p.title, by: p.by, level: p.level, tag: tagOf(p) })), ...Object.entries(S.imports).filter(([, v]) => v.notes).map(([id, v]) => ({ id, title: v.title, by: v.by || "Мій твір", level: v.level || 4, mine: true, tag: "mine" }))];
export const pieceMap = () => Object.fromEntries(allPieces().map((p) => [p.id, p]));
export const metaOf = (id) => pieceMap()[id];
export function getScore(id) {
  if (byId[id]) return scoreOf(id); const v = S.imports[id]; if (!v?.notes) return null;
  if (!cache.has(id)) cache.set(id, fromNotes({ id, title: v.title, key: v.key, time: v.time, tempo: v.tempo, pickup: v.pickup }, v.notes.map(([t, d, midi, hand, finger]) => ({ t, d, midi, hand: hand ? "L" : "R", finger })))); return cache.get(id);
}
