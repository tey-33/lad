// Порівняння гри з нотами. Два режими: «чекаю на тебе» і «у темпі».

import { Q } from "./score.js";
import { balanceTip } from "./touch.js";

const median = (a) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Режим очікування: рухаємось далі лише після правильних нот. */
export class WaitMatcher {
  constructor(steps) { this.steps = steps; this.i = 0; this.hit = new Set(); this.log = steps.map((s) => ({ bar: s.bar, wrong: [], ms: 0 })); this.t0 = null; }
  get done() { return this.i >= this.steps.length; }
  get expected() { return this.done ? [] : this.steps[this.i].notes.filter((n) => !this.hit.has(n.midi)); }
  /** Повертає {kind:"hit"|"step"|"done"|"octave"|"wrong"|"dup"} */
  on(midi, time = 0) {
    if (this.done) return { kind: "after" };
    const st = this.steps[this.i], n = st.notes.find((x) => x.midi === midi);
    if (this.t0 === null) this.t0 = time;
    if (!n) {
      if (this.i && this.hit.size === 0 && this.steps[this.i - 1].notes.some((x) => x.midi === midi) && time - this.t0 < 0.12) return { kind: "dup" };
      this.log[this.i].wrong.push(midi);
      return { kind: st.notes.some((x) => (x.midi - midi) % 12 === 0) ? "octave" : "wrong", midi };
    }
    if (this.hit.has(midi)) return { kind: "dup" };
    this.hit.add(midi);
    if (this.hit.size < new Set(st.notes.map((x) => x.midi)).size) return { kind: "hit", note: n };
    this.log[this.i].ms = (time - this.t0) * 1000; this.t0 = time; this.hit = new Set(); this.i++;
    return { kind: this.done ? "done" : "step", note: n, step: st };
  }
  /** Секунд на чверть у кожному кроці; перший крок не рахуємо: там людина лише готується. */
  get rates() { return this.log.slice(0, this.i).map((l, i) => (i ? l.ms / 1000 / ((this.steps[i].t - this.steps[i - 1].t) / Q) : null)); }
  report() {
    const r = this.rates, clean0 = r.filter((x, i) => x > 0 && !this.log[i].wrong.length), mid = clean0.length >= 5 ? median(clean0) : 0;
    const bars = new Map(); let wrong = 0, clean = 0;
    this.log.slice(0, this.i).forEach((l, i) => { const b = bars.get(l.bar) || { bar: l.bar, n: 0, bad: 0, off: 0 }; b.n++; if (l.wrong.length) b.bad++; else { clean++; if (mid && r[i] > mid * 2.5 && l.ms / 1000 - mid * (l.ms / 1000 / r[i]) > 0.8) b.off++; } wrong += l.wrong.length; bars.set(l.bar, b); });
    const n = this.i || 1;
    return { mode: "wait", total: this.i, wrong, pitch: clean / n, rhythm: null, score: clean / n, pace: mid ? Math.round(60 / mid) : null, bars: [...bars.values()], complete: this.done };
  }
}

/**
 * Куди зсунулася гра відносно метронома в кожному кроці, секунди. Так учитель слухає учня: якщо той спинився на долю
 * й пішов далі, решта нот правильна, просто пізніша. Шукаємо шлях, на якому збігається найбільше нот, а зсув міняється найменше.
 */
