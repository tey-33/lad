// Розпізнавання фортепіано з мікрофона, що знає, чого чекає.
//
// Чому так: угадати будь-який акорд із нуля важко, і саме на цьому ламаються інші застосунки.
// Тут ми знаємо, які ноти мали прозвучати, тому перевіряємо їх, а сторонню ноту називаємо
// помилкою лише коли вона звучить виразно. Сумнів тлумачимо на користь людини.
//
// Кроки: 1) атака за стрибком спектра; 2) спектр після атаки мінус те, що вже звучало;
// 3) розклад на шаблони 88 клавіш (невід'ємна факторизація, KL); 4) рішення з огляду на очікуване.

export class FFT {
  constructor(n) {
    this.n = n; this.cos = new Float32Array(n / 2); this.sin = new Float32Array(n / 2);
    for (let i = 0; i < n / 2; i++) { this.cos[i] = Math.cos((2 * Math.PI * i) / n); this.sin[i] = Math.sin((2 * Math.PI * i) / n); }
    this.rev = new Uint32Array(n); const bits = Math.log2(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); this.rev[i] = r; }
    this.re = new Float32Array(n); this.im = new Float32Array(n);
  }
  /** x уже з вікном, коротший доповнюється нулями; mag отримує n/2 модулів */
  mag(x, mag) {
    const { n, re, im, rev, cos, sin } = this;
    for (let i = 0; i < n; i++) { const j = rev[i]; re[i] = j < x.length ? x[j] : 0; im[i] = 0; }
    for (let s = 2; s <= n; s <<= 1) {
      const h = s >> 1, st = n / s;
      for (let i = 0; i < n; i += s) for (let j = 0, k = 0; j < h; j++, k += st) {
        const a = i + j, b = a + h, tr = re[b] * cos[k] + im[b] * sin[k], ti = im[b] * cos[k] - re[b] * sin[k];
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
      }
    }
    for (let i = 0; i < mag.length; i++) mag[i] = Math.hypot(re[i], im[i]);
    return mag;
  }
}
const hann = (n) => Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n));
const LO = 33, HI = 98;             // A1…D7: усе, що є в курсі, із запасом
const POW = 0.6;                    // стиснення: слабкі гармоніки теж важать

const KEEP = 2.3, RISE = 2;
const LOOK = [0.06, 0.13];           // коли дивимось удруге й утретє, с після першого вікна
export class Detector {
  constructor(sr, { onNote, onOnset, onLevel } = {}) {
    this.sr = sr; this.onNote = onNote || (() => {}); this.onOnset = onOnset || (() => {}); this.onLevel = onLevel || (() => {});
    this.W = Math.round((sr * 0.125) / 2) * 2;       // 125 мс звуку після атаки
    this.N = 16384; this.big = new FFT(this.N); this.winL = hann(this.W);
    this.hop = Math.round(sr * 0.01); this.w = 1024; this.small = new FFT(1024); this.winS = hann(1024);
    this.ring = new Float32Array(1 << 16); this.pos = 0; this.nextHop = this.w;
    this.prev = [0, 1, 2].map(() => new Float32Array(400)); this.floor = new Float32Array(400).fill(0.02); this.flux = []; this.noise = 1e-4; this.lastOnset = -1e9; this.pending = [];
    this.expected = new Set(); this.sens = 1; this.lastSoft = 0; this.softHits = null; this.need = 3; this.again = null; this.told = new Map();
    this.bins = Math.min(this.N / 2, Math.ceil((5200 * this.N) / sr)); this.b0 = Math.floor((50 * this.N) / sr);
    this.group(); this.bandFloor = new Float32Array(this.nb).fill(1e-3);
    this.buildTemplates();
  }
  setExpected(ms) { this.expected = new Set(ms); }

  // Вище ~800 Гц збираємо біни у смуги по чверть тону: менше рахувати, стійкіше до розстрою
  group() {
    const df = this.sr / this.N, edges = []; let f = 50;
    while (f < 5200) { edges.push(f); f = Math.max(f + df * 1.5, f * 2 ** (1 / 36)); }
    this.bandOf = new Int16Array(this.bins).fill(-1); let b = 0;
    for (let i = this.b0; i < this.bins; i++) { while (b + 1 < edges.length && i * df >= edges[b + 1]) b++; this.bandOf[i] = b; }
    this.nb = edges.length;
  }
  band(mag) { const o = new Float32Array(this.nb); for (let i = this.b0; i < this.bins; i++) { const b = this.bandOf[i]; if (mag[i] > o[b]) o[b] = mag[i]; } return o; }

