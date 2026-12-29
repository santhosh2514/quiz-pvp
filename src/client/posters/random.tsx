import { CREAM, INK } from "./kit";

// Random is the lucky dip: cards and dice, no people. Drawn on a 300 x 400 sheet.

const RAYS = Array.from({ length: 12 }, (_, i) => <path key={i} d="M150 200L122 -260H178Z" transform={`rotate(${i * 30} 150 200)`} />);
const Card = ({ turn, children }: { turn: number; children: React.ReactNode }) => (
  <g transform={`rotate(${turn} 150 400)`}><rect x="92" y="96" width="116" height="168" rx="13" fill="#1a1022" opacity=".28" transform="translate(5 7)" /><rect x="92" y="96" width="116" height="168" rx="13" fill={CREAM} /><rect x="100" y="104" width="100" height="152" rx="8" fill="none" stroke="#c98a45" strokeWidth="2" />{children}</g>
);

/** One card for each topic, fanned out. */
export const Cards = () => (
  <>
    <g fill="#f9e6bf" opacity=".09" className="gear" style={{ transformOrigin: "150px 200px" }}>{RAYS}</g>
    <g className="figure">
      <Card turn={-19}><circle cx="150" cy="180" r="33" fill="#b3302a" /><path fill="none" stroke={CREAM} strokeWidth="3.500" strokeDasharray="6 4" d="M132 154Q152 180 140 210M146 149Q166 178 154 211" /></Card>
      <Card turn={19}><circle cx="150" cy="180" r="37" fill={INK} /><circle cx="150" cy="180" r="25" fill="none" stroke={CREAM} strokeOpacity=".3" strokeWidth="2" /><circle cx="150" cy="180" r="13" fill="#d9584a" /><circle cx="150" cy="180" r="3.500" fill={CREAM} /></Card>
      <Card turn={0}><path fill="#7c2a4a" d="M150 128Q184 128 184 158Q184 178 164 188Q160 191 160 200H140Q140 182 152 175Q163 169 163 159Q163 147 150 147Q137 147 136 160H116Q117 128 150 128Z" /><circle cx="150" cy="219" r="12" fill="#7c2a4a" /></Card>
    </g>
  </>
);

const pips = (spots: [number, number][], skew: string) => <g transform={skew}>{spots.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="8.500" fill={INK} />)}</g>;
const Die = ({ at, top, left, right }: { at: string; top: [number, number][]; left: [number, number][]; right: [number, number][] }) => (
  <g transform={at}>
    <path fill={CREAM} d="M0 -80L72 -40L0 0L-72 -40Z" /><path fill="#e9b866" d="M-72 -40L0 0V84L-72 44Z" /><path fill="#c47a3c" d="M72 -40L0 0V84L72 44Z" />
    {pips(top, "matrix(.72 .4 -.72 .4 0 -80)")}{pips(left, "matrix(.72 .4 0 .84 -72 -40)")}{pips(right, "matrix(.72 -.4 0 .84 0 0)")}
  </g>
);
export const Dice = () => (
  <>
    <circle className="disc" cx="150" cy="196" r="122" fill="#f9e6bf" opacity=".13" /><ellipse cx="150" cy="344" rx="120" ry="13" fill="#1a1022" opacity=".35" />
    <g className="leap"><Die at="translate(104 190) rotate(-14)" top={[[50, 50]]} left={[[26, 26], [74, 74]]} right={[[26, 26], [50, 50], [74, 74]]} /></g>
    <g className="figure"><Die at="translate(204 252) rotate(12) scale(.86)" top={[[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]]} left={[[26, 26], [26, 74], [74, 26], [74, 74]]} right={[[50, 50]]} /></g>
  </>
);