function follow(steps, ps, beat) {
  const S = 0.04, near = clamp(beat * 0.4, 0.14, 0.3), lastT = Math.max(...ps.map((p) => p.t)), lo = -Math.round(clamp(steps.at(-1).at - lastT + beat, 1.5 * beat, 6 * beat) / S), hi = Math.round(clamp(lastT - steps.at(-1).at + beat, 4 * beat, 12 * beat) / S), N = hi - lo + 1, turn = (0.4 * S) / beat;
  const by = new Map(); for (const p of ps) { if (!by.has(p.midi)) by.set(p.midi, []); by.get(p.midi).push(p.t); }
  let cost = Float64Array.from({ length: N }, (_, i) => Math.abs(i + lo) * turn); const from = [];
  let was = steps[0].at; for (const st of steps) {
    const back = Math.floor((0.5 * (st.at - was)) / S); was = st.at; // назад у часі грати не можна: те саме натискання не рахуємо двічі
    const src = Int16Array.from({ length: N }, (_, i) => i), c = cost.slice();
    for (let i = 1; i < N; i++) if (c[i - 1] + turn < c[i]) { c[i] = c[i - 1] + turn; src[i] = src[i - 1]; }
    for (let i = 0; i < N; i++) for (let j = 1; j <= back && i + j < N; j++) if (cost[i + j] + j * turn < c[i]) { c[i] = cost[i + j] + j * turn; src[i] = i + j; }
    for (const m of new Set(st.notes.map((n) => n.midi))) { const gain = new Float64Array(N); for (const t of by.get(m) || []) { const mid = (t - st.at) / S - lo, w = near / S; for (let i = Math.max(0, Math.ceil(mid - w)); i <= Math.min(N - 1, mid + w); i++) gain[i] = Math.max(gain[i], 1 - (0.5 * Math.abs(i - mid)) / w); } for (let i = 0; i < N; i++) c[i] -= gain[i]; }
    from.push(src); cost = c;
  }
  let i = 0; for (let j = 1; j < N; j++) if (cost[j] < cost[i] - 1e-9) i = j;
  const out = []; for (let k = steps.length - 1; k >= 0; k--) { out[k] = (i + lo) * S; i = from[k][i]; } return { at: out, near };
}

/**
 * Гра в темпі. Час у секундах від першої долі уривка.
 * offs: [{midi,t}] відпускання (є для MIDI та екрана, немає для мікрофона). strict: лише за метрономом, без пошуку зупинок (простукування).
 * Окремо рахуємо два питання: чи ті ноти й чи вчасно. Правильна, але запізніла нота лишається правильною.
 */
