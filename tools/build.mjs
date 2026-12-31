// Оновлює sw.js: список файлів для офлайну й версію за вмістом. Запускати після будь-якої зміни.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), files = []; const walk = (d) => { for (const f of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const p = path.posix.join(d, f.name); f.isDirectory() ? walk(p) : files.push(p); } };
["js", "css", "assets"].forEach(walk); files.push("index.html", "manifest.webmanifest"); files.sort();
const hash = crypto.createHash("sha256"); for (const f of files) { const b = fs.readFileSync(path.join(root, f)); hash.update(f); hash.update(/\.(js|mjs|css|html|svg|webmanifest)$/.test(f) ? b.toString("utf8").replace(/\r\n/g, "\n") : b); }
const v = hash.digest("hex").slice(0, 12), sounds = files.filter((f) => f.startsWith("assets/piano/")), shell = files.filter((f) => !sounds.includes(f));
fs.writeFileSync(path.join(root, "sw.js"), `// Створено tools/build.mjs. Не редагувати вручну.
const V = "lad-${v}", SND = "lad-piano-1";
const SHELL = ${JSON.stringify(["./", ...shell])};
const SOUNDS = ${JSON.stringify(sounds)};
self.addEventListener("install", (e) => e.waitUntil((async () => {
  await (await caches.open(V)).addAll(SHELL.map((u) => new Request(u, { cache: "reload" })));
  const s = await caches.open(SND); await Promise.all(SOUNDS.map(async (u) => { if (!(await s.match(u))) await s.add(u); }));
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith("lad-") && k !== V && k !== SND) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === "navigate" && (await caches.match("./"))) || fetch(e.request))());
});
`); console.log("sw", v, files.length, "файлів");
