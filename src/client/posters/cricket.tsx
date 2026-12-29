import { CREAM } from "./kit";

// Cricket has no people in it: just the ground, the ball and the light. Drawn on a 300 x 400 sheet.

const stump = (x: number) => <g key={x}><rect x={x} y="176" width="13" height="150" rx="6" fill={CREAM} /><rect x={x + 8} y="178" width="5" height="148" rx="2.5" fill="#d9a55a" /></g>;

/** The instant the bails come off. */
export const Wicket = () => (
  <>
    <circle className="disc" cx="150" cy="186" r="104" fill="#fbe0a0" /><circle cx="150" cy="186" r="78" fill="#fdeec6" opacity=".7" />
    <path fill="#c98a45" opacity=".55" d="M-200 262V236Q-60 214 60 232Q150 222 240 232Q360 214 500 236V262Z" />
    <path fill="#3f7f4f" d="M-300 256Q150 236 600 256V700H-300Z" /><path fill="#2f6a42" d="M-300 330Q150 300 600 330V700H-300Z" />
    <path fill="#dcae6b" d="M108 262H192L262 700H38Z" /><path fill="#c4924f" d="M150 262H192L262 700H150Z" opacity=".5" /><path stroke={CREAM} strokeWidth="5" d="M84 338H216" />
    <ellipse cx="150" cy="328" rx="62" ry="8" fill="#1d3b28" opacity=".35" />
    {[110, 143, 176].map(stump)}
    <g className="leap"><rect x="102" y="142" width="42" height="9" rx="4.500" fill={CREAM} transform="rotate(-28 123 146)" /><rect x="160" y="128" width="42" height="9" rx="4.500" fill={CREAM} transform="rotate(34 181 132)" /></g>
    <g stroke="#a92c27" strokeWidth="5" strokeLinecap="round" opacity=".45"><path d="M292 128L238 154M300 152L246 174M282 112L240 134" /></g>
    <g className="comet"><circle cx="214" cy="176" r="24" fill="#b3302a" /><path fill="#7f1d1c" d="M214 200A24 24 0 0 0 231 159Q230 188 214 200Z" /><path fill="none" stroke={CREAM} strokeWidth="2.500" strokeDasharray="4 3" d="M198 160Q216 172 222 198M203 156Q222 168 228 194" /></g>
  </>
);

/** A night match under lights. */
export const Floodlights = () => (
  <>
    <g fill="#fdeec6">{[[40, 60], [120, 34], [208, 70], [262, 40], [160, 96], [86, 110]].map(([x, y]) => <circle key={x} className="twinkle" cx={x} cy={y} r="1.800" />)}</g>
    <g fill="#fdeec6" opacity=".13" className="lamp"><path d="M58 116L-40 330H190Z" /><path d="M242 116L110 330H340Z" /></g>
    {[58, 242].map((x) => <g key={x}><path stroke="#0d2a25" strokeWidth="7" d={`M${x} 130V260`} /><rect x={x - 32} y="92" width="64" height="40" rx="5" fill="#0d2a25" /><g className="lamp" fill="#fff3cf">{[0, 1, 2].flatMap((c) => [0, 1].map((r) => <circle key={`${c}${r}`} cx={x - 20 + c * 20} cy={103 + r * 18} r="6.500" />))}</g></g>)}
    <path fill="#0f3a32" d="M-300 296V238Q-80 196 150 214Q380 196 600 238V296Z" /><path fill="#0b2c27" d="M-300 262Q150 228 600 262V280Q150 246 -300 280Z" />
    <g fill="#f0b45a" opacity=".6">{Array.from({ length: 46 }, (_, i) => <circle key={i} cx={-60 + i * 9.300} cy={236 + ((i * 7) % 4) * 5 + Math.abs(i - 22) * 0.350} r="1.700" />)}</g>
    <path fill="#2f7d55" d="M-300 284Q150 252 600 284V700H-300Z" /><ellipse cx="150" cy="346" rx="196" ry="46" fill="#3c9163" /><ellipse cx="150" cy="346" rx="196" ry="46" fill="none" stroke={CREAM} strokeWidth="2" strokeDasharray="7 6" opacity=".7" />
    <path fill="#dcae6b" d="M136 312H164L178 384H122Z" /><g fill={CREAM}><path d="M145 300h2.500v14h-2.500zM149 300h2.500v14h-2.500zM153 300h2.500v14h-2.500z" /></g>
  </>
);

/** The ball itself, seam up. */
export const Seam = () => (
  <>
    <g stroke={CREAM} strokeWidth="6" strokeLinecap="round" opacity=".35"><path d="M-20 120H70M-40 160H44M-30 262H48M-10 300H86" /></g>
    <ellipse cx="164" cy="350" rx="112" ry="13" fill="#143d2c" opacity=".35" />
    <g className="figure"><circle cx="164" cy="206" r="116" fill="#b3302a" /><path fill="#8a201e" d="M164 322A116 116 0 0 0 226 108Q252 236 164 322Z" /><path fill="#d9584a" d="M74 176Q88 118 142 102Q104 132 92 186Z" />
      <g transform="rotate(24 164 206)"><path fill="#f3d9a8" d="M150 91Q168 206 150 321L178 321Q196 206 178 91Z" /><g stroke="#8a201e" strokeWidth="3.500" strokeLinecap="round">{Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${152 + Math.sin((i / 14) * Math.PI) * 9} ${104 + i * 14.500}l9 5M${178 + Math.sin((i / 14) * Math.PI) * 9} ${104 + i * 14.500}l-9 5`} />)}</g><path stroke="#c99a5c" strokeWidth="2.500" fill="none" d="M164 91Q182 206 164 321" /></g></g>
  </>
);