export function judge(sel, played, { bpm, offs = null, debias = false, strict = false, window: win, unit = 60 / bpm } = {}) {
  const sec = (ticks) => (ticks / Q) * (60 / bpm), beat = 60 / bpm;
  const W = win || clamp(beat * 0.45, 0.16, 0.42), tol = clamp(beat * 0.13, 0.06, 0.12);
  const steps = sel.steps.filter((s) => !s.tail).map((s, k) => ({ k, bar: s.bar, at: sec(s.t - sel.t0), notes: s.notes }));
  const exp = steps.flatMap((s) => s.notes.map((n) => ({ ...n, bar: s.bar, at: s.at, step: s.k, state: "missed" })));
  const ps = played.map((p) => ({ ...p })).sort((a, b) => a.t - b.t);
  const way = !strict && ps.length && steps.length ? follow(steps, ps, beat) : null, shift = (e) => (way ? way.at[e.step] : 0);
  // пари «зіграна нота ↔ нота в тексті»: найближчі першими; спершу там, де зараз гра, потім просто біля метронома
  const pair = (at, w) => { const c = []; ps.forEach((p, i) => { if (!p.m) exp.forEach((e, j) => { if (e.state === "missed" && e.midi === p.midi && Math.abs(p.t - at(e)) <= w) c.push([Math.abs(p.t - at(e)), i, j]); }); }); c.sort((a, b) => a[0] - b[0]); for (const [, i, j] of c) if (!ps[i].m && exp[j].state === "missed") { ps[i].m = exp[j]; Object.assign(exp[j], { state: "ok", dt: ps[i].t - exp[j].at, pt: ps[i].t, vel: ps[i].vel }); } };
  if (way) pair((e) => e.at + shift(e), way.near); pair((e) => e.at, W);
  const hit = exp.filter((e) => e.state === "ok"), groups = steps.map((s) => ({ ...s, d: hit.filter((e) => e.step === s.k).map((e) => e.dt) })).filter((g) => g.d.length).map((g) => ({ ...g, d: median(g.d) }));
  // зупинка: гра раптом відстала щонайменше на пів долі й так пішла далі. Після неї рівняємось на нову долю метронома
  const stops = []; let cur = 0, prev = 0; const base = new Map();
  groups.forEach((g, i) => {
    const jump = g.d - prev, next = groups.slice(i + 1, i + 3), holds = next.every((x) => Math.abs(x.d - g.d) < 0.4 * unit), to = Math.round(g.d / unit);
    if (!strict && to !== cur && Math.abs(jump) >= 0.4 * unit && holds) { const gap = i ? g.k - groups[i - 1].k > 1 : g.k > 0; if (jump > 0 || !gap) stops.push({ bar: g.bar, step: g.k, beats: Math.round((jump / unit) * 2) / 2 }); cur = to; }
    base.set(g.k, cur * unit); prev = g.d;
  });
  const bias = median(hit.map((e) => e.dt - base.get(e.step))), corr = debias ? clamp(bias, -0.2, 0.2) : 0;
  let good = 0; for (const e of hit) { e.raw = e.dt; e.dt -= base.get(e.step) + corr; const over = Math.abs(e.dt) - tol; good += clamp(1 - over / (tol * 1.2), 0, 1); if (over > tol * 0.5) e.state = e.dt < 0 ? "early" : "late"; }
  if (offs) for (const e of hit) { const off = offs.find((o) => o.midi === e.midi && o.t > e.pt + 0.01); if (off) { e.off = off.t; e.hold = (off.t - e.pt) / sec(e.d); } }
  const extra = ps.filter((p) => !p.m && p.t > -0.3).map((p) => { let near = exp[0]; for (const e of exp) if (Math.abs(e.at + shift(e) - p.t) < Math.abs(near.at + shift(near) - p.t)) near = e; return { midi: p.midi, t: p.t, bar: near ? near.bar : 0 }; });
  // хибна нота замість правильної: це одна помилка, а не дві
  const swaps = []; for (const e of exp) if (e.state === "missed") { let b = null; for (const x of extra) if (!x.for && Math.abs(x.t - e.at - shift(e)) <= Math.max(W, beat * 0.5) && (!b || Math.abs(x.t - e.at - shift(e)) < Math.abs(b.t - e.at - shift(e)))) b = x; if (b) { b.for = e.ref ?? true; e.got = b.midi; swaps.push({ bar: e.bar, want: e.midi, got: b.midi }); } }
  const spare = extra.filter((x) => !x.for);
  // ритм у такті судимо відносно сусідніх нот: винен той такт, де рух зламався, а не всі наступні
  const bars = new Map(), B = (b) => { if (!bars.has(b)) bars.set(b, { bar: b, n: 0, bad: 0, off: 0 }); return bars.get(b); };
  const uneven = new Set(groups.filter((g, i) => Math.abs(g.d - base.get(g.k) - median(groups.slice(Math.max(0, i - 2), i + 3).map((x) => x.d - base.get(x.k)))) > tol * 1.5).map((g) => g.k));
  exp.forEach((e) => { const b = B(e.bar); b.n++; if (e.state === "missed") b.bad++; else if (uneven.has(e.step)) b.off++; });
  spare.forEach((x) => B(x.bar).bad++); stops.forEach((x) => { B(x.bar).bad += 1; });
  const n = exp.length || 1, pitch = clamp((hit.length - spare.length * 0.5) / n, 0, 1), rhythm = hit.length ? clamp(good / hit.length - stops.length * 0.3, 0, 1) : 0;
  const holds = hit.filter((e) => e.hold !== undefined);
  // справжній темп: наскільки рівно гра відстає від метронома чи тікає від нього, без урахування зупинок
  const slope = []; for (let i = 0; i + 4 < groups.length; i++) for (let j = i + 4; j < groups.length; j++) if (base.get(groups[i].k) === base.get(groups[j].k)) slope.push((groups[j].d - groups[i].d) / (groups[j].at - groups[i].at)); const sl = slope.length >= 6 ? median(slope) : 0;
  const ds = groups.map((g) => g.d - base.get(g.k)), flat = groups.map((g, i) => ds[i] - sl * g.at), diff = flat.slice(1).map((d, i) => d - flat[i]), spread = diff.length ? (1.4826 * median(diff.map(Math.abs))) / Math.SQRT2 : 0;
  const third = Math.floor(ds.length / 3), drift = third >= 3 ? median(ds.slice(-third)) - median(ds.slice(0, third)) : 0;
  const both = steps.map((s) => ["L", "R"].map((h) => median(hit.filter((e) => e.step === s.k && e.hand === h).map((e) => e.raw)) || null)).filter(([l, r]) => l !== null && r !== null).map(([l, r]) => l - r);
  return {
    mode: "tempo", bpm, total: exp.length, notes: exp, extra, spare: spare.length, swaps, stops, missed: exp.length - hit.length, pitch, rhythm,
    score: pitch * (0.65 + 0.35 * rhythm), biasMs: Math.round((bias - corr) * 1000), rawBias: bias, spreadMs: Math.round(spread * 1000), driftMs: Math.round(drift * 1000),
    pace: Math.round(bpm / (1 + sl)), apartMs: both.length >= 4 ? Math.round(median(both) * 1000) : 0,
    short: holds.length >= 4 ? holds.filter((e) => e.hold < 0.45).length / holds.length : null,
    bars: [...bars.values()].sort((a, b) => a.bar - b.bar), complete: true,
  };
}

