// Стан користувача та злиття двох пристроїв. Кожен запис має час зміни u: виграє новіший.
// Щоденні підсумки кожен пристрій пише у власну комірку, тому вони додаються, а не затирають одне одного.

import { dayKey, dayNum, DAY } from "./srs.js";

export const VERSION = 1;
export const SKILLS = ["reading", "rhythm", "ear", "harmony", "play", "memory"];
export const SKILL_UA = { reading: "Читання нот", rhythm: "Ритм", ear: "Слух", harmony: "Акорди й тональності", play: "Гра в темпі", memory: "Музична пам'ять", jazz: "Джаз" }; // джаз додатковий: на загальний рівень не впливає

export const fresh = () => ({ v: VERSION, epoch: 0, prefs: {}, skills: {}, cards: {}, lessons: {}, pieces: {}, tests: {}, days: {}, imports: {} });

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
/** Днів поспіль; один пропущений день на тиждень серію не ламає. */
export function streak(state, now = Date.now()) {
  let n = 0, gap = -9;
  for (let i = 0; i < 1000; i++) {
    const s = daySum(state, dayKey(now - i * DAY));
    if (s.sec >= 60) n++;
    else if (i === 0) continue;
    else if (i - gap >= 7 && n > 0) gap = i;
    else break;
  }
  return n;
}

export const skill = (state, k) => state.skills[k]?.v ?? null;
export function setSkill(state, k, v, now = Date.now(), extra = {}) { state.skills[k] = { ...state.skills[k], v: Math.max(0, Math.min(8, Math.round(v * 100) / 100)), ...extra, u: now }; }
/** Тренажер рухає рівень потроху: вправа рівня lvl з точністю acc. */
export function nudge(state, k, lvl, acc, now = Date.now()) {
  const cur = skill(state, k) ?? lvl, aim = acc >= 0.9 ? lvl + 0.6 : acc >= 0.75 ? lvl + 0.1 : acc >= 0.55 ? lvl - 0.4 : lvl - 1;
  const step = Math.max(-0.25, Math.min(0.25, (aim - cur) * 0.35));
  if ((step > 0 && aim > cur) || (step < 0 && aim < cur)) setSkill(state, k, cur + step, now);
  return skill(state, k);
}
export { dayNum };