  buildTemplates() {
    this.T = []; const df = this.sr / this.N, lobe = (2 * this.sr) / this.W;
    for (let m = LO; m <= HI; m++) {
      const f0 = 440 * 2 ** ((m - 69) / 12), B = 3e-4 * 2 ** ((m - 60) / 10), v = new Float32Array(this.bins);
      for (let h = 1; h <= 24; h++) {
        const f = h * f0 * Math.sqrt(1 + B * h * h); if (f > 5000) break;
        // Низькі струни мають слабкий основний тон, а мікрофон телефона ще й зрізає низ
        const body = 1 / (1 + (130 / f) ** 2), amp = (h === 1 ? 1 : 0.85 / (h - 0.2) ** (m > 72 ? 1.5 : 1.05)) * body;
        for (let i = Math.max(this.b0, Math.floor((f - lobe) / df)); i <= Math.min(this.bins - 1, Math.ceil((f + lobe) / df)); i++) {
          const x = Math.abs(i * df - f) / lobe; if (x < 1) v[i] = Math.max(v[i], amp * (0.5 + 0.5 * Math.cos(Math.PI * x)));
        }
      }
      const g = this.band(v); let s = 0; for (let i = 0; i < g.length; i++) { g[i] = g[i] ** POW; s += g[i]; }
      const idx = [], val = []; for (let i = 0; i < g.length; i++) if (g[i] > 0) { idx.push(i); val.push(g[i] / s); }
      this.T.push({ m, idx: Int16Array.from(idx), val: Float32Array.from(val) });
    }
    this.K = this.T.length;
    // стук молоточка й гул кімнати: широкі горби без гармонік, щоб їх не приймати за низькі ноти
    for (let f = 55; f < 5000; f *= 1.5) {
      const idx = [], val = []; let s = 0;
      for (let i = this.b0, last = -1; i < this.bins; i++) { const b = this.bandOf[i]; if (b === last) continue; last = b; const x = Math.log2((i * df) / f) / 0.55; if (Math.abs(x) < 1) { const g = 0.5 + 0.5 * Math.cos(Math.PI * x); idx.push(b); val.push(g); s += g; } }
      this.T.push({ m: 0, idx: Int16Array.from(idx), val: Float32Array.from(val, (v) => v / s) });
    }
  }
  read(from, n) { const o = new Float32Array(n), M = this.ring.length; for (let i = 0; i < n; i++) o[i] = from + i < 0 ? 0 : this.ring[(from + i) % M]; return o; }

  push(chunk) {
    const M = this.ring.length;
    for (let i = 0; i < chunk.length; i++) this.ring[(this.pos + i) % M] = chunk[i];
    this.pos += chunk.length;
    while (this.nextHop <= this.pos) { this.frame(this.nextHop); this.nextHop += this.hop; }
    while (this.pending.length && this.pending[0] + this.W <= this.pos) this.analyse(this.pending.shift());
    // Пара нот рідко падає точно разом, і одна буває тихішою. Тому нечуту ноту пари шукаємо ще раз, трохи згодом
    while (this.again && this.again.at <= this.pos) this.look(this.again);
    // М'яка атака без виразного стрибка: раз на 50 мс дивимось, чи не з'явилась саме очікувана нота
    if (this.expected.size && !this.pending.length && this.pos - this.lastSoft > this.sr * 0.05 && this.pos - this.lastOnset > this.W * 1.6) { this.lastSoft = this.pos; this.soft(); }
  }
  soft() {
    const now = this.pos - this.W, post = this.spectrum(now, this.W), pre = this.spectrum(now - this.W - Math.round(this.sr * 0.06), this.W), V = new Float32Array(this.nb); let top = 0, gain = 0, all = 0;
    for (let i = 0; i < this.nb; i++) { const f = this.bandFloor[i], v = Math.max(0, post[i] - Math.max(pre[i], f * 2.5)); this.bandFloor[i] = post[i] < f ? f * 0.8 + post[i] * 0.2 : Math.min(f * 1.02, f + post[i] * 0.02); V[i] = v; gain += v; all += post[i]; if (v > top) top = v; }
    if (top <= 0 || gain < all * 0.2) { this.softHits = null; return; }
    for (let i = 0; i < this.nb; i++) V[i] = V[i] < top * 0.05 ? 0 : V[i] ** POW;
    const res = this.decide(this.solve(V)).filter((n) => n.expected && n.conf > 0.55 && this.tonal(n.midi, post) > this.need), key = res.map((n) => n.midi).join();
    if (!res.length) { this.softHits = null; return; }
    if (this.softHits !== key) { this.softHits = key; return; }
    const on = Math.round(now + this.W * 0.3 - this.sr * 0.05), heard = new Set(res.map((n) => n.midi)), want = [...this.expected]; this.softHits = null; this.lastOnset = this.pos; for (const m of heard) this.told.set(m, on); this.onNote({ time: on / this.sr, notes: res, soft: true });
    if (heard.size < want.length) this.again = { on, pre, old: this.spectrum(on - this.W - Math.round(this.sr * 0.17), this.W), heard, want, k: 0, at: this.pos + Math.round(this.sr * 0.02) };
  }

