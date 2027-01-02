// «Кабель у комп'ютері, екран на телефоні». Комп'ютер (host) бачить MIDI й надсилає натискання телефонові (guest) напряму, WebRTC.
// Знайомить їх приватний репозиторій із прогресом: телефон кладе туди запрошення, комп'ютер відповідь. Далі GitHub не потрібен.
// Час натискання ставить комп'ютер, а годинники звірено, тож дорога по Wi-Fi не псує оцінки ритму.

import { Pipe, Sync } from "../core/pipe.js";
import { sync, local, saveLocal, readNote, writeNote } from "../core/store.js";
import { input, feed, sound, silence, inputChanged } from "./input.js";
import { audio, awake, snd, skew, note, click, hush, load } from "./sound.js";
import { bassNote, hitDrum } from "./band.js";

export const link = { role: null, state: "off", error: "", /** Шлях натискання, мс. */ get way() { return link.role === "host" ? far1 : sy?.way ?? null; } };
export const linkSupported = () => typeof RTCPeerConnection !== "undefined";
const now = () => performance.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
let pc = null, ch = null, pipe = null, sy = null, seen = 0, run = 0, beat = 0, far1 = null;
const set = (state, error = "") => { awake("link", state === "on"); if (link.state === state && link.error === error) return; link.state = state; link.error = error; inputChanged(); };
const ICE = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

function drop() { if (ch) ch.onmessage = ch.onopen = null; pc?.close(); pc = ch = pipe = null; }
const gathered = (p) => new Promise((ok) => { if (p.iceGatheringState === "complete") return ok(); const t = setTimeout(ok, 2500); p.onicegatheringstatechange = () => { if (p.iceGatheringState === "complete") { clearTimeout(t); ok(); } }; });
function wire(c, onData, apply) {
  ch = c; pipe = new Pipe((p) => { if (c.readyState === "open" && c.bufferedAmount < 65536) c.send(JSON.stringify(p)); }, apply); const mine = pipe;
  c.onmessage = ({ data }) => { if (pipe !== mine) return; let p; try { p = JSON.parse(data); } catch { return; } seen = now(); onData(p); };
}

/* ---------- комп'ютер із кабелем ---------- */
let mode = "", voices = new Map(), bus = null;
/** Момент звучання за годинником комп'ютера в момент, коли звук треба запустити. */
const atCtx = (host) => { const c = audio(); return Math.max(c.currentTime, (host - skew()) / 1000 - (c.outputLatency || c.baseLatency || 0)); };
function play(op) {
  if (op.o === "mode") { mode = op.v; if (mode !== "pc") { hush(); silence(); } return; }
  if (op.o === "h") { hush(); voices.clear(); return; } if (op.o === "s") { snd.band?.(); snd.band = null; return; } if (op.o === "x") { voices.get(op.g)?.stop(); voices.delete(op.g); return; }
  const at = atCtx(op.t);
  if (op.o === "n") { voices.set(op.g, note(op.m, { at, dur: op.d, vel: op.v })); if (voices.size > 300) voices.delete(voices.keys().next().value); }
  else if (op.o === "c") click(at, op.s, op.q);
  else { const ctx = audio(); if (!snd.band) { bus = ctx.createGain(); bus.gain.value = 0.85; bus.connect(snd.master); const b = bus; snd.band = () => { b.gain.setTargetAtTime(0, ctx.currentTime, 0.02); setTimeout(() => b.disconnect(), 200); }; } if (op.o === "b") bassNote(ctx, bus, op.m, at, op.d, op.v); else hitDrum(ctx, bus, op.k, at, op.v); }
}
export async function startHost() {
  unlink(); const me = ++run; link.role = "host"; mode = ""; set("wait"); audio(); load(); let last = null, t0 = now();
  input.bridge = (d, t) => { const c = d[0] & 0xf0; if (c !== 0x90 && c !== 0x80 && !(c === 0xb0 && d[1] === 64)) return; if (mode === "pc") sound(c, d[1], d[2]); pipe?.push([d[0], d[1], d[2], t]); };
  beat = setInterval(() => { if (link.role === "host" && link.state === "on" && now() - seen > 3000) { silence(); set("wait"); t0 = now(); } }, 500);
  while (me === run) {
    if (link.state !== "on") {
      try {
        const o = await readNote("link/offer.json"); if (me !== run) return; if (link.error) set("wait");
        if (o && o.id !== last && Math.abs(Date.now() - o.at) < 6e5) { last = o.id; await answer(o, me); await wait(1500); }
      } catch (e) { if (me !== run) return; set("wait", e.message); }
    }
    await wait(now() - t0 > 6e5 ? 6000 : 2000);
  }
}
async function answer(o, me) {
  drop(); const p = (pc = new RTCPeerConnection(ICE));
  p.ondatachannel = ({ channel }) => { if (p !== pc) return; wire(channel, (m) => { set("on"); pipe.take(m); if (m.c) { far1 = m.w ?? far1; pipe.flush({ c: m.c, h: now() }); if (snd.ctx) skew(); } }, play); };
  await p.setRemoteDescription({ type: "offer", sdp: o.sdp }); await p.setLocalDescription(await p.createAnswer()); await gathered(p); if (me !== run || p !== pc) return;
  await writeNote("link/answer.json", { id: o.id, sdp: p.localDescription.sdp });
}

