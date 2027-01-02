// Збереження на пристрої та спільний прогрес через приватний репозиторій GitHub користувача.

import { fresh, merge, addDay, sane } from "./state.js";
import { settle } from "./owe.js";
import { dayKey } from "./srs.js";
import { copy, isEmpty, shrinks } from "./backup.js";
import { pullSongs } from "./songs.js";

const KEY = "lad.state", CFG = "lad.sync", DEV = "lad.device", LOCAL = "lad.local";
const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };

export const device = (() => { let d = ls.get(DEV); if (!d) { d = (/iPhone|iPad|Android/i.test(navigator.userAgent) ? "phone" : "pc") + "-" + Math.random().toString(36).slice(2, 8); ls.set(DEV, d); } return d; })();
export let S = Object.assign(fresh(), ls.get(KEY) || {});
export const local = Object.assign({ theme: "auto", names: "ua", click: true, sens: 1, micLag: 0, band: true, phones: false }, ls.get(LOCAL) || {}); // лише цей пристрій
export const saveLocal = () => ls.set(LOCAL, local);

const subs = new Set(); export const onStore = (f) => { subs.add(f); return () => subs.delete(f); };
const ping = (why) => { for (const f of [...subs]) f(why); };
let timer;
export function save(quiet) { ls.set(KEY, S); if (!quiet) ping("save"); if (sync.on) { clearTimeout(timer); timer = setTimeout(() => push(), 4000); } }
export function track(patch) { if (patch.did) settle(S, patch.did); addDay(S, device, patch); save(true); }
export function adopt(other) { S = merge(S, other); ls.set(KEY, S); ping("merge"); }
/** Копія раз на день, ще до першої синхронізації: у ній те, чим закінчився попередній день. */
export async function copyToday() { const k = dayKey(); if (local.copied === k || isEmpty(S)) return; if (await copy(S, "day")) { local.copied = k; saveLocal(); } }
/** Повернути копію. Стан стає новішим за все, що є в спільному файлі, тож переможе на всіх пристроях. */
export async function restore(rec) {
  const old = JSON.parse(rec.text); if (!sane(old)) throw new Error("Ця копія пошкоджена."); if (!(await copy(S, "restore"))) throw new Error("Не вдалося зберегти теперішній прогрес, тому нічого не змінено.");
  S = { ...fresh(), ...old, epoch: Math.max(Date.now(), (S.epoch || 0) + 1, (old.epoch || 0) + 1) }; delete local.wiped; saveLocal(); ls.set(KEY, S); ping("merge"); if (sync.on) return push();
}
// інша вкладка цього ж браузера
addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) { try { S = merge(S, JSON.parse(e.newValue)); ping("merge"); } catch {} } });

export async function reset() { await copy(S, "reset"); const n = fresh(); n.epoch = Date.now(); S = n; delete local.wiped; saveLocal(); ls.set(KEY, S); ping("merge"); if (sync.on) return push(); }

/* ---------- копія у файл ---------- */
export const exportText = () => JSON.stringify({ app: "lad", at: new Date().toISOString(), state: S });
export function importText(t) { const j = JSON.parse(t); if (j.app !== "lad" || !sane(j.state)) throw new Error("Це не копія прогресу з «Ладу»."); copy(S, "import"); adopt({ ...j.state, epoch: S.epoch || 0 }); save(true); } // той самий epoch: копія додається, навіть якщо прогрес потім стирали

/* ---------- GitHub ---------- */
const owner = location.hostname.endsWith(".github.io") ? location.hostname.split(".")[0] : "tey-33";
const cfg = ls.get(CFG) || {};
export const sync = { get on() { return !!cfg.token; }, repo: cfg.repo || `${owner}/lad-progress`, state: "idle", error: "", last: cfg.last || 0, get token() { return cfg.token || ""; } };
const keep = () => ls.set(CFG, cfg);
export class SyncError extends Error {}

const b64 = (s) => { const u = new TextEncoder().encode(s); let o = ""; for (let i = 0; i < u.length; i += 8192) o += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(o); };
const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