  /** Сума перших гармонік ноти в спектрі. */
  level(m, sp) { const f0 = 440 * 2 ** ((m - 69) / 12), df = this.sr / this.N; let s = 0; for (let h = 1; h <= 5 && f0 * h < 4800; h++) { const b = this.bandOf[Math.round((f0 * h) / df)]; if (b > 0) s += Math.max(sp[b - 1], sp[b], sp[b + 1] || 0); } return s; }
  /** Наскільки гармоніки ноти стирчать над сусідніми смугами: у шуму вони випадкові. */
  tonal(m, post) {
    const f0 = 440 * 2 ** ((m - 69) / 12), df = this.sr / this.N; let sum = 0;
    for (let h = 1; h <= 6 && f0 * h < 4800; h++) {
      const b = this.bandOf[Math.round((f0 * h) / df)]; if (b < 1) continue; const near = Array.from(post.subarray(Math.max(0, b - 14), b + 15)).sort((x, y) => x - y);
      sum += Math.max(0, Math.min(3, Math.log2(Math.max(post[b - 1], post[b], post[b + 1] || 0) / (near[near.length >> 1] + 1e-9)) - 0.9));
    }
    return sum;
  }

  frame(end) {
    const x = this.read(end - this.w, this.w); let e = 0;
    for (let i = 0; i < x.length; i++) { e += x[i] * x[i]; x[i] *= this.winS[i]; }
    const rms = Math.sqrt(e / this.w); this.onLevel(rms);
    this.noise = rms < this.noise ? this.noise * 0.9 + rms * 0.1 : Math.min(this.noise * 1.002, 0.01);
    const n = Math.min(400, Math.floor((8000 * 1024) / this.sr)), mag = this.small.mag(x, new Float32Array(400)); let fl = 0;
    for (let i = 1; i < 400; i++) { if (i >= n) { mag[i] = 0; continue; }
      // власна шумова підлога кожної смуги: рівний шум кімнати не заглушує тихих атак
      const v = mag[i], q = this.floor[i]; this.floor[i] = v < q ? q * 0.94 + v * 0.06 : Math.min(q * 1.006, 2);
      mag[i] = Math.log1p(v / (2.2 * q + 0.012)); const d = mag[i] - Math.max(this.prev[0][i], this.prev[1][i]); if (d > 0) fl += d; }
    fl /= n;
    this.prev = [mag, this.prev[0], this.prev[1]];
    this.flux.push(fl); if (this.flux.length > 40) this.flux.shift();
    const F = this.flux, L = F.length; if (L < 6) return;
    const c = F[L - 2], med = [...F.slice(0, -2)].sort((a, b) => a - b)[(L - 2) >> 1], t = end - this.hop - this.w * 0.45;
    if (c > F[L - 1] && c >= F[L - 3] && c > (0.1 + med * 1.7) / this.sens && rms > this.noise * 1.15 && rms > 0.0012 / this.sens && t - this.lastOnset > this.sr * 0.055) {
      this.lastOnset = t; this.pending.push(Math.round(t)); this.onOnset(t / this.sr);
    }
  }

