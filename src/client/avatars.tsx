import type { CSSProperties } from "react";
import aviator from "./posters/faces/aviator.webp";
import boss from "./posters/faces/boss.webp";
import bot from "./posters/faces/bot.webp";
import bride from "./posters/faces/bride.webp";
import chief from "./posters/faces/chief.webp";
import fighter from "./posters/faces/fighter.webp";
import groom from "./posters/faces/groom.webp";
import heroine from "./posters/faces/heroine.webp";
import marksman from "./posters/faces/marksman.webp";
import strategist from "./posters/faces/strategist.webp";
import student from "./posters/faces/student.webp";
import villager from "./posters/faces/villager.webp";
import { type PosterName, Scene } from "./posters";

/** Each face, the picture it was cut from, and where in that picture the person stands. */
const ROLES: { face: string; from: PosterName; at?: number }[] = [
  { face: boss, from: "boss" }, { face: heroine, from: "couple", at: 0.7 }, { face: aviator, from: "aviator" }, { face: marksman, from: "marksman" },
  { face: bride, from: "sweethearts", at: 0.74 }, { face: fighter, from: "fighter" }, { face: chief, from: "chief" }, { face: villager, from: "villager" },
  { face: groom, from: "sweethearts", at: 0.4 }, { face: student, from: "couple", at: 0.4 }, { face: strategist, from: "strategist" },
];
const RINGS = [["#f6cf74", "#e08a45"], ["#8fc7bd", "#2f7f7c"], ["#f0a493", "#c4412d"], ["#c9b2e4", "#7a3fa0"], ["#fff3d6", "#d9b878"], ["#a9c3e8", "#3f5f9c"], ["#c4d3a4", "#6d8f58"]];

export const AVATAR_ROLES = ROLES.length;
export const AVATAR_RINGS = RINGS.length;
export const avatarNumber = (role: number, ring: number) => ring * ROLES.length + role;
export const avatarParts = (n: number) => ({ role: n % ROLES.length, ring: Math.floor(n / ROLES.length) % RINGS.length });

export type Mood = "happy" | "sad" | "idle";

export function Avatar({ n, bot: isBot, mood = "idle" }: { n: number; bot?: boolean; mood?: Mood }) {
  const { role, ring } = avatarParts(n);
  const [from, to] = isBot ? ["#dff1ee", "#3f7f80"] : RINGS[ring];
  return <span className={`avatar ${mood}`} style={{ "--from": from, "--to": to } as CSSProperties} aria-hidden><img src={isBot ? bot : ROLES[role].face} alt="" draggable={false} /></span>;
}

/** A player's half of the versus screen. The film pictures stay out of topics that have scenes of their own. */
export function Portrait({ n, bot: isBot, scene }: { n: number; bot?: boolean; scene?: PosterName }) {
  if (scene) return <><Scene name={scene} live /><div className="badge-face"><Avatar n={n} bot={isBot} mood="happy" /></div></>;
  const { from, at } = ROLES[avatarParts(n).role];
  return isBot ? <Scene name="bot" live /> : <Scene name={from} at={at} live />;
}
