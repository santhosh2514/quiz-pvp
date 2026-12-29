import { useEffect, useRef, useState } from "react";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- Particles ----

interface Bit { x: number; y: number; vx: number; vy: number; size: number; turn: number; spin: number; colour: string; life: number; fade: number; petal: boolean; gravity: number }
const PAPER = ["#c4412d", "#f0b323", "#2f8f86", "#f4e6c6", "#b8405e", "#7a3fa0"];
const PETALS = ["#ff9d2e", "#ffc02e", "#f4761f", "#fff3dc"];
let bits: Bit[] = [];
let canvas: HTMLCanvasElement | undefined;
let last = 0;

function frame(now: number) {
  const g = canvas!.getContext("2d")!;
  const step = Math.min(2.5, (now - last) / 16.7);
  last = now;
  g.clearRect(0, 0, innerWidth, innerHeight);
  bits = bits.filter((b) => b.life > 0 && b.y < innerHeight + 30);
  for (const b of bits) {
    b.vy += b.gravity * step;
    b.vx *= 0.985 ** step;
    b.vy *= 0.985 ** step;
    b.x += (b.vx + Math.sin(b.turn) * 0.5) * step;
    b.y += b.vy * step;
    b.turn += b.spin * step;
    b.life -= b.fade * step;
    g.save();
    g.globalAlpha = Math.min(1, b.life * 2.5);
    g.translate(b.x, b.y);
    g.rotate(b.turn);
    g.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(b.turn * 1.7)));
    g.fillStyle = b.colour;
    if (b.petal) { g.beginPath(); g.ellipse(0, 0, b.size, b.size * 0.6, 0, 0, 7); g.fill(); } else g.fillRect(-b.size * 0.8, -b.size / 2, b.size * 1.6, b.size);
    g.restore();
  }
  if (bits.length) requestAnimationFrame(frame);
  else { canvas!.remove(); canvas = undefined; }
}
function add(more: Bit[]) {
  if (calm() || document.hidden) return;
  bits.push(...more);
  if (canvas) return;
  canvas = document.createElement("canvas");
  canvas.className = "fx";
  const ratio = Math.min(2, devicePixelRatio);
  canvas.width = innerWidth * ratio;
  canvas.height = innerHeight * ratio;
  canvas.getContext("2d")!.scale(ratio, ratio);
  document.body.append(canvas);
  last = performance.now();
  requestAnimationFrame(frame);
}
const one = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** A pop of paper from the middle of an element. */
export function burst(from: Element | null, count = 26, colours = PAPER) {
  if (!from) return;
  const box = from.getBoundingClientRect();
  add(Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = between(3, 11);
    return { x: box.x + box.width / 2 + between(-0.3, 0.3) * box.width, y: box.y + box.height / 2, vx: Math.cos(angle) * speed * 1.4, vy: Math.sin(angle) * speed - 3, size: between(3, 6.5), turn: Math.random() * 6, spin: between(-0.25, 0.25), colour: one(colours), life: 1, fade: 0.02, petal: Math.random() < 0.3, gravity: 0.32 };
  }));
}
/** First-day-first-show treatment: paper from both wings, then marigold petals from the balcony. */
export function celebrate() {
  const cannon = (left: boolean) => Array.from({ length: 60 }, () => ({ x: left ? -10 : innerWidth + 10, y: innerHeight * 0.62, vx: between(4, 17) * (left ? 1 : -1), vy: between(-20, -8), size: between(4, 8), turn: Math.random() * 6, spin: between(-0.2, 0.2), colour: one(PAPER), life: 1.4, fade: 0.006, petal: false, gravity: 0.3 }));
  add([...cannon(true), ...cannon(false)]);
  setTimeout(() => add(Array.from({ length: 80 }, () => ({ x: Math.random() * innerWidth, y: between(-500, -10), vx: between(-0.8, 0.8), vy: between(1, 2.6), size: between(5, 9), turn: Math.random() * 6, spin: between(-0.06, 0.06), colour: one(PETALS), life: 2.4, fade: 0.006, petal: true, gravity: 0.025 }))), 450);
}

// ---- Numbers that count up ----

export function useCount(target: number, { delay = 0, from = target, length = 700, onStep }: { delay?: number; from?: number; length?: number; onStep?: () => void } = {}) {
  const [shown, setShown] = useState(from);
  const current = useRef(from);
  const step = useRef(onStep);
  step.current = onStep;
  useEffect(() => {
    const start = current.current;
    if (start === target) return;
    if (calm() || document.hidden) { current.current = target; setShown(target); return; }
    let raf = 0;
    const began = performance.now() + delay;
    const run = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - began) / length));
      const value = Math.round(start + (target - start) * (1 - (1 - t) ** 3));
      if (value !== current.current) { current.current = value; setShown(value); step.current?.(); }
      if (t < 1) raf = requestAnimationFrame(run);
    };
    raf = requestAnimationFrame(run);
    // Backstop for a tab that is hidden before the count finishes.
    const done = setTimeout(() => { cancelAnimationFrame(raf); current.current = target; setShown(target); }, delay + length + 400);
    return () => { cancelAnimationFrame(raf); clearTimeout(done); };
  }, [target, delay, length]);
  return shown;
}
/** True once `ms` have passed since the screen appeared. */
export function useAfter(ms: number) {
  const [past, setPast] = useState(ms <= 0);
  useEffect(() => { const timer = setTimeout(() => setPast(true), Math.max(0, ms)); return () => clearTimeout(timer); }, [ms]);
  return past;
}