  spectrum(from, n) {
    const w = n === this.W ? this.winL : hann(n), x = this.read(from, n); for (let i = 0; i < n; i++) x[i] *= w[i];
    return this.band(this.big.mag(x, new Float32Array(this.N / 2)));
  }
  analyse(on) {
    const post = this.spectrum(on, this.W), pre = this.spectrum(on - this.W - Math.round(this.sr * 0.004), this.W), V = new Float32Array(this.nb); let top = 0;
    for (let i = 0; i < this.nb; i++) { V[i] = Math.max(0, post[i] - 0.95 * pre[i]); if (V[i] > top) top = V[i]; }
    if (top <= 0) return;
    // прибрати шумову підлогу: місцевий мінімум довкола смуги
    for (let i = 0; i < this.nb; i++) V[i] = V[i] < top * 0.012 ? 0 : V[i] ** POW;
    const r = this.solve(V);
    const n2 = Math.round(this.sr * 0.08), late = this.spectrum(on + this.W - n2, n2);
    // струна звучить далі з виразними гармоніками, а метроном чи стук зникає за 40 мс
    const pw = this.W / n2, res = this.decide(r).filter((n) => {
      if (this.tonal(n.midi, late) <= KEEP) return false; if (n.expected) return true;
      // чужа нота має справді зазвучати: довга попередня нота під клацання метронома такою не є
      const a = this.level(n.midi, pre), b = this.level(n.midi, post), c = this.level(n.midi, late) * pw;
      return n.midi < 92 && b > a * RISE && c > b * 0.4;
    });
    const a = this.again, same = a && on - a.on < this.sr * 0.2, heard = new Set(res.filter((n) => n.expected).map((n) => n.midi)), want = [...this.expected]; if (same) for (const m of a.heard) heard.add(m);
    const rest = want.filter((m) => !heard.has(m)), from = same ? a : { on, pre, old: this.spectrum(on - this.W - Math.round(this.sr * 0.17), this.W) }; this.again = null;
    if (heard.size && rest.length) {
      const now = rest.filter((m) => this.partner(m, heard, post, from)); this.tell(now, from.on, on + this.W); for (const m of now) heard.add(m);
      if (now.length < rest.length) this.again = { on: from.on, pre: from.pre, old: from.old, heard, want, k: 0, at: from.on + this.W + Math.round(this.sr * LOOK[0]) };
      while (this.again && this.again.at <= this.pos - this.sr * 0.03) { this.again.k++; if (this.again.k >= LOOK.length) this.again = null; else this.again.at = from.on + this.W + Math.round(this.sr * LOOK[this.again.k]); }
    }
    if (res.length) { for (const n of res) this.told.set(n.midi, on); this.onNote({ time: on / this.sr, notes: res }); }
  }
  /** Ще один погляд на ноти, яких не почули разом із рештою акорду. */
  look(a) {
    this.again = null; const rest = a.want.filter((m) => !a.heard.has(m) && this.expected.has(m)); if (!rest.length) return;
    const post = this.spectrum(a.at - this.W, this.W), got = rest.filter((m) => this.partner(m, a.heard, post, a)); for (const m of got) a.heard.add(m);
    if (got.length < rest.length && a.k + 1 < LOOK.length) this.again = { ...a, k: a.k + 1, at: a.at + Math.round(this.sr * 0.07) };
    this.tell(got, a.on, a.at);
  }
  /** Ноти, знайдені другим поглядом: у кожної свій час, бо пальці падають не разом. */
  tell(ms, on, end) { for (const m of ms) { const t = this.when(m, on, end); this.told.set(m, t); this.onNote({ time: t / this.sr, notes: [{ midi: m, conf: 0.4, expected: true }], late: true }); } }
  when(m, on, end) {
    const n = Math.round(this.sr * 0.04), h = Math.round(this.sr * 0.01), from = on - Math.round(this.sr * 0.16), x = this.read(from - n, end - from + n), E = [], f0 = 440 * 2 ** ((m - 69) / 12);
    for (let s = 0; s + n <= x.length; s += h) { let e = 0; for (const k of [1, 2, 3]) { const w = (2 * Math.PI * f0 * k) / this.sr, c = 2 * Math.cos(w); let a = 0, b = 0; for (let i = 0; i < n; i++) { const v = x[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)) + c * a - b; b = a; a = v; } e += Math.sqrt(Math.max(0, a * a + b * b - c * a * b)); } E.push(e); }
    let best = 0, at = on; for (let i = 3; i < E.length; i++) { const d = E[i] - E[i - 3]; if (d > best) { best = d; at = from + (i - 1.5) * h - n / 2; } }
    return Math.abs(at - on) < this.sr * 0.03 ? on : Math.round(at);
  }
  /** Чи звучить поруч із почутими нотами ще й нота m: дивимось лише на ті її гармоніки, яких почуті ноти дати не можуть. */
  partner(m, heard, post, { on, pre, old }) {
    // нота, яку ще не називали, могла прозвучати трохи раніше за помічену атаку: тоді порівнюємо з давнішою тишею
    if (on - (this.told.get(m) ?? -1e9) > this.sr * 0.6) pre = pre.map((v, i) => Math.min(v, old[i]));
    const df = this.sr / this.N, top = Math.max(...post), part = (k, h) => { const f = h * 440 * 2 ** ((k - 69) / 12); return f * Math.sqrt(1 + 3e-4 * 2 ** ((k - 60) / 10) * h * h); }, lobe = (2 * this.sr) / this.W;
    const busy = []; for (const k of heard) for (let h = 1; h <= 16; h++) { const f = part(k, h); if (f > 4800) break; busy.push(f); }
    // сусідні клавіші теж мають мовчати: інакше зіграно не те
    const own = (k) => { let up = 0, n = 0, lead = 0; for (let h = 1; h <= 6; h++) { const f = part(k, h); if (f > 4300) break; if (f < 90 || busy.some((b) => Math.abs(b - f) < Math.max(lobe * 0.9, f * 0.02))) continue;
      const b = this.bandOf[Math.round(f / df)]; if (b < 3) continue; const v = Math.max(post[b - 1], post[b], post[b + 1] || 0), was = Math.max(pre[b - 1], pre[b], pre[b + 1] || 0), near = Array.from(post.subarray(Math.max(0, b - 12), b + 13)).sort((x, y) => x - y)[8];
      n++; if (v > top * 0.012 && v > near * 3 && v > was * 1.5) { up++; lead += Math.log2(v / (near + 1e-9)) * (1 / h); } } return { up, n, lead }; };
    const me = own(m);
       if (!me.n || me.up < Math.min(2, me.n) || me.up < me.n * 0.5) return false;
    return [-2, -1, 1, 2].every((d) => heard.has(m + d) || this.expected.has(m + d) || own(m + d).lead < me.lead * 0.8);
  }
  solve(V) {
    const K = this.T.length, a = new Float32Array(K).fill(1), R = new Float32Array(this.nb); let tot = 0; for (const v of V) tot += v; a.fill(tot / K);
    for (let it = 0; it < 45; it++) {
      R.fill(1e-6 * tot);
      for (let k = 0; k < K; k++) { const { idx, val } = this.T[k], g = a[k]; if (g > 1e-7 * tot) for (let j = 0; j < idx.length; j++) R[idx[j]] += g * val[j]; }
      for (let k = 0; k < K; k++) { const { idx, val } = this.T[k]; let s = 0; for (let j = 0; j < idx.length; j++) s += (val[j] * V[idx[j]]) / R[idx[j]]; a[k] *= s ** 1.15; }
    }
    return { a, tot };
  }
  decide({ a, tot }) {
    let sum = 0; for (let k = 0; k < this.K; k++) sum += a[k]; sum = Math.max(sum, tot * 0.35);
    const at = (m) => (m < LO || m > HI ? 0 : a[m - LO] / sum), E = [...this.expected], out = [];
    let max = 0; for (let m = LO; m <= HI; m++) max = Math.max(max, at(m));
    this.debug = { at, max };
    for (const m of E) {
      const s = at(m), rival = Math.max(E.includes(m - 1) ? 0 : at(m - 1), E.includes(m + 1) ? 0 : at(m + 1));
      if (s > 0.045 && s > max * 0.14 && s > rival * 0.9) out.push({ midi: m, conf: Math.min(1, s / max), expected: true });
    }
    const ok = new Set(out.map((x) => x.midi));
    // верхня нота очікуваного акорду губиться в обертонах нижньої; якщо поруч немає суперниці, віримо
    const clear = (m) => [-2, -1, 1, 2].every((d) => E.includes(m + d) || at(m + d) < 0.05);
    for (const m of E) if (!ok.has(m) && clear(m) && [12, 19, 24, 28, 31, 36].some((d) => ok.has(m - d))) { ok.add(m); out.push({ midi: m, conf: 0.3, expected: true }); }
    const shadow = (m) => [...ok].some((e) => [12, 19, 24, 28, 31, -12].includes(m - e));
    const bar = ok.size ? 0.42 : 0.3;
    for (let m = LO; m <= HI; m++) {
      const s = at(m); if (ok.has(m) || s < 0.13 || s < max * bar || s < at(m - 1) || s < at(m + 1)) continue;
      if (ok.size && shadow(m) && s < max * 0.95) continue;
      // низький гул далеко від очікуваного: потрібні виразні гармоніки
      if (E.length && m < 50 && Math.min(...E.map((e) => Math.abs(e - m))) > 14 && (ok.size || s < 0.4)) continue;
      out.push({ midi: m, conf: Math.min(1, s / max), expected: false });
    }
    return out;
  }
}
