// Копії прогресу на цьому пристрої (IndexedDB). Ключ від GitHub до них не дістає:
// хто вкраде ключ, зіпсує щонайбільше спільний файл, а копії лишаться.

import { dayKey, dayNum } from "./srs.js";
import { daySum, dayCounts } from "./state.js";

const DB = "lad-backup", ST = "copies", SPARE = "lad.spare";
const size = (o) => Object.keys(o || {}).length;
/** Чи є що берегти. */
export const isEmpty = (s) => !size(s?.days) && !size(s?.tests) && !size(s?.pieces) && !size(s?.imports) && !Object.values(s?.lessons || {}).some((l) => l.done || l.at);
export const brief = (s) => ({ lessons: Object.values(s.lessons || {}).filter((l) => l.done).length, pieces: Object.values(s.pieces || {}).filter((p) => p.on).length, days: Object.keys(s.days || {}).filter((d) => dayCounts(daySum(s, d))).length });
/** Чи зникне щось після заміни стану. Твір можна прибрати й чесно, а пройдені уроки й дні звичайне злиття не зменшує. */
export const shrinks = (a, b, keys = ["lessons", "pieces", "days"]) => { const x = brief(a), y = brief(b); return keys.some((k) => y[k] < x[k]); };

/** Які копії лишити: щоденні за 7 днів, далі одна на тиждень (8 тижнів) і одна на місяць (рік); подій лише 8 останніх. */
export function keepIds(list) {
  const s = [...list].sort((a, b) => b.at - a.at), keep = new Set(s.filter((c) => c.why !== "day").slice(0, 8).map((c) => c.id));
  for (const [n, slot] of [[7, (t) => dayKey(t)], [8, (t) => Math.floor((dayNum(t) + 3) / 7)], [12, (t) => dayKey(t).slice(0, 7)]]) { const seen = new Set(); for (const c of s) { if (c.why !== "day") continue; const k = slot(c.at); if (seen.has(k)) continue; if (seen.size >= n) break; seen.add(k); keep.add(c.id); } }
  return keep;
}

const open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function run(mode, f) { const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction(ST, mode), q = f(t.objectStore(ST)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } }

const spare = () => { try { return JSON.parse(localStorage.getItem(SPARE)); } catch { return null; } };
/** Усі копії, новіші перші. */
export async function copies() { let l = []; try { l = await run("readonly", (s) => s.getAll()); } catch { /* приватне вікно */ } const x = spare(); return (x ? [...l, x] : l).sort((a, b) => b.at - a.at); }

/** why: day (щоденна), swap (перед заміною з іншого пристрою), reset, restore, import. Повертає true, коли копія на місці. */
export async function copy(state, why = "day", now = Date.now()) {
  if (isEmpty(state)) return true;
  const rec = { id: `${now}-${why}`, at: now, why, text: JSON.stringify(state), ...brief(state) };
  try {
    const all = await copies(); if (why === "day" && all.some((c) => c.why === "day" && dayKey(c.at) === dayKey(now))) return true;
    await run("readwrite", (s) => s.put(rec)); const list = [...all.filter((c) => c.id !== rec.id), rec], keep = keepIds(list), old = list.filter((c) => !keep.has(c.id));
    if (old.length) await run("readwrite", (s) => { old.forEach((c) => s.delete(c.id)); }); return true;
  } catch { try { localStorage.setItem(SPARE, JSON.stringify(rec)); return true; } catch { return false; } }
}