/** Стала затримка цього пристрою (звук виходить пізніше, ніж він каже). lags: медіани останніх спроб, секунди. Доки даних мало або вони різні, поправки немає. */
export function steadyLag(lags = []) { if (lags.length < 4) return 0; const a = [...lags].sort((x, y) => x - y), q = (f) => a[Math.round((a.length - 1) * f)]; return q(0.8) - q(0.2) > 0.06 ? 0 : clamp(median(a), -0.1, 0.1); }
/** Спроба, з якої видно затримку: досить нот, без зупинок і рівно. */
export const lagSample = (rep) => (rep.total - rep.missed >= 6 && !rep.stops.length && rep.pitch >= 0.8 && rep.spreadMs < 70 && Math.abs(rep.pace / rep.bpm - 1) < 0.05 ? rep.rawBias : null);

const barCost = (b) => (b.bad + (b.off || 0) * 0.4) / Math.max(1, b.n);
/** Пам'ять помилок твору: такт → 0…1. Свіже важить більше, виправлене забувається за кілька чистих спроб. */
export function heatOf(heat = {}, rep) { const o = { ...heat }; for (const b of rep.bars) { const v = Math.round((0.6 * (o[b.bar] || 0) + 0.4 * Math.min(1, barCost(b))) * 100) / 100; if (v < 0.04) delete o[b.bar]; else o[b.bar] = v; } return o; }

/** Найслабший уривок: один або два сусідні такти. null, якщо все чисто. heat: де помилки траплялися раніше, ще без цієї спроби. */
export function weakSpot(rep, nBars, heat = {}) {
  const now = new Map(rep.bars.map((b) => [b.bar, barCost(b)])), cost = new Map([...now].map(([k, c]) => [k, c ? c + (heat[k] || 0) : 0]));
  let worst = null;
  for (const [bar, c] of cost) if (now.get(bar) > 0.12 && (!worst || c > worst.c)) worst = { bar, c };
  if (!worst) return null;
  let { bar: from } = worst, to = from; const l = cost.get(from - 1) || 0, r = cost.get(to + 1) || 0;
  if (from > 0 && rep.stops?.some((x) => x.bar === from)) return { from: from - 1, to, cost: worst.c }; // спинилися на вході в такт: вчити треба перехід
  if (r >= l && to + 1 < nBars && r > 0) to++; else if (l > 0) from--;
  else if (to + 1 < nBars) to++; else if (from > 0) from--;
  return { from, to, cost: worst.c };
}

