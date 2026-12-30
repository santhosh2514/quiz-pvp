import type { ReactNode } from "react";
import { INK } from "./posters/kit";

const gopuram = (x: number, w: number, h: number) => {
  let d = "";
  for (let i = 0; i < 6; i++) {
    const half = (w / 2) * (1 - i * 0.13);
    const y = 200 - (h * i) / 6;
    d += `M${x - half} ${y}L${x - half + w * 0.035} ${y - h / 6 + 2}H${x - half - 2 + w * 0.02}V${y - h / 6}H${x + half + 2 - w * 0.02}V${y - h / 6 + 2}H${x + half - w * 0.035}L${x + half} ${y}Z`;
  }
  const top = 200 - h;
  return `${d}M${x - w * 0.18} ${top}Q${x} ${top - w * 0.22} ${x + w * 0.18} ${top}Z${[-0.1, 0, 0.1].map((o) => `M${x + o * w - 1.5} ${top - w * 0.06}h3v${-w * 0.13}h-3Z`).join("")}`;
};
const palm = (x: number, h: number) => {
  const y = 200 - h;
  const leaf = (dx: number, dy: number) => `M${x} ${y}Q${x + dx * 0.5} ${y + dy - 22} ${x + dx} ${y + dy}Q${x + dx * 0.45} ${y + dy - 10} ${x} ${y + 5}Z`;
  return `M${x - 3} ${y}L${x - 7} 200H${x + 3}L${x + 3} ${y}Z${leaf(40, 14)}${leaf(-40, 14)}${leaf(30, -8)}${leaf(-30, -8)}${leaf(18, 32)}${leaf(-18, 32)}`;
};

/** Printed paper with a low sun and a Tamil town on the horizon, behind every menu. */
export const Backdrop = () => (
  <div className="backdrop" aria-hidden>
    <div className="sun" />
    <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">
      <path fill="#e0935a" d={`M0 200V168H40V150H70V172H118V140H150V200ZM290 200V156H330V136H352V162H400V200Z${gopuram(212, 96, 120)}`} />
      <path fill="#b9553a" d={`M0 200V186Q100 176 200 187T400 184V200Z${palm(34, 84)}${palm(76, 56)}${palm(366, 92)}${gopuram(306, 50, 56)}`} />
    </svg>
  </div>
);

const EMBLEMS: Record<string, ReactNode> = {
  movies: <><g className="clap"><path fill="#f4e6c6" d="M14 40L98 14L104 32L20 58Z" /><path fill={INK} d="M32 34.500L46 30L44 50.500L30 55ZM60 26L74 21.500L72 42L58 46.500ZM88 17L98 14L102 32L86 37.500Z" /></g><rect x="16" y="54" width="88" height="52" rx="8" fill="#f0b323" /><path fill="#c4412d" d="M52 66L78 80L52 94Z" /></>,
  music: <><circle cx="56" cy="62" r="44" fill="#4a2747" /><circle cx="56" cy="62" r="31" fill="none" stroke="#fff" strokeOpacity=".25" /><circle cx="56" cy="62" r="17" fill="#e8705a" /><circle cx="56" cy="62" r="4" fill="#f4e6c6" /><path fill="#f0b323" d="M70 22L106 12V32L82 39V86A13 11 0 1 1 70 76Z" /></>,
  cricket: <><g fill="#f4e6c6"><rect x="18" y="44" width="9" height="62" rx="4" /><rect x="35" y="44" width="9" height="62" rx="4" /><rect x="52" y="44" width="9" height="62" rx="4" /><rect x="16" y="36" width="47" height="9" rx="4" /></g><path fill="#d9a55a" d="M100 10L110 19L99 32L104 39L64 90Q54 96 47 89T47 73L88 28L93 32Z" /><circle cx="92" cy="86" r="17" fill="#c4412d" /><path fill="none" strokeDasharray="4 4" stroke="#f4e6c6" d="M80 78Q92 84 101 97" /></>,
  random: <><path fill="#f4e6c6" d="M60 12L104 34V84L60 108L16 84V34Z" /><path fill="#f0b323" d="M60 12L104 34L60 58L16 34Z" /><path fill="#d0703a" d="M104 34V84L60 108V58Z" /><g fill={INK} stroke="none"><ellipse cx="60" cy="34" rx="8" ry="5" /><circle cx="29" cy="56" r="5" /><circle cx="47" cy="84" r="5" /><circle cx="38" cy="70" r="5" /><circle cx="74" cy="84" r="5" /><circle cx="90" cy="56" r="5" /></g></>,
};
export const Emblem = ({ id }: { id: string }) => <svg className="emblem" viewBox="4 2 112 112" aria-hidden><g stroke={INK} strokeWidth="4" strokeLinejoin="round">{EMBLEMS[id] ?? (id.includes("music") || id === "roja" ? EMBLEMS.music : id === "cricket" ? EMBLEMS.cricket : EMBLEMS.movies)}</g></svg>;

const ICONS = {
  bolt: "M14 1L3 14h7l-2 9 12-14h-7z",
  cup: "M6 2h12v3h4v3c0 3-2 5-5 5.500A6 6 0 0 1 13 16v3h4v3H7v-3h4v-3a6 6 0 0 1-4-2.500C4 13 2 11 2 8V5h4zM6 7.500H4.500c0 1.500.500 2.600 1.700 3zM18 7.500v3c1.200-.400 1.700-1.500 1.700-3z",
  face: "M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM3 22c0-5 4-8 9-8s9 3 9 8z",
  back: "M15 3L6 12l9 9 2.500-2.500L11 12l6.500-6.500z",
  sound: "M3 9v6h4l6 5V4L7 9zM16 8a5 5 0 0 1 0 8zM16 4a9 9 0 0 1 0 16v-2.500a6.500 6.500 0 0 0 0-11z",
  mute: "M3 9v6h4l6 5V4L7 9zM16 9.500L17.500 8 19.500 10l2-2L23 9.500l-2 2 2 2-1.500 1.500-2-2-2 2L16 13.500l2-2z",
  flag: "M5 2h2v20H5zM8 3h12l-3 5 3 5H8z",
  flame: "M12 1c1 4 6 6 6 12a6 6 0 0 1-12 1c0-3 2-4 2-7 2 1 3 2 3 4 1-3 1-6 1-10z",
  share: "M18 2a4 4 0 1 1-3.500 6L9 11v2l5.500 3a4 4 0 1 1-1 2L8 15a4 4 0 1 1 0-6l5.500-3A4 4 0 0 1 18 2z",
  shuffle: "M17 3l5 4-5 4V8.500h-2L6 18.500H2V16h3L14 6h3zM2 5.500h4l3 3.300-1.700 1.900L5 8H2zM12.500 12.700l2.500 3.300h2v-2.500l5 4-5 4V19h-3l-3.200-4.400z",
  link: "M9 7H6a5 5 0 0 0 0 10h3v-3H6a2 2 0 0 1 0-4h3zM15 7h3a5 5 0 0 1 0 10h-3v-3h3a2 2 0 0 0 0-4h-3zM8 10.500h8v3H8z",
  buzz: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM2 8h2v8H2zM20 8h2v8h-2z",
  lock: "M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10zm3 0h4V7a2 2 0 0 0-4 0z",
  crown: "M2 6l5 5 5-8 5 8 5-5-2 14H4z",
  check: "M9 20L2 13l3-3 4 4L19 4l3 3z",
  cross: "M5 2l7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z",
};
export const Icon = ({ name }: { name: keyof typeof ICONS }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden><path d={ICONS[name]} /></svg>;
