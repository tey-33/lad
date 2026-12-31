// Збереження на пристрої та спільний прогрес через приватний репозиторій GitHub користувача.

import { fresh, merge, addDay } from "./state.js";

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
export function track(patch) { addDay(S, device, patch); save(true); }
export function adopt(other) { S = merge(S, other); ls.set(KEY, S); ping("merge"); }
// інша вкладка цього ж браузера
addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) { try { S = merge(S, JSON.parse(e.newValue)); ping("merge"); } catch {} } });

export function reset() { const n = fresh(); n.epoch = Date.now(); S = n; ls.set(KEY, S); ping("merge"); if (sync.on) return push(); }

/* ---------- копія у файл ---------- */
export const exportText = () => JSON.stringify({ app: "lad", at: new Date().toISOString(), state: S });
export function importText(t) { const j = JSON.parse(t); if (j.app !== "lad" || !j.state?.v) throw new Error("Це не копія прогресу з «Ладу»."); adopt(j.state); save(true); }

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
  try { return { sha: j.sha, state: JSON.parse(unb64(text)) }; } catch { throw new SyncError("Файл progress.json пошкоджено. Прогрес на пристрої цілий."); }
}
let running = null, again = false;
export function push() {
  if (!sync.on) return Promise.resolve();
  if (running) { again = true; return running; }
  sync.state = "busy"; ping("sync");
  running = (async () => {
    try {
      for (let i = 0; i < 4; i++) {
        const { sha, state } = await pull();
        if (state) adopt(state);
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
export const sortKeys = (o) => (Array.isArray(o) ? o.map(sortKeys) : o && typeof o === "object" ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sortKeys(o[k])])) : o);

export async function connect(token, repo) {
  token = token.trim(); repo = (repo || sync.repo).trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new SyncError("Репозиторій пишеться як власник/назва.");
  const r = await gh("", {}, token, repo);
  if (r.status === 404) throw new SyncError(`Ключ не бачить репозиторію ${repo}. Перевір, що під час створення ключа вибрано саме його.`);
  if (!r.ok) throw new SyncError(`GitHub відповів помилкою ${r.status}.`);
  if ((await r.json()).private === false) throw new SyncError("Цей репозиторій публічний. Для прогресу потрібен приватний.");
  cfg.token = token; cfg.repo = sync.repo = repo; keep(); await push();
  if (sync.state === "error") { const m = sync.error; disconnect(); throw new SyncError(m); }
}
export function disconnect() { delete cfg.token; keep(); sync.state = "idle"; sync.error = ""; ping("sync"); }
export function autoSync() {
  if (sync.on) push();
  addEventListener("online", () => push());
  document.addEventListener("visibilitychange", () => { if (sync.on && (document.visibilityState === "hidden" || Date.now() - sync.last > 60000)) push(); });
}
