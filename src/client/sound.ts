import { useSyncExternalStore } from "react";

// ---- Sound and vibration switches, remembered on this device ----

const read = (key: string) => { try { return localStorage.getItem(key) !== "off"; } catch { return true; } };
const settings = { sound: read("sound"), buzz: read("buzz") };
const listeners = new Set<() => void>();
export type Setting = keyof typeof settings;
export function useSetting(key: Setting): [boolean, () => void] {
  const on = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => settings[key]);
  return [on, () => {
    settings[key] = !on;
    try { localStorage.setItem(key, on ? "off" : "on"); } catch { /* Private browsing: it lasts for this visit. */ }
    listeners.forEach((l) => l());
    if (!on) { if (key === "sound") sfx.pick(); else buzz(30); }
  }];
}
export const buzz = (pattern: number | number[]) => { if (settings.buzz) navigator.vibrate?.(pattern); };

// ---- A small synthesiser, so there are no sound files to download ----

let ctx: AudioContext | undefined;
let out: AudioNode;
let noise: AudioBuffer;

/** Browsers only allow sound after a tap, so this runs on the first one. */
export function unlock() {
  if (!ctx) {
    ctx = new AudioContext();
    const squash = ctx.createDynamicsCompressor();
    const volume = ctx.createGain();
    volume.gain.value = 0.7;
    squash.connect(volume).connect(ctx.destination);
    out = squash;
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== "running") void ctx.resume();
}

