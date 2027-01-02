// Стан користувача та злиття двох пристроїв. Кожен запис має час зміни u: виграє новіший.
// Щоденні підсумки кожен пристрій пише у власну комірку, тому вони додаються, а не затирають одне одного.

import { dayKey, dayNum } from "./srs.js";

export const VERSION = 1;
export const SKILLS = ["reading", "rhythm", "ear", "harmony", "play", "memory"];
export const SKILL_UA = { reading: "Читання нот", rhythm: "Ритм", ear: "Слух", harmony: "Акорди й тональності", play: "Гра в темпі", memory: "Музична пам'ять", jazz: "Джаз" }; // джаз додатковий: на загальний рівень не впливає

export const fresh = () => ({ v: VERSION, epoch: 0, prefs: {}, skills: {}, cards: {}, lessons: {}, pieces: {}, tests: {}, days: {}, imports: {} });

/** Чи схоже це на стан «Ладу»: спільний файл міг зіпсувати хтось чужий. */
export function sane(s, now = Date.now()) {
  const map = (x) => x === undefined || (x !== null && typeof x === "object" && !Array.isArray(x) && Object.values(x).every((v) => v !== null && typeof v === "object" && !Array.isArray(v)));
  if (!s || typeof s !== "object" || !(s.v >= 1) || !(s.epoch === undefined || (s.epoch >= 0 && s.epoch < now + 2 * 864e5))) return false;
  return ["prefs", "skills", "cards", "lessons", "pieces", "tests", "days", "imports"].every((k) => map(s[k])) && Object.values(s.days || {}).every(map);
}
const newer = (a, b) => (!a ? b : !b ? a : (b.u || 0) > (a.u || 0) ? b : (b.u || 0) < (a.u || 0) ? a : JSON.stringify(a) >= JSON.stringify(b) ? a : b);
const mergeMap = (a = {}, b = {}) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = newer(a[k], b[k]); return o; };

export function merge(a, b) {
  if (!b || !b.v) return a; if (!a || !a.v) return b;
  if ((a.epoch || 0) !== (b.epoch || 0)) return (a.epoch || 0) > (b.epoch || 0) ? a : b; // повне скидання на одному пристрої
  const out = { v: Math.max(a.v, b.v), epoch: a.epoch || 0 };
  for (const k of ["prefs", "skills", "cards", "lessons", "pieces", "tests", "imports"]) out[k] = mergeMap(a[k], b[k]);
  out.days = {};
  for (const d of new Set([...Object.keys(a.days || {}), ...Object.keys(b.days || {})])) out.days[d] = mergeMap(a.days?.[d], b.days?.[d]);
  return out;
}

export function addDay(state, device, patch, now = Date.now()) {
  const k = dayKey(now), day = (state.days[k] ??= {}), c = { sec: 0, notes: 0, ok: 0, blocks: 0, ...day[device] };
  for (const f of ["sec", "notes", "ok", "blocks"]) if (patch[f]) c[f] += patch[f];
  if (patch.did) c.did = [...new Set([...(c.did || []), patch.did])];
  c.u = Math.max(now, (c.u || 0) + 1); day[device] = c;
}
export function daySum(state, key) {
  const o = { sec: 0, notes: 0, ok: 0, blocks: 0, did: [] };
  for (const c of Object.values(state.days[key] || {})) { o.sec += c.sec || 0; o.notes += c.notes || 0; o.ok += c.ok || 0; o.blocks += c.blocks || 0; o.did.push(...(c.did || [])); }
  return o;
}
/** День зараховано: зроблено хоч одне завдання або п'ять хвилин будь-чого. */
export const dayCounts = (d) => d.did.length > 0 || d.sec >= 300;
const MARKS = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365, 500, 730, 1000];
export const nextMark = (n) => MARKS.find((m) => m > n) ?? n + 100;
/** Стрік. Один пропущений день на сім днів його не ламає. {n, best, today, rest: чи лишився запасний день, mark: кругла дата} */
export function streakInfo(state, now = Date.now()) {
  const d0 = new Date(now), key = (i) => dayKey(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - i, 12).getTime()), ok = (k) => dayCounts(daySum(state, k));
  const first = Object.keys(state.days).sort().find(ok); let n = 0, best = 0, gap = Infinity; if (!first) return { n, best, today: false, rest: true, mark: false };
  const span = dayNum(now) - dayNum(new Date(`${first}T12:00:00`).getTime());
  for (let i = Math.max(0, span); i >= 0; i--) { if (ok(key(i))) best = Math.max(best, ++n); else if (i === 0) break; else if (n && gap - i >= 7) gap = i; else { n = 0; gap = Infinity; } }
  const today = ok(key(0)); return { n, best, today, rest: gap >= 7, mark: today && MARKS.includes(n) };
}
export const streak = (state, now) => streakInfo(state, now).n;

/** Скільки уроків курсу пройдено: теми теорії рахуємо окремо. */
export const doneCount = (state) => Object.entries(state.lessons).filter(([id, l]) => l.done && !id.startsWith("t.")).length;
export const skill = (state, k) => state.skills[k]?.v ?? null;
export function setSkill(state, k, v, now = Date.now(), extra = {}) { state.skills[k] = { ...state.skills[k], v: Math.max(0, Math.min(8, Math.round(v * 100) / 100)), ...extra, u: now }; }
/**
 * Після вправи рівень рухається потроху. lvl: складність вправи, acc: точність 0…1.
 * Порівнюємо з очікуваним: на своєму рівні це приблизно 80 %. Вийшло краще, рівень росте, гірше, спадає.
 * Тому чисте виконання легкого завдання ніколи не опускає рівень, а провал надто важкого майже нічого не міняє.
 * quiz: одне запитання, а не ціла вправа; важить менше. guess: шанс угадати, тож відповідь навмання рівня не підіймає.
 */
export function nudge(state, k, lvl, acc, now = Date.now(), { quiz = false, guess = 0 } = {}) {
  const cur = skill(state, k) ?? lvl, d = 1.7 * (cur - lvl); let step;
  if (quiz) step = 0.35 * (acc - guess - (1 - guess) / (1 + Math.exp(-d - 1.386)));
  else step = 0.5 * ((acc >= 0.8 ? 0.5 + Math.min(0.5, (acc - 0.8) / 0.3) : Math.max(0, (acc - 0.5) / 0.6)) - 1 / (1 + Math.exp(-d)));
  if (step > 0) step = acc >= 0.75 ? Math.min(step, Math.max(0, lvl + 1 - cur)) : 0; else if (acc >= 0.9) step = 0;
  if (step) setSkill(state, k, cur + Math.max(-0.25, Math.min(0.25, step)), now);
  return skill(state, k);
}
export { dayNum };
