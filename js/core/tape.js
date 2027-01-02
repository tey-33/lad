// Запис спроби: самі натискання й ноти, які треба було зіграти. З нього будь-коли можна перерахувати оцінку вручну.


const ms = (s) => Math.round(s * 1000);
/** played, offs: події з часом у секундах від першої долі. Повертає стислий запис. */
export function packPlay({ sel, played, offs = [], bpm = 0, mode, source, way = null, lag = 0, rep, id, title, now = Date.now() }) {
  const used = new Set(), n = played.map((p) => { const j = offs.findIndex((o, i) => !used.has(i) && o.midi === p.midi && o.t > p.t); if (j >= 0) used.add(j); return [ms(p.t), p.midi, Math.round((p.vel ?? 0.7) * 127), j >= 0 ? ms(offs[j].t - p.t) : 0]; });
  return { u: now, id, title, mode, bpm, source, ...(way === null ? {} : { way: Math.round(way) }), ...(lag ? { lag: ms(lag) } : {}), hand: sel.hand, bars: [sel.from, sel.to], n,
    e: sel.steps.filter((s) => !s.tail).flatMap((s) => s.notes.map((x) => [Math.round(s.t - sel.t0), x.midi, x.hand, Math.round(x.d), s.bar])),
    r: { pitch: +rep.pitch.toFixed(3), rhythm: rep.rhythm === null ? null : +rep.rhythm.toFixed(3), score: +rep.score.toFixed(3), ...(rep.stops ? { stops: rep.stops.length, pace: rep.pace, spread: rep.spreadMs, bias: ms(rep.rawBias) } : { wrong: rep.wrong, pace: rep.pace }) } };
}
/** Назад у вигляд, який розуміє judge(). */
export function openPlay(t) {
  const steps = []; t.e.forEach(([at, midi, hand, d, bar], i) => { let s = steps.at(-1); if (!s || s.t !== at) steps.push((s = { t: at, bar, notes: [] })); s.notes.push({ midi, hand, d, ref: `n${i}` }); });
  return { sel: { steps, t0: 0, end: Math.max(0, ...t.e.map((x) => x[0] + x[3])), hand: t.hand, from: t.bars[0], to: t.bars[1] }, played: t.n.map(([at, midi, vel]) => ({ midi, t: at / 1000, vel: vel / 127 })), offs: t.n.filter((x) => x[3]).map(([at, midi, , d]) => ({ midi, t: (at + d) / 1000 })) };
}
