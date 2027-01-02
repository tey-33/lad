// Твори курсу та імпортовані твори в одному місці.
import { PIECES, byId, scoreOf } from "../content/pieces.js";
import { fromNotes, fitKeys } from "../core/score.js";
import { credit, record, passed, GOOD } from "../core/parts.js";
import { knownSteps } from "../core/known.js";
import { review, dayNum } from "../core/srs.js";
import { S, save } from "../core/store.js";
import { SONGS } from "../core/songs.js";
const cache = new Map();
const tagOf = (p) => (p.jazz ? "jazz" : /Українськ|Леонтович|Чарнецьк/.test(p.by) ? "ua" : /народн|дитяча|Спірічуел|канон|Французька мелодія|Пірпонт|Гілл|Пултон/.test(p.by) ? "folk" : "classic");
const GENRE = { jazz: "jazz", classic: "classic", ua: "ua", film: "film", game: "film", anime: "film", pop: "pop", rock: "pop" };
export const allPieces = () => [...PIECES.filter((p) => !p.full).map((p) => ({ id: p.id, title: p.title, by: p.by, level: p.level, tag: tagOf(p) })), ...Object.entries(S.imports).filter(([, v]) => v.notes).map(([id, v]) => ({ id, title: v.title, by: v.by || "Мій твір", level: v.level || 4, mine: true, tag: "mine" })), ...Object.entries(SONGS).map(([id, v]) => ({ id, title: v.title, by: v.by || "", level: v.level, tag: GENRE[v.genre] || "pop" }))];
export const isFav = (id) => !!S.prefs[`fav.${id}`]?.v;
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
/** Гра в уроці зараховується твору так само, як у розділі «Твори»: лише зіграні такти, темп лише за чисту гру. */
export function creditLesson(id, rep, { hand, from, to, bpm }) {
  const full = fullOf(id), score = getScore(full), whole = full === id && from === 0 && to === score.bars.length - 1, end = full === id ? to : Math.min(to, byId[id].same - 1), p = { ...S.pieces[full], on: true, last: Date.now(), u: Date.now() };
  Object.assign(p, record(score, p, rep, { hand, from, to: end, bpm, today: dayNum() }));
  if (whole) { p[hand] = Math.max(p[hand] || 0, rep.score); if (rep.mode === "tempo" && hand === "both" && passed(rep)) p.tempo = Math.max(p.tempo || 0, Math.min(1, bpm / score.tempo)); }
  if (!p.card && ((whole && hand === "both" && rep.score >= GOOD) || (p.of > 1 && p.got === p.of))) p.card = review(null, 2);
  S.pieces[full] = p; save();
}
/** Кроки уроку про твір, який уже вивчено. */
export const knownIn = (L) => knownSteps(L, S.pieces, getScore, (id) => byId[id]);
/** Скільки клавіш на інструменті: від цього залежить, які ноти переносити. */
export const keysNow = () => S.prefs.keys?.v || 0;
export const fit = (s) => (s && keysNow() ? fitKeys(s, keysNow()) : s);
export function getScore(id) { return fit(rawScore(id)); }
/** Ноти без пристосування до клавіатури: одні й ті самі щоразу, тож пораховане про них можна пам'ятати. */
export function rawScore(id) {
  if (byId[id]) return scoreOf(id); const v = S.imports[id] || SONGS[id]; if (!v?.notes) return null;
  if (!cache.has(id)) cache.set(id, fromNotes({ id, title: v.title, key: v.key, time: v.time, tempo: v.tempo, pickup: v.pickup }, v.notes.map(([t, d, midi, hand, finger]) => ({ t, d, midi, hand: hand ? "L" : "R", finger })))); return cache.get(id);
}
