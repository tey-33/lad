// Ручна перевірка оцінок: node tools/review.mjs <тека з клоном lad-progress> [дата]
// Читає записи спроб (plays/), перераховує кожну теперішнім кодом і показує поруч з тим, що бачила людина.
import fs from "node:fs"; import path from "node:path"; import { openPlay } from "../js/core/tape.js"; import { judge, advice, steadyLag, lagSample } from "../js/core/evaluate.js"; import { noteName, spell } from "../js/core/theory.js";
const [dir = ".", only = ""] = process.argv.slice(2), root = path.join(dir, "plays"), pc = (x) => (x === null ? "  –" : String(Math.round(x * 100)).padStart(3)); if (!fs.existsSync(root)) { console.log("Записів спроб ще немає."); process.exit(0); }
const lags = {}; for (const day of fs.readdirSync(root).sort().filter((d) => d.startsWith(only))) for (const f of fs.readdirSync(path.join(root, day)).sort()) for (const t of JSON.parse(fs.readFileSync(path.join(root, day, f), "utf8"))) {
  const head = `${new Date(t.u).toLocaleString("uk")} ${t.title}, такти ${t.bars[0] + 1}–${t.bars[1] + 1}, ${t.hand}, ${t.source}${t.way === undefined ? "" : ` через ПК ${t.way} мс`}`;
  if (t.mode === "wait") { console.log(`${head}\n  чекає: чисто ${pc(t.r.score)} %, зайвих ${t.r.wrong}, природний темп ${t.r.pace ?? "–"}`); continue; }
  const o = openPlay(t), r = judge(o.sel, o.played, { bpm: t.bpm, offs: o.offs.length ? o.offs : null, strict: t.mode === "tap", debias: t.source === "mic" }), v = lagSample(r); if (v !== null) (lags[t.source] ??= []).push(v + (t.lag || 0) / 1000);
  console.log(`${head}, темп ${t.bpm}\n  бачила людина: ноти ${pc(t.r.pitch)} ритм ${pc(t.r.rhythm)} разом ${pc(t.r.score)} | зараз: ноти ${pc(r.pitch)} ритм ${pc(r.rhythm)} разом ${pc(r.score)}, зупинок ${r.stops.length}, справжній темп ${r.pace}, зсув ${r.biasMs} мс, розкид ${r.spreadMs} мс`);
  for (const a of advice(r, { name: (m) => noteName(spell(m, 0), "ua") })) console.log(`  порада: ${a}`);
}
for (const [k, v] of Object.entries(lags)) console.log(`Сталий зсув, ${k}: ${Math.round(steadyLag(v) * 1000)} мс із ${v.length} спроб`);
