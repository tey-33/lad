// Приватні пісні користувача: файл songs.json у його приватному репозиторії. На відкритому сайті їх немає.
// Формат: {v:1, songs:{id:{title, by, genre, level, key, time, tempo, pickup, notes}}}. На пристрої лежить копія, тож без мережі пісні теж є.

export const SONGS = {}; let sha = null;
const DB = "lad-songs", ST = "file";
const open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function idb(mode, f) { const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction(ST, mode), q = f(t.objectStore(ST)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } }

/** Лише справні записи: один зіпсований твір не має ламати решту. */
export function goodSongs(j) {
  const ok = (s) => s && typeof s.title === "string" && /^\d+\/\d+$/.test(s.time || "") && s.tempo >= 20 && s.tempo <= 300 && s.level >= 1 && s.level <= 8 && Array.isArray(s.notes) && s.notes.length > 0 && s.notes.every((n) => Array.isArray(n) && n.length >= 4 && n.every(Number.isFinite) && n[0] >= 0 && n[1] > 0 && n[2] >= 21 && n[2] <= 108);
  return Object.fromEntries(Object.entries(j?.songs || {}).filter(([id, s]) => /^s-[\w-]+$/.test(id) && ok(s)));
}
const fill = (j) => { for (const k of Object.keys(SONGS)) delete SONGS[k]; Object.assign(SONGS, goodSongs(j)); };
/** З пам'яті пристрою, ще до першого малювання. */
export async function loadSongs() { try { const x = await Promise.race([idb("readonly", (s) => s.get("songs")), new Promise((r) => setTimeout(r, 1500))]); if (x) { sha = x.sha; fill(x.data); } } catch { /* приватне вікно: візьмемо з мережі */ } }
/** З репозиторію, лише якщо файл змінився. get(шлях): відповідь GitHub. Повертає true, коли перелік оновлено. */
export async function pullSongs(get) {
  const r = await get("/contents/"); if (!r.ok) return false; const f = (await r.json()).find?.((x) => x.name === "songs.json"); if (!f || f.sha === sha) return false;
  const b = await get(`/git/blobs/${f.sha}`); if (!b.ok) return false; const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob((await b.json()).content.replace(/\s/g, "")), (c) => c.charCodeAt(0))));
  fill(data); sha = f.sha; try { await idb("readwrite", (s) => s.put({ sha, data }, "songs")); } catch { /* лишиться до закриття сторінки */ } return true;
}