/* ---------- телефон ---------- */
/** Час нашого аудіогодинника в час комп'ютера: коли людина мала б почути цей звук. */
const toHost = (t) => { const c = snd.ctx; return t * 1000 + skew() + (c.outputLatency || c.baseLatency || 0) * 1000 + (sy.off || 0); };
const far = (op) => { if (!pipe) return; pipe.push(op.t === undefined ? op : { ...op, t: toHost(op.t) }); };
/** Хто озвучує гру: інструмент, телефон чи комп'ютер. У комп'ютер тоді йде і метроном, і приклади. */
export function routeSound() { const on = link.role === "guest" && link.state === "on", pcs = on && local.ownSound === "pc"; if (snd.far && !pcs) hush(); snd.far = pcs ? far : null; if (on) pipe?.push({ o: "mode", v: pcs ? "pc" : "" }); }
export async function startGuest({ quiet = false, tries = 1 } = {}) {
  if (!linkSupported() || !sync.on) { if (!quiet) { link.role = null; set("off", sync.on ? "Цей браузер не вміє з'єднуватися напряму." : "Спершу під'єднай спільний прогрес у налаштуваннях: через нього пристрої знаходять один одного."); } return false; }
  if (link.role === "host") unlink(); const me = ++run; clearInterval(beat); off(); link.role = "guest"; set("wait");
  for (let k = 0; k < tries && me === run; k++) {
    try { if (await dial(me, quiet ? 25000 : 90000)) return true; } catch (e) { if (me !== run) return false; drop(); if (!quiet) { link.role = null; set("off", e.message); return false; } await wait(3000); }
  }
  if (me === run) { drop(); link.role = null; set("off", quiet ? "" : "Комп'ютер не відповів. Перевір, що там відкрито «Показувати на телефоні» і що обидва пристрої в одній мережі Wi-Fi."); }
  return false;
}
async function dial(me, limit) {
  drop(); const p = (pc = new RTCPeerConnection(ICE)), id = Math.random().toString(36).slice(2, 10), c = p.createDataChannel("keys", { ordered: false, maxRetransmits: 0 }); sy = new Sync();
  const opened = new Promise((ok) => { c.onopen = ok; });
  wire(c, (m) => { if (m.c) { sy.add(m.c, m.h, now()); if (link.state !== "on") live(me); } if (sy.off !== null) pipe.take(m); }, (e) => { if (e.length === 4) feed(e, e[3] - sy.off); });
  await p.setLocalDescription(await p.createOffer()); await gathered(p); if (me !== run) return false;
  await writeNote("link/offer.json", { id, at: Date.now(), sdp: p.localDescription.sdp });
  for (const end = now() + limit; now() < end; ) {
    await wait(1200); if (me !== run) return false; const a = await readNote("link/answer.json"); if (me !== run) return false; if (a?.id !== id) continue;
    await p.setRemoteDescription({ type: "answer", sdp: a.sdp }); if ((await Promise.race([opened.then(() => 1), wait(15000)])) !== 1) throw new Error("Пристрої знайшли одне одного, але не з'єдналися напряму. Найчастіше це різні мережі або гостьовий Wi-Fi."); if (me !== run) return false;
    seen = now(); let n = 0; clearInterval(beat);
    // Часті маленькі пакети не дають радіо телефона заснути: інакше натискання приходили б пачками із запізненням до 0,1 с
    beat = setInterval(() => {
      if (me !== run) return; if (snd.ctx) skew();
      if (n++ % (document.body.classList.contains("stage") || link.state !== "on" ? 1 : 6) === 0) pipe?.flush({ c: now(), w: n % 40 === 1 ? sy.way : undefined });
      if (document.hidden) seen = now(); else if (now() - seen > 2500) { clearInterval(beat); off(); set("wait"); startGuest({ quiet: true, tries: 8 }); }
    }, 25);
    pipe.flush({ c: now() }); return true;
  }
  return false;
}
function live(me) { if (me !== run) return; input.remote = true; input.source = "midi"; local.link = Date.now(); saveLocal(); set("on"); routeSound(); }
/** Забрати в зв'язку роль джерела: відпустити клавіші й повернути звук цьому пристрою. */
function off() { if (snd.far) { snd.far = null; } silence(true); input.remote = false; if (input.source === "midi" && input.midiState !== "on") input.source = "touch"; }
export function unlink(forget) { run++; clearInterval(beat); if (link.role === "guest") { if (snd.far) hush(); off(); } if (link.role === "host") { silence(); hush(); } input.bridge = null; drop(); sy = null; link.role = null; if (forget) { delete local.link; saveLocal(); } set("off"); inputChanged(); }
/** Після перезавантаження телефон сам шукає комп'ютер, якщо сьогодні вони вже були разом. */
export const relink = () => { if (local.link && Date.now() - local.link < 432e5 && linkSupported() && sync.on) startGuest({ quiet: true, tries: 2 }); };
