// Твори курсу та імпортовані твори в одному місці.
import { PIECES, byId, scoreOf } from "../content/pieces.js";
import { fromNotes, fitKeys } from "../core/score.js";
import { credit } from "../core/parts.js";
import { S, save } from "../core/store.js";
const cache = new Map();
const tagOf = (p) => (p.jazz ? "jazz" : /Українськ|Леонтович|Чарнецьк/.test(p.by) ? "ua" : /народн|дитяча|Спірічуел|канон|Французька мелодія|Пірпонт|Гілл|Пултон/.test(p.by) ? "folk" : "classic");
export const allPieces = () => [...PIECES.filter((p) => !p.full).map((p) => ({ id: p.id, title: p.title, by: p.by, level: p.level, tag: tagOf(p) })), ...Object.entries(S.imports).filter(([, v]) => v.notes).map(([id, v]) => ({ id, title: v.title, by: v.by || "Мій твір", level: v.level || 4, mine: true, tag: "mine" }))];
export const pieceMap = () => Object.fromEntries(allPieces().map((p) => [p.id, p]));
export const metaOf = (id) => pieceMap()[id] || byId[id];
/** Повна версія твору, з якого урок бере уривок. */
export const fullOf = (id) => byId[id]?.full || id;
/** Уривок, який вчився раніше або щойно зіграний в уроці, стає повним твором; зроблене зараховується. */
export function adopt(id) {
  const { full, same } = byId[id] || {}; if (!full) return; const now = Date.now(), ex = S.pieces[id] || {}, f = S.pieces[full] || {};
  S.pieces[full] = { ...f, on: true, last: Math.max(f.last || 0, ex.last || 0), ...credit(scoreOf(full), f, ex, same), u: now }; S.pieces[id] = { ...ex, on: false, u: now };
}
export function adoptAll() { const l = PIECES.filter((p) => p.full && S.pieces[p.id]?.on); for (const p of l) adopt(p.id); if (l.length) save(); }
/** Скільки клавіш на інструменті: від цього залежить, які ноти переносити. */
export const keysNow = () => S.prefs.keys?.v || 0;
export const fit = (s) => (s && keysNow() ? fitKeys(s, keysNow()) : s);
export function getScore(id) { return fit(rawScore(id)); }
function rawScore(id) {
  if (byId[id]) return scoreOf(id); const v = S.imports[id]; if (!v?.notes) return null;
  if (!cache.has(id)) cache.set(id, fromNotes({ id, title: v.title, key: v.key, time: v.time, tempo: v.tempo, pickup: v.pickup }, v.notes.map(([t, d, midi, hand, finger]) => ({ t, d, midi, hand: hand ? "L" : "R", finger })))); return cache.get(id);
}