function envelope(at: number, length: number, gain: number) {
  const g = ctx!.createGain();
  const t = ctx!.currentTime + at;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  g.connect(out);
  return { g, t };
}
function tone(freq: number, at: number, length: number, gain = 0.2, type: OscillatorType = "triangle", to = freq) {
  const { g, t } = envelope(at, length, gain);
  const osc = ctx!.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  osc.connect(g);
  osc.start(t);
  osc.stop(t + length + 0.02);
}
function hiss(at: number, length: number, gain: number, from: number, to = from, q = 1) {
  const { g, t } = envelope(at, length, gain);
  const source = ctx!.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const filter = ctx!.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + length);
  source.connect(filter).connect(g);
  source.start(t);
  source.stop(t + length + 0.02);
}
/** The two voices of a parai drum: the deep "dhum" and the sharp "tak". */
const dhum = (at: number, gain = 0.5, pitch = 120) => { tone(pitch * 1.7, at, 0.24, gain, "sine", pitch * 0.55); hiss(at, 0.03, gain * 0.4, 500); };
const tak = (at: number, gain = 0.3) => { tone(430, at, 0.06, gain * 0.5, "triangle", 260); hiss(at, 0.055, gain, 2_300, 1_500, 1.6); };
/** A string or brass-like note with a little body. */
const note = (freq: number, at: number, length = 0.3, gain = 0.16) => { tone(freq, at, length, gain); tone(freq * 2, at, length * 0.6, gain * 0.35, "sine"); tone(freq * 1.004, at, length, gain * 0.4, "sawtooth"); };
const kuthu = (at: number, bars: number, beat = 0.115) => {
  for (let b = 0; b < bars; b++) [..."D.ttD.tt.tD.tttt"].forEach((hit, i) => { const t = at + (b * 16 + i) * beat; if (hit === "D") dhum(t, 0.45); if (hit === "t") tak(t, i % 4 ? 0.16 : 0.26); });
};
// Mohanam, a bright five-note raga: Sa Ri Ga Pa Da.
const RAGA = [0, 2, 4, 7, 9];
const sa = (step: number, base = 392) => base * 2 ** ((RAGA[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);

const sounds = {
  tap: () => { tone(420, 0, 0.05, 0.1, "sine", 260); hiss(0, 0.02, 0.05, 2_500); },
  pick: () => { dhum(0, 0.28, 150); tone(620, 0, 0.07, 0.1, "triangle", 740); },
  whoosh: () => hiss(0, 0.32, 0.14, 380, 2_600, 1.4),
  slam: () => { dhum(0, 0.75, 72); hiss(0, 0.22, 0.24, 900, 200, 0.7); },
  roll: () => { for (let i = 0; i < 12; i++) tak(i * 0.055, 0.05 + i * 0.018); dhum(0.68, 0.6, 90); },
  matched: () => { dhum(0, 0.5); tak(0.11); tak(0.17); dhum(0.23, 0.55); [0, 2, 3, 5].forEach((s, i) => note(sa(s), 0.23 + i * 0.09, 0.34)); },
  round: () => { hiss(0, 0.26, 0.12, 400, 2_200); dhum(0.18, 0.5, 100); tak(0.3); tak(0.38); dhum(0.46, 0.55, 85); },
  final: () => { sounds.roll(); note(sa(0, 196), 0.68, 0.7, 0.2); note(sa(3, 196), 0.68, 0.7, 0.16); },
  go: () => { note(sa(5), 0, 0.16, 0.12); tak(0, 0.2); },
  tick: () => { tone(980, 0, 0.05, 0.16, "square", 900); dhum(0, 0.18, 130); },
  correct: (streak = 1) => { const s = Math.min(streak, 5) - 1; tak(0, 0.3); dhum(0.02, 0.35); [s, s + 2, s + 3].forEach((n, i) => note(sa(n, 523), i * 0.07, 0.3, 0.17)); if (streak > 2) hiss(0.14, 0.4, 0.05, 5_000, 9_000); },
  wrong: () => { dhum(0, 0.45, 70); tone(196, 0, 0.2, 0.12, "sawtooth", 150); tone(147, 0.13, 0.3, 0.12, "sawtooth", 98); },
  timeout: () => { [0, 0.12].forEach((t) => tone(180, t, 0.09, 0.14, "square", 170)); dhum(0.24, 0.4, 65); },
  rival: () => { tak(0, 0.14); tone(330, 0, 0.09, 0.1, "sine", 440); },
  count: () => tone(1_250, 0, 0.025, 0.05, "square"),
  win: () => { kuthu(0, 2); [0, 2, 3, 5, 3, 5, 7].forEach((s, i) => note(sa(s), i * 0.23, i === 6 ? 0.9 : 0.3, 0.2)); hiss(1.38, 0.9, 0.08, 4_000, 8_000); },
  lose: () => { [5, 4, 3, 1].forEach((s, i) => note(sa(s, 262), i * 0.2, 0.42, 0.13)); dhum(0.8, 0.4, 60); },
  draw: () => { [0, 3, 0, 3].forEach((s, i) => { note(sa(s), i * 0.16, 0.24, 0.13); tak(i * 0.16, 0.15); }); },
  fill: () => tone(300, 0, 0.8, 0.07, "triangle", 760),
  level: () => { kuthu(0.1, 1, 0.09); [0, 1, 2, 3, 5, 7].forEach((s, i) => note(sa(s, 523), i * 0.08, 0.5, 0.15)); hiss(0.4, 1, 0.06, 5_000, 10_000); },
  sonar: () => { tone(587, 0, 0.7, 0.05, "sine", 560); dhum(0, 0.12, 80); },
  offer: () => { note(sa(3, 523), 0, 0.3, 0.16); note(sa(5, 523), 0.14, 0.5, 0.16); tak(0.14, 0.15); },
};
type Sounds = typeof sounds;
export const sfx = Object.fromEntries(Object.entries(sounds).map(([name, play]) => [name, (...args: number[]) => {
  if (settings.sound && ctx?.state === "running" && !document.hidden) (play as (...a: number[]) => void)(...args);
}])) as { [K in keyof Sounds]: (...args: Parameters<Sounds[K]>) => void };

/** Every button and link clicks, unless it says it makes its own sound. */
export function listenForTaps() {
  addEventListener("pointerdown", (e) => {
    unlock();
    const target = (e.target as Element).closest?.("button, a, summary");
    if (target && !target.hasAttribute("data-quiet") && !(target as HTMLButtonElement).disabled) { sfx.tap(); buzz(8); }
  }, { passive: true });
  addEventListener("keydown", unlock, { passive: true });
}
