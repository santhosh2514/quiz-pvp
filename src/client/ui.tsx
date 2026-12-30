import { useEffect, useState } from "react";
import { AVATARS, levelFor, ROUNDS, titleFor, xpAtLevel } from "../shared/rules";
import { Icon } from "./art";
import { Avatar, AVATAR_RINGS, avatarNumber, avatarParts, AVATAR_ROLES } from "./avatars";
import { useAfter, useCount } from "./fx";
import { Link } from "./lib";
import { COLLECTION, nextPoster } from "./posters";
import { type Setting, sfx, useSetting } from "./sound";

export function Nav({ here }: { here?: "play" | "ranks" | "me" }) {
  const tab = (id: NonNullable<typeof here>, to: string, label: string, icon: "bolt" | "cup" | "face") => <Link to={to} aria-current={here === id ? "page" : undefined}><Icon name={icon} />{label}</Link>;
  return <nav className="tabs">{tab("play", "/", "Play", "bolt")}{tab("ranks", "/ranks", "Leaderboard", "cup")}{tab("me", "/me", "Profile", "face")}</nav>;
}

export const totalXp = (xp: { xp: number }[]) => xp.reduce((sum, x) => sum + x.xp, 0);

/** Fills from an earlier amount to the current one, carrying on past each level it crosses. */
export function LevelBar({ topicId, xp, from = xp, delay = 0, category }: { topicId: string; xp: number; from?: number; delay?: number; category?: string }) {
  const shown = useCount(xp, { from, delay, length: 1_100 });
  const level = levelFor(shown);
  const base = xpAtLevel(level);
  const next = xpAtLevel(level + 1);
  return (
    <div className="level">
      <div><b>Level {level}</b><span>{titleFor(topicId, level, category)}</span></div>
      <div className={`meter ${from < xp ? "filling" : ""}`}><i style={{ scale: `${(shown - base) / (next - base)} 1` }} /></div>
      <small>{next - shown} XP to level {level + 1}</small>
    </div>
  );
}

/** What the next few matches are working towards. */
export function NextPoster({ xp }: { xp: number }) {
  const next = nextPoster(xp);
  if (!next) return <p className="goal"><Icon name="crown" /><span><b>Every poster collected</b></span></p>;
  const before = COLLECTION[COLLECTION.indexOf(next) - 1].xp;
  return (
    <Link to="/me" className="goal">
      <span className="mystery"><Icon name="lock" /></span>
      <span><b>{next.xp - xp} XP to your next poster</b><span className="meter"><i style={{ scale: `${(xp - before) / (next.xp - before)} 1` }} /></span></span>
    </Link>
  );
}

/** One dot per round: right, wrong or still to come. */
export const Pips = ({ marks }: { marks: boolean[] }) => (
  <span className="pips" role="img" aria-label={`${marks.filter(Boolean).length} right so far`}>
    {Array.from({ length: ROUNDS }, (_, i) => <i key={i} className={marks[i] === undefined ? "" : marks[i] ? "hit" : "miss"} />)}
  </span>
);

export function Switches() {
  return <div className="switches"><Switch id="sound" label="Sound" /><Switch id="buzz" label="Vibration" /></div>;
}
function Switch({ id, label }: { id: Setting; label: string }) {
  const [on, toggle] = useSetting(id);
  return <button role="switch" aria-checked={on} onClick={toggle}><Icon name={id === "buzz" ? "buzz" : on ? "sound" : "mute"} />{label}<i /></button>;
}
export function MuteButton() {
  const [on, toggle] = useSetting("sound");
  return <button className="round-button" aria-label={on ? "Turn sound off" : "Turn sound on"} onClick={toggle}><Icon name={on ? "sound" : "mute"} /></button>;
}

export const randomAvatar = () => Math.floor(Math.random() * AVATARS);

export function AvatarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { role, ring } = avatarParts(value);
  return (
    <div className="picker">
      <div className="picked" key={value}><Avatar n={value} mood="happy" /></div>
      <div className="faces" role="radiogroup" aria-label="Character">
        {Array.from({ length: AVATAR_ROLES }, (_, i) => <button key={i} type="button" role="radio" aria-checked={i === role} aria-label={`Character ${i + 1}`} onClick={() => { sfx.pick(); onChange(avatarNumber(i, ring)); }}><Avatar n={avatarNumber(i, ring)} /></button>)}
      </div>
      <div className="inks" role="radiogroup" aria-label="Colour">
        {Array.from({ length: AVATAR_RINGS }, (_, i) => <button key={i} type="button" role="radio" aria-checked={i === ring} aria-label={`Colour ${i + 1}`} onClick={() => onChange(avatarNumber(role, i))}><Avatar n={avatarNumber(role, i)} /></button>)}
      </div>
    </div>
  );
}

/** Seconds since this appeared. */
export function useElapsed() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const began = performance.now();
    const timer = setInterval(() => setSeconds(Math.floor((performance.now() - began) / 1000)), 250);
    return () => clearInterval(timer);
  }, []);
  return seconds;
}
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Renders its children only after a pause, so each beat lands on its own. */
export function After({ ms, children }: { ms: number; children: React.ReactNode }) {
  return useAfter(ms) ? children : null;
}
