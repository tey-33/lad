// Створено tools/build.mjs. Не редагувати вручну.
const V = "lad-aef98be3d2eb", SND = "lad-piano-1";
const SHELL = ["./","assets/fonts/OFL.txt","assets/fonts/geologica-cyrillic-ext-wght-normal.woff2","assets/fonts/geologica-cyrillic-wght-normal.woff2","assets/fonts/geologica-latin-wght-normal.woff2","assets/fonts/ladnoty.woff2","assets/icons/icon-180.png","assets/icons/icon-192.png","assets/icons/icon-512.png","assets/icons/icon.svg","css/app.css","index.html","js/audio/band.js","js/audio/detector.js","js/audio/input.js","js/audio/sound.js","js/audio/worklet.js","js/content/classics.js","js/content/course-jazz.js","js/content/course.js","js/content/pieces.js","js/content/songs.js","js/core/assess.js","js/core/engrave.js","js/core/evaluate.js","js/core/generator.js","js/core/importers.js","js/core/jam.js","js/core/jazz.js","js/core/plan.js","js/core/score.js","js/core/srs.js","js/core/state.js","js/core/store.js","js/core/theory.js","js/main.js","js/theme.js","js/ui/assessment.js","js/ui/dom.js","js/ui/drills.js","js/ui/jazz.js","js/ui/keyboard.js","js/ui/lesson.js","js/ui/practice.js","js/ui/repo.js","js/ui/run.js","js/ui/session.js","js/ui/stage.js","js/ui/views.js","js/vendor/qrcode.mjs","manifest.webmanifest"];
const SOUNDS = ["assets/piano/A1.mp3","assets/piano/A2.mp3","assets/piano/A3.mp3","assets/piano/A4.mp3","assets/piano/A5.mp3","assets/piano/A6.mp3","assets/piano/A7.mp3","assets/piano/C1.mp3","assets/piano/C2.mp3","assets/piano/C3.mp3","assets/piano/C4.mp3","assets/piano/C5.mp3","assets/piano/C6.mp3","assets/piano/C7.mp3","assets/piano/Ds1.mp3","assets/piano/Ds2.mp3","assets/piano/Ds3.mp3","assets/piano/Ds4.mp3","assets/piano/Ds5.mp3","assets/piano/Ds6.mp3","assets/piano/Ds7.mp3","assets/piano/Fs1.mp3","assets/piano/Fs2.mp3","assets/piano/Fs3.mp3","assets/piano/Fs4.mp3","assets/piano/Fs5.mp3","assets/piano/Fs6.mp3","assets/piano/Fs7.mp3"];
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