const many = (n, one, few, lots) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : lots);
/**
 * Що сказав би вчитель: одна головна річ і щонайбільше одна додаткова. Порядок сталий: ноти, зупинки, темп, рівність, дрібниці.
 * bar: номер такту для людини, name: назва ноти за номером клавіші.
 */
export function advice(rep, { bar = (b) => b + 1, name = null } = {}) {
  const out = [], say = (t) => out.push(t), worst = (f) => [...rep.bars].sort((a, b) => f(b) - f(a))[0];
  if (rep.mode === "wait") {
    if (rep.pitch < 0.8) say("Багато виправлень на ходу. Візьми кожну руку окремо або менший уривок.");
    else { const w = rep.bars.length > 1 && worst((b) => b.off || 0); if (w?.off) say(`Ноти знаєш, але в такті ${bar(w.bar)} довго шукаєш клавіші. Зіграй лише його кілька разів поспіль.`); }
    return out;
  }
  const hits = rep.total - rep.missed, slower = (k) => Math.max(30, Math.round(rep.bpm * k));
  if (!hits) return ["Не почув правильних нот. Перевір, чи під'єднано інструмент і чи руки стоять на своїх клавішах."];
  // рука мовчала, уривок покинуто або клавіші зовсім інші: тут поради про темп і рівність лише збили б
  const all = [...rep.notes].sort((a, b) => a.step - b.step), part = (f) => { const a = all.filter(f); return a.length ? a.filter((e) => e.state !== "missed").length / a.length : null; }, end = Math.max(...all.filter((e) => e.state !== "missed").map((e) => e.step)), L = part((e) => e.hand === "L"), R = part((e) => e.hand === "R");
  for (const [h, a, b] of [["Ліва", L, R], ["Права", R, L]]) if (a !== null && b !== null && a < 0.15 && b >= 0.6) return [`${h} рука майже не грала. Розбери її окремо, тоді з'єднай обидві.`];
  if (end < all.at(-1).step * 0.8 && part((e) => e.step <= end) >= 0.7) return [`Гру зупинено на такті ${bar(all.find((e) => e.step === end).bar)}. До того місця все йшло добре, тож далі бери по одному-два такти.`];
  if (rep.pitch < 0.4) return ["Збіглося мало нот. Перемкни на «Чекає на мене», хай руки спершу запам'ятають клавіші, а тоді повертайся до метронома."];
  const seen = new Map(); for (const x of rep.swaps || []) { const k = `${x.want}:${x.got}`; seen.set(k, { ...x, n: (seen.get(k)?.n || 0) + 1 }); } const sw = [...seen.values()].sort((a, b) => b.n - a.n)[0];
  const lag = rep.pace && rep.pace < rep.bpm * 0.93, rush = rep.pace && rep.pace > rep.bpm * 1.07;
  if (rep.missed / rep.total > 0.25) say(`Випало ${rep.missed} ${many(rep.missed, "нота", "ноти", "нот")} з ${rep.total}. Постав темп ${slower(0.8)}, щоб руки встигали.`);
  else if (sw && name) say(sw.n > 1 ? `Кілька разів замість «${name(sw.want)}» береш «${name(sw.got)}». Знайди цю клавішу очима, перш ніж грати.` : `У такті ${bar(sw.bar)} замість «${name(sw.want)}» вийшло «${name(sw.got)}».`);
  else if (rep.spare > rep.total * 0.12) say("Багато зайвих нот. Сповільнись і наперед став пальці на клавіші.");
  if (rep.stops?.length === 1) { const x = rep.stops[0]; say(x.step === 0 ? "Вступ не з першої долі. Порахуй відлік уголос і почни на «раз»." : x.beats < 0 ? `У такті ${bar(x.bar)} гра перескочила вперед. Дотримай там довгу ноту.` : `Була зупинка в такті ${bar(x.bar)}. Зіграй окремо перехід до нього з попереднього такту.`); }
  else if (rep.stops?.length > 1) say(`Зупинок: ${rep.stops.length}. Темп ${slower(0.8)} дасть грати без пауз, а це зараз важливіше за швидкість.`);
  else if (lag) say(`Твоя справжня швидкість зараз близько ${rep.pace}, а метроном стукав ${rep.bpm}. Постав ${rep.pace} і зіграй рівно.`);
  else if (rush) say(`Тікаєш від метронома: граєш приблизно ${rep.pace} замість ${rep.bpm}. Слухай удар, а тоді натискай.`);
  else if (rep.rhythm < 0.75 && rep.pitch > 0.6) {
    if (rep.biasMs < -45) say("Граєш раніше за метроном. Слухай клік, а не вгадуй його.");
    else if (rep.biasMs > 45) say("Граєш трохи пізніше за метроном. Готуй наступну ноту, поки звучить ця.");
    else say("Ноти правильні, але ритм нерівний. Простукай уривок двома руками без клавіш.");
  }
  if (Math.abs(rep.apartMs || 0) > 60) say(`Руки натискають не разом: ліва ${rep.apartMs > 0 ? "запізнюється" : "поспішає"}. Зіграй повільно й слухай, щоб дві ноти звучали як одна.`);
  if (rep.short !== null && rep.short > 0.4) say("Довгі ноти відпускаєш зарано. Тримай клавішу до наступної.");
  const bal = rep.cable && !rep.soul ? balanceTip(rep.notes) : null; if (bal) say(bal);
  return out.slice(0, 2);
}

