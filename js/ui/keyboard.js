// Екранна клавіатура: мультитач, глісандо, підказки пальців; сама зсувається до потрібних нот.
import { h } from "./dom.js";
import { isBlack, noteName, spell } from "../core/theory.js";
import { press, lift } from "../audio/input.js";
import { local } from "../core/store.js";

/** Хто стежить за кольорами клавіш: легенда над клавіатурою. */
let marked = null; export const onMark = (f) => { marked = f; };
export function keyboard({ lo = 60, hi = 72, labels = true, silent = false } = {}) {
  while (isBlack(lo)) lo--; while (isBlack(hi)) hi++;
  const el = h("div.kb", { role: "group", "aria-label": "Клавіатура" }), inner = h("div.kb-in"); el.append(inner);
  const keys = new Map(); let whites = 0, geo = { w: 40, off: 0 };
  const A = Math.max(21, lo), Z = Math.min(108, hi);
  for (let m = A; m <= Z; m++) { const b = isBlack(m), k = h(`div.k.${b ? "b" : "w"}`); k.i = b ? whites : whites++; k.m = m; keys.set(m, k); inner.append(k); if (!b && labels) label(m, null); }
  function label(m, f) { const k = keys.get(m); if (!k) return; k.replaceChildren(); if (f) k.append(h("span.f", f)); if (labels && !isBlack(m) && geo.w > 21) { const p = spell(m); k.append(h("span", p.step === 0 ? noteName(p, local.names, true) : noteName(p, local.names))); } }
  function size() {
    const W = el.clientWidth; if (!W) return;
    const min = matchMedia("(pointer: coarse)").matches ? 34 : 26, w = Math.max(min, W / whites); geo.w = w;
    inner.style.width = `${w * whites}px`;
    for (const k of keys.values()) { const b = k.classList.contains("b"); k.style.width = `${b ? w * 0.6 : w - 1.5}px`; k.style.left = `${b ? k.i * w - w * 0.3 : k.i * w}px`; }
    shift(geo.off);
  }
  function shift(x) { const max = Math.max(0, geo.w * whites - el.clientWidth); geo.off = Math.max(0, Math.min(max, x)); inner.style.transform = `translateX(${-geo.off}px)`; }
  /** Показати потрібні ноти, якщо вони поза екраном. */
  function ensure(ms) { if (!ms.length || geo.w * whites <= el.clientWidth + 1) return; const xs = ms.map((m) => keys.get(m)?.i * geo.w).filter((x) => !isNaN(x)); if (!xs.length) return; const a = Math.min(...xs), b = Math.max(...xs) + geo.w; if (a < geo.off + 4 || b > geo.off + el.clientWidth - 4) shift((a + b) / 2 - el.clientWidth / 2); }
  const ro = new ResizeObserver(size); ro.observe(el);

  const ptr = new Map();
  const hitTest = (e) => { const r = el.getBoundingClientRect(), x = e.clientX - r.left + geo.off, y = e.clientY - r.top - el.clientTop, H = el.clientHeight; if (y < -20 || y > H + 20) return null; const wi = Math.floor(x / geo.w); if (y < H * 0.62) for (const k of keys.values()) if (k.classList.contains("b") && Math.abs(x - k.i * geo.w) < geo.w * 0.31) return k.m; for (const k of keys.values()) if (!k.classList.contains("b") && k.i === wi) return k.m; return null; };
  const dn = (id, m) => { ptr.set(id, m); if (m !== null) press(m, "touch"); }, up = (id) => { const m = ptr.get(id); ptr.delete(id); if (m !== null && m !== undefined && ![...ptr.values()].includes(m)) lift(m, "touch"); };
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); if (silent) return; try { el.setPointerCapture(e.pointerId); } catch {} dn(e.pointerId, hitTest(e)); });
  el.addEventListener("pointermove", (e) => { if (!ptr.has(e.pointerId)) return; const m = hitTest(e); if (m !== ptr.get(e.pointerId)) { up(e.pointerId); dn(e.pointerId, m); } });
  for (const t of ["pointerup", "pointercancel"]) el.addEventListener(t, (e) => up(e.pointerId));

  const seen = (c) => { if (c) marked?.(c); };
  const CL = ["hR", "hL", "good", "wrong", "tip"];
  return {
    el, lo: A, hi: Z, ensure,
    down(m, on) { keys.get(m)?.classList.toggle("down", on); },
    mark(m, cls, f) { const k = keys.get(m); if (!k) return; k.classList.remove(...CL); if (cls) k.classList.add(cls); seen(cls); label(m, f || null); },
    clear(only) { for (const [m, k] of keys) if (CL.some((c) => k.classList.contains(c) && (!only || c === only))) { k.classList.remove(...CL); label(m, null); } },
    flash(m, cls, ms = 350) { const k = keys.get(m); if (!k) return; const old = CL.filter((c) => k.classList.contains(c)); k.classList.remove(...CL); k.classList.add(cls); seen(cls); setTimeout(() => { if (k.classList.contains(cls)) { k.classList.remove(cls); k.classList.add(...old.filter((c) => c === "hR" || c === "hL")); } }, ms); },
    destroy() { ro.disconnect(); for (const m of ptr.values()) if (m !== null) lift(m); ptr.clear(); },
  };
}
/** Діапазон із запасом: щонайменше півтори октави. */
export function fitRange(lo, hi, min = 17) { while (hi - lo < min) { if (lo > 24) lo -= 1; if (hi - lo < min) hi += 1; } return { lo: Math.max(21, lo - 1), hi: Math.min(108, hi + 1) }; }
