class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(512); this.n = 0; }
  process(inp) { const c = inp[0] && inp[0][0]; if (c) for (let i = 0; i < c.length; i++) { this.b[this.n++] = c[i]; if (this.n === 512) { this.port.postMessage({ b: this.b.slice(), t: currentTime }); this.n = 0; } } return true; }
}
registerProcessor("tap", Tap);
