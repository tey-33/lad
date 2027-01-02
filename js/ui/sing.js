// «Спів на слух»: застосунок грає фразу, людина співає, мікрофон показує, чи влучає голос. Звук нікуди не надсилається й не зберігається.
import { h, put, icon } from "./dom.js";
import { reveal } from "./stage.js";
import { timer, nm, low } from "./drills.js";
import { S, save } from "../core/store.js";
import { nudge } from "../core/state.js";
import { rng } from "../core/theory.js";
import { pitchOf, midiOf, judgeSong, songItem, SING } from "../core/voice.js";
import { input } from "../audio/input.js";
import { audio, hush, load, sequence } from "../audio/sound.js";

/** Голос: той самий мікрофон, що слухає піаніно, або окремий на час вправи. */
async function openVoice() {
  const ctx = audio(); let stream = null, src = input.mic?.src; try { if (navigator.audioSession) navigator.audioSession.type = "play-and-record"; } catch {}
  if (!src) { if (!navigator.mediaDevices?.getUserMedia) throw new Error("none"); stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }); await ctx.resume(); src = ctx.createMediaStreamSource(stream); }
  const an = ctx.createAnalyser(); an.fftSize = 2048; src.connect(an); const buf = new Float32Array(2048);
  return { read: () => { an.getFloatTimeDomainData(buf); const f = pitchOf(buf, ctx.sampleRate); return f ? midiOf(f) : null; }, close: () => { try { src.disconnect(an); } catch {} if (!stream) return; stream.getTracks().forEach((t) => t.stop()); try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {} } };
}
const NS = "http://www.w3.org/2000/svg", el = (t, a) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
/** Доріжка голосу: час зліва направо, висота знизу вгору. Октаву вирівнюємо до завдання. */
function graph(want) {
  const W = 600, H = 190, mid = (Math.max(...want) + Math.min(...want)) / 2, half = Math.max(5, (Math.max(...want) - Math.min(...want)) / 2 + 3), y = (m) => H / 2 - ((m - mid) / half) * (H / 2 - 8), svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "voice", role: "img", "aria-label": "Висота голосу" }), g = el("g", {}), path = el("path", { class: "v-line" }); svg.append(g, path); let len = 6, oct = null;
  const fold = (m, o) => m - 12 * o;
  const draw = (track) => { const v = track.filter((x) => x.m !== null); if (!v.length) return; if (v.length < 12 || oct === null) { const s = v.map((x) => x.m).sort((a, b) => a - b); oct = Math.round((s[s.length >> 1] - mid) / 12); } len = Math.max(len, track.at(-1).t); let d = "", on = false; for (const x of track) { if (x.m === null) { on = false; continue; } d += `${on ? "L" : "M"}${((x.t / len) * W).toFixed(1)} ${Math.max(3, Math.min(H - 3, y(fold(x.m, oct)))).toFixed(1)}`; on = true; } path.setAttribute("d", d); };
  return { svg, draw, marks: (notes, track) => { const v = track.filter((x) => x.m !== null), a = v[0].t - 0.1; len = v.at(-1).t - a + 0.1; draw(track.filter((x) => x.t >= a && x.t <= a + len).map((x) => ({ ...x, t: x.t - a }))); notes = notes.map((n) => ({ ...n, from: n.from - a, to: n.to - a })); g.replaceChildren(...notes.map((n) => el("rect", { class: n.ok ? "v-ok" : "v-no", x: (n.from / len) * W, width: Math.max(8, ((n.to - n.from) / len) * W), y: y(n.want) - 5, height: 10, rx: 5 }))); } };
}
export function singDrill(s, { n = 5, level, part } = {}, done) {
  let i = part?.i || 0, sum = part?.sum || 0, mic = null, dead = false; const have = S.prefs["sing.lv"]?.v || 0; let lv = level || Math.min(6, have + 1); const close = () => { dead = true; mic?.close(); mic = null; }; s.cleanup.push(close);
  const skip = () => { close(); done({ skip: true, need: "mic" }); };
  const intro = (err) => { s.clear(); s.help("sing"); s.kb.hidden = true;
    put(s.body, h("div.mid.stack.lg", { style: { "max-width": "600px" } }, h("h2", "Повтори голосом"), h("p", "Застосунок грає кілька нот, а ти їх співаєш на «ля» або «на». Гарний голос не потрібен: перевіряється лише, чи влучаєш у висоту. Співай у зручній для себе октаві."), h("p.soft", "Навіщо це: мелодію, яку можеш заспівати, значно легше підібрати на клавішах, а в джазі з цього починається імпровізація."),
      have ? h("label.row", h("span", "Складність"), h("select.sel", { onchange: (e) => { lv = +e.target.value; i = 0; sum = 0; } }, SING.slice(0, Math.min(6, have + 1)).map(([t], k) => h("option", { value: k + 1, selected: k + 1 === lv }, t)))) : null, err ? h("p.msg.bad", err) : null, h("p.soft.small", "Голос обробляється на цьому пристрої, не записується й нікуди не надсилається.")));
    put(s.tools, h("button.btn.quiet", { onclick: skip }, "Пропустити"), h("button.btn.main", { onclick: async (e) => { e.target.disabled = true; audio(); load(); try { mic = await openVoice(); if (dead) return mic.close(); step(); } catch (x) { intro(x?.name === "NotAllowedError" ? "Браузер не дав доступу до мікрофона. Дозволь його для цього сайту й спробуй знову." : "Мікрофон не вмикається. Можливо, його зайняв інший застосунок."); } } }, icon("mic"), "Увімкнути мікрофон"));
  };
  const step = () => {
    if (i >= n) { const acc = sum / n, up = acc >= 0.8 && lv > have; if (up) S.prefs["sing.lv"] = { v: lv, u: Date.now() }; save(); close(); return done({ acc, text: up ? lv < 6 ? `Рівень «${SING[lv - 1][0]}» пройдено. Далі ${SING[lv][0]}.` : "Найскладніший рівень пройдено." : `Влучність ${Math.round(acc * 100)} %. Щоб перейти далі, потрібно 80 %.` }); }
    s.clear(); s.help("sing"); s.kb.hidden = true; s.setDots(n, i); const want = songItem(lv, rng(Date.now())), go = timer(s), msg = h("p.msg", ""), box = h("div"), out = h("div"); let id = 0, best = 0, tries = 0;
    s.once.push(() => clearInterval(id)); s.sing = { want, feed: null }; put(s.body, h("div.mid.stack.lg", { style: { "max-width": "640px" } }, h("p.big-q", want.length > 1 ? `Послухай ${want.length} ${want.length < 5 ? "ноти" : "нот"} й заспівай` : "Послухай ноту й заспівай"), box, msg, out));
    const play = () => { clearInterval(id); put(out); put(box); hush(); msg.className = "msg"; msg.textContent = "Слухай."; put(s.tools, h("button.btn.quiet", { onclick: skip }, "Пропустити решту")); const gap = want.length > 4 ? 0.6 : 0.75; sequence(want.map((m) => [m]), { gap }); go(sing, (want.length * gap + 0.55) * 1000); };
    const sing = () => {
      hush(); const G = graph(want), track = [], t0 = performance.now(); let lastV = 0, voiced = 0; put(box, G.svg); msg.textContent = "Тепер ти."; s.beat();
      const end = () => { clearInterval(id); s.sing.feed = null; result(G, track, voiced); };
      put(s.tools, h("button.btn", { onclick: play }, icon("ear"), "Послухати знову"), h("button.btn.main", { onclick: end }, "Готово"));
      const tick = (m, t = (performance.now() - t0) / 1000) => { track.push({ t, m }); if (m !== null) { voiced++; lastV = t; } G.draw(track); if ((voiced >= want.length * 5 && t - lastV > 1.1) || t > 6 + want.length * 3 || (!voiced && t > 7)) end(); };
      s.sing.feed = tick; id = setInterval(() => mic && tick(mic.read()), 28);
    };
    const result = (G, track, voiced) => {
      const r = voiced ? judgeSong(track, want) : null; if (!r) { msg.textContent = voiced ? "Голос ледь чути. Співай ближче до мікрофона й тягни кожну ноту." : "Не чую голосу. Підійди ближче до мікрофона."; return put(s.tools, h("button.btn.quiet", { onclick: skip }, "Пропустити решту"), h("button.btn.main", { onclick: play }, "Спробувати знову")); }
      tries++; best = Math.max(best, tries > 1 ? Math.min(0.9, r.acc) : r.acc); s.beat(); G.marks(r.notes, track); msg.className = `msg ${r.acc >= 0.8 ? "ok" : "bad"}`; msg.textContent = r.text;
      put(out, h("p.soft", `${want.length > 1 ? "Ноти" : "Нота"}: ${want.map((m) => low(nm(m))).join(", ")}. Смужки показують, де мав бути голос, лінія показує, де він був.`)); reveal(out);
      const next = () => { sum += best; i++; part?.keep(i, sum); nudge(S, "ear", lv + 1, best, Date.now(), { quiz: true }); step(); };
      put(s.tools, h("button.btn", { class: r.acc < 0.8 && tries < 3 ? "main" : "", onclick: play }, "Ще раз"), h("button.btn", { class: r.acc < 0.8 && tries < 3 ? "" : "main", onclick: next }, "Далі"));
    };
    go(play, 250);
  };
  intro();
}