async function gh(path, opt = {}, token = cfg.token, repo = sync.repo) {
  let r;
  try { r = await fetch(`https://api.github.com/repos/${repo}${path}`, { ...opt, cache: "no-store", signal: AbortSignal.timeout?.(20000), headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } }); }
  catch { throw new SyncError("Немає зв'язку. Прогрес збережено тут і надішлеться пізніше."); }
  if (r.status === 401) throw new SyncError("Ключ не підходить або його термін закінчився.");
  if (r.status === 403) throw new SyncError("Ключу бракує дозволу Contents: Read and write.");
  return r;
}
async function pull() {
  const r = await gh("/contents/progress.json"); if (r.status === 404) return { sha: null, state: null };
  if (!r.ok) throw new SyncError(`GitHub відповів помилкою ${r.status}.`);
  const j = await r.json(); let text = j.content;
  if (!text && j.sha) text = (await (await gh(`/git/blobs/${j.sha}`)).json()).content;
  let state = null; try { state = JSON.parse(unb64(text)); } catch { /* нижче */ } return sane(state) ? { sha: j.sha, state } : { sha: j.sha, state: null, bad: true };
}
/** Записки для зв'язку двох пристроїв (link.js): лежать у тому ж приватному репозиторії, окремо від прогресу. */
export async function readNote(path) { const r = await gh(`/contents/${path}`); if (r.status === 404) return null; if (!r.ok) throw new SyncError(`GitHub відповів помилкою ${r.status}.`); const j = await r.json(); try { return { ...JSON.parse(unb64(j.content)), sha: j.sha }; } catch { return { sha: j.sha }; } }
export async function writeNote(path, data, why = "link") {
  for (let i = 0; i < 5; i++) {
    const old = await readNote(path), r = await gh(`/contents/${path}`, { method: "PUT", body: JSON.stringify({ message: `${why} ${device}`, content: b64(JSON.stringify(data)), ...(old?.sha ? { sha: old.sha } : {}) }) });
    if (r.ok) return; if (r.status !== 409 && r.status !== 422) throw new SyncError(`GitHub відповів помилкою ${r.status}.`); await new Promise((ok) => setTimeout(ok, 300 + Math.random() * 500));
  }
  throw new SyncError("Не вдалося передати запрошення через GitHub. Спробуй ще раз.");
}
/** Прийняти спільний стан. Якщо він замінює прогрес або забирає пройдене (стерли, повернули копію, зіпсували), спершу зберігаємо своє. */
async function take(state) {
  const swap = (state.epoch || 0) > (S.epoch || 0), lost = swap ? shrinks(S, state) : shrinks(S, merge(S, state), ["lessons", "days"]);
  if ((swap || lost) && !isEmpty(S)) {
    if (!(await copy(S, "swap"))) throw new SyncError("Спільний прогрес замінено, а зберегти тут копію не вдалося. Звільни місце на пристрої.");
    if (lost) { local.wiped = Date.now(); saveLocal(); }
  }
  adopt(state);
}
/* Записи спроб: копимо тут і час від часу кладемо пачкою в приватний репозиторій, по файлу на пачку. З них можна перевірити оцінки вручну. */
const PLAYS = "lad.plays"; let playTimer, sending = null;
export function keepPlay(t) { ls.set(PLAYS, [...(ls.get(PLAYS) || []), t].slice(-120)); clearTimeout(playTimer); if (sync.on) playTimer = setTimeout(sendPlays, 90000); }
export function sendPlays() {
  clearTimeout(playTimer); const list = ls.get(PLAYS) || []; if (!sync.on || !list.length || sending) return sending;
  return (sending = writeNote(`plays/${dayKey()}/${Date.now()}-${device}.json`, list, "plays").then(() => { const sent = new Set(list.map((t) => t.u)); ls.set(PLAYS, (ls.get(PLAYS) || []).filter((t) => !sent.has(t.u))); }, () => {}).finally(() => { sending = null; }));
}
let running = null, again = false;
export function push() {
  if (!sync.on) return Promise.resolve();
  if (running) { again = true; return running; }
  sync.state = "busy"; ping("sync");
  running = (async () => {
    try {
      for (let i = 0; i < 4; i++) {
        const { sha, state, bad } = await pull();
        // Зіпсований файл перезаписуємо своїм прогресом. Порожній пристрій цього не робить: йому нема чим.
        if (bad && isEmpty(S)) throw new SyncError("Файл progress.json пошкоджено. Синхронізуй спершу пристрій, на якому прогрес є.");
        if (state) await take(state);
        if (state && JSON.stringify(sortKeys(state)) === JSON.stringify(sortKeys(S))) break;
        const r = await gh("/contents/progress.json", { method: "PUT", body: JSON.stringify({ message: `progress ${device}`, content: b64(JSON.stringify(S)), ...(sha ? { sha } : {}) }) });
        if (r.ok) break;
        if (r.status !== 409 && r.status !== 422) throw new SyncError(r.status === 404 ? `Ключ не бачить репозиторію ${sync.repo}.` : `GitHub відповів помилкою ${r.status}.`);
        if (i === 3) throw new SyncError("Інший пристрій саме зберігає. Спробую ще раз згодом.");
      }
      sync.state = "ok"; sync.error = ""; sync.last = cfg.last = Date.now(); keep();
    } catch (e) { sync.state = "error"; sync.error = e instanceof SyncError ? e.message : "Не вдалося синхронізувати."; }
    finally { running = null; ping("sync"); if (again) { again = false; setTimeout(push, 500); } }
  })();
  return running;
}
/** Приватні пісні лежать поруч із прогресом. Помилка тут прогресу не стосується, тож мовчимо й пробуємо наступного разу. */
let songsAt = 0;
export async function syncSongs() { if (!sync.on || Date.now() - songsAt < 6e4) return; songsAt = Date.now(); try { if (await pullSongs(gh)) ping("merge"); } catch { songsAt = 0; } }
export const sortKeys = (o) => (Array.isArray(o) ? o.map(sortKeys) : o && typeof o === "object" ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sortKeys(o[k])])) : o);

export async function connect(token, repo) {
  token = token.trim(); repo = (repo || sync.repo).trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new SyncError("Репозиторій пишеться як власник/назва.");
  const r = await gh("", {}, token, repo);
  if (r.status === 404) throw new SyncError(`Ключ не бачить репозиторію ${repo}. Перевір, що під час створення ключа вибрано саме його.`);
  if (!r.ok) throw new SyncError(`GitHub відповів помилкою ${r.status}.`);
  if ((await r.json()).private === false) throw new SyncError("Цей репозиторій публічний. Для прогресу потрібен приватний.");
  cfg.token = token; cfg.repo = sync.repo = repo; keep(); await push(); songsAt = 0; syncSongs();
  if (sync.state === "error") { const m = sync.error; disconnect(); throw new SyncError(m); }
}
export function disconnect() { delete cfg.token; keep(); sync.state = "idle"; sync.error = ""; ping("sync"); }
export function autoSync() {
  copyToday().finally(async () => { if (sync.on) { await push(); sendPlays(); syncSongs(); } });
  addEventListener("online", () => push());
  document.addEventListener("visibilitychange", () => { copyToday(); if (document.visibilityState === "hidden") sendPlays(); if (sync.on && (document.visibilityState === "hidden" || Date.now() - sync.last > 60000)) push(); });
}
