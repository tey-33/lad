// Зв'язок двох пристроїв поверх ненадійного каналу. Кожен пакет несе все, чого інший бік ще не підтвердив,
// тому загублений пакет не чекає повторного надсилання: наступний приносить те саме за 25 мс.

export class Pipe {
  constructor(send, apply) { this.send = send; this.apply = apply; this.out = []; this.seq = 0; this.got = 0; }
  push(m) { this.out.push([++this.seq, m]); this.flush(); }
  flush(extra) { this.send({ ...extra, a: this.got, e: this.out.slice(0, 48) }); }
  take(p) { if (p.a) this.out = this.out.filter(([s]) => s > p.a); for (const [s, m] of p.e || []) if (s === this.got + 1) { this.got = s; this.apply(m); } }
}

/** Найменше з останніх n значень: затримка лише додає, тож найменше найближче до правди. Стрибок угору понад 60 мс означає, що звук зупиняли: рахуємо наново. */
export class Low { constructor(n = 120) { this.n = n; this.v = []; } add(x) { if (this.v.length && x > this.get() + 60) this.v = []; this.v.push(x); if (this.v.length > this.n) this.v.shift(); return this.get(); } get() { return this.v.length ? Math.min(...this.v) : null; } }

/** Різниця годинників: host = guest + off. Беремо відповідь, що прийшла найшвидше. */
export class Sync {
  constructor(n = 120) { this.n = n; this.v = []; }
  add(sent, host, back) { this.v.push([back - sent, host - (sent + back) / 2]); if (this.v.length > this.n) this.v.shift(); }
  get off() { let b = null; for (const x of this.v) if (!b || x[0] < b[0]) b = x; return b ? b[1] : null; }
  /** Типовий шлях в один бік, мс. */
  get way() { if (!this.v.length) return null; const r = this.v.map((x) => x[0]).sort((a, b) => a - b); return r[r.length >> 1] / 2; }
}
