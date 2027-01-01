// Мікрофон чує й динамік самого застосунку. Тут вирішуємо, що зіграла людина, а що застосунок.
// Розпізнавач слухає безперервно: якщо під час прикладу давати йому тишу, хвіст останньої ноти потім здається новим ударом.
const TAIL = 0.3, KIN = [0, 12, 19, 24]; // динамік запізнюється, а сильна нота відлунює октавою чи дуодецимою
export class Gate {
  constructor() { this.from = this.to = -1; this.own = []; this.last = new Map(); }
  /** Застосунок грає ноту m у момент t. tap: це людина торкнулася клавіші на екрані. */
  played(m, t, tap = false) { this.own = this.own.filter((o) => o.t > t - 8); this.own.push({ m, t, tap }); }
  close(now, sec) { this.from = now; this.to = now + sec; }
  open(now) { this.to = Math.min(this.to, now); }
  /** Чи зіграла ноту m людина, якщо мікрофон почув її в момент t. */
  pass(m, t) {
    if (t >= this.from && t < this.to) return false;
    if (this.own.some((o) => (o.tap || (o.t >= this.from - 0.1 && o.t < this.to)) && t > o.t - 0.06 && t - o.t < TAIL && KIN.includes(Math.abs(m - o.m)))) return false;
    const p = this.last.get(m); if (p !== undefined && Math.abs(t - p) < 0.14) return false; // той самий удар двічі
    this.last.set(m, t); return true;
  }
}
