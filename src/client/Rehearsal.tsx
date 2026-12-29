import { type CSSProperties, useEffect, useState } from "react";
import { Icon } from "./art";
import { Avatar } from "./avatars";
import { type PosterName, preload, Scene, theme } from "./posters";

/**
 * Draws the match screens once, all but invisible, while the player waits for an opponent.
 * The graphics card prepares each new effect the first time it sees it, which can take half a
 * second. Doing that here keeps the first question of a player's first match smooth.
 */
export function Rehearsal({ poster, topicId }: { poster: PosterName; topicId: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => preload(topicId), [topicId]);
  useEffect(() => {
    const start = setTimeout(() => setOn(true), 1_200);
    const stop = setTimeout(() => setOn(false), 4_200);
    return () => { clearTimeout(start); clearTimeout(stop); };
  }, []);
  if (!on) return null;
  const plate = (side: string) => <div className={`plate ${side}`}><span className="face"><Icon name="crown" /><Avatar n={0} /></span><span className="who">A</span><b className="up">1</b></div>;
  return (
    <div className="rehearsal" style={theme(poster)} aria-hidden inert>
      <div className="duel hurry">
        <Scene name={poster} live />
        <header>{plate("me")}<div className="timer"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" /><circle cx="32" cy="32" r="27" pathLength="1" style={{ animationDuration: "9s" }} /></svg><b>9</b></div>{plate("them")}<div className="tug"><i style={{ "--share": 0.5 } as CSSProperties} /></div></header>
        <div className="stage"><p className="cheer good"><strong>Mass!</strong><span>+1</span><em><Icon name="flame" />2</em></p></div>
        <section className="question"><p className="tag-line">Question</p><h1>Question</h1></section>
        <div className="answers">{["", "picked", "good", "bad", "faded"].map((state) => <button key={state} disabled tabIndex={-1} className={state}><span className="key">A</span><span className="option">Answer</span><span className="picks"><Avatar n={0} /></span></button>)}</div>
      </div>
      <div className="results win"><section className="marquee"><Scene name={poster} live /><div className="headline"><strong>Victory!</strong><span>You win</span></div></section></div>
      <div className="splash last"><Scene name={poster} live /><div><strong>Round 1</strong><em>Double points</em></div></div>
    </div>
  );
}