/** Найповільніший темп, до якого варто сходити. Між рідкими ударами рівно тримати ритм важче, ніж у помірному темпі. pace: як людина грає цей твір без метронома. */
export const slowest = (tempo, pace = 0) => Math.max(30, Math.round(Math.min(45, tempo * 0.7, pace ? pace * 0.9 : 45)));

/**
 * Тренер уривка. Повторює те, що роблять найкращі піаністи з дослідження Duke та ін. (2009):
 * локалізувати помилку, сповільнитись до безпомилкового темпу, повторювати, поки не закріпиться,
 * і лише тоді піднімати темп та повертати уривок у контекст.
 */
export class PassageCoach {
  constructor(target, start, floor = slowest(target)) { this.target = target; this.floor = Math.min(floor, target); this.bpm = Math.max(this.floor, Math.round(start || target * 0.6)); this.need = 3; this.streak = 0; this.fails = 0; this.reps = 0; this.good = 0; this.stage = "build"; this.best = 0; }
  result(rep) {
    this.reps++;
    const clean = rep.missed === 0 && rep.extra.length === 0 && rep.rhythm >= 0.75;
    if (clean) {
      this.good++; this.streak++; this.fails = 0; this.best = Math.max(this.best, this.bpm);
      if (this.stage === "context") { this.stage = "done"; return "done"; }
      if (this.streak < (this.bpm >= this.target ? this.need : 2)) return "again";
      if (this.bpm >= this.target) { this.stage = "context"; this.streak = 0; return "context"; }
      this.streak = 0; this.bpm = Math.min(this.target, Math.max(this.bpm + 4, Math.round(this.bpm * 1.12))); return "faster";
    }
    this.streak = 0; this.fails++;
    if (this.stage === "context") { if (this.fails >= 2) { this.stage = "build"; this.fails = 0; } return "retry"; }
    if (this.fails >= 2) { this.fails = 0; const b = Math.max(this.floor, Math.round(this.bpm * 0.82)); const moved = b < this.bpm; this.bpm = b; return moved ? "slower" : "retry"; }
    return "retry";
  }
}
