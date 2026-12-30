import { useEffect, useRef, useState } from "react";
import { BOT_AFTER_MS, BOT_OFFER_MS } from "../../shared/rules";
import { Icon } from "../art";
import { Avatar } from "../avatars";
import { go, Link, Message, useShared, useSocket } from "../lib";
import { Scene, theme, topicPoster } from "../posters";
import { Rehearsal } from "../Rehearsal";
import { buzz, sfx } from "../sound";
import { clock, MuteButton, randomAvatar, useElapsed } from "../ui";

const TIPS = ["Answer right away and it's worth 20 points. Wait it out and it's worth 10.", "The last question is a bonus and counts double. No lead is safe.", "Challenge a friend from any pack and send them the link.", "Beat real players for full leaderboard points. Bots give a quarter.", "Your posters unlock as you earn XP, in any pack."];

export function Queue({ topicId }: { topicId: string }) {
  const { me, topics } = useShared();
  const topic = topics.find((t) => t.id === topicId);
  const { ended, online, send } = useSocket(`/ws/queue/${topicId}`, (m) => {
    if (m.type === "matched") { sfx.matched(); buzz([40, 50, 90]); go(`/m/${m.matchId}`, true); }
  });
  const seconds = useElapsed();
  const [asked, setAsked] = useState(false);
  const [face, setFace] = useState(randomAvatar);
  const offered = seconds * 1000 >= BOT_OFFER_MS;
  const late = seconds * 1000 >= BOT_AFTER_MS - 2_000;
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => { const spin = setInterval(() => setFace(randomAvatar()), 420); return () => clearInterval(spin); }, []);
  useEffect(() => { if (seconds % 3 === 0 && !offered) sfx.sonar(); }, [seconds, offered]);
  useEffect(() => { if (offered) { sfx.offer(); buzz([25, 40, 25]); button.current?.focus({ preventScroll: true }); } }, [offered]);

  if (!topic || ended) return <Message title="No match this time" poster="couple"><p>{ended ?? "We don't have that topic."}</p><Link to="/" className="button">Back to topics</Link></Message>;
  const tip = Math.floor(seconds / 6) % TIPS.length;
  return (
    <main className="queue" style={theme(topicPoster(topicId))}>
      <Rehearsal poster={topicPoster(topicId)} topicId={topicId} />
      <Scene name={topicPoster(topicId)} live />
      <header><button className="round-button" aria-label="Stop searching" onClick={() => go(`/t/${topicId}`, true)}><Icon name="cross" /></button><p>{topic.name}</p><MuteButton /></header>
      <section>
        <div className="pairing" aria-hidden>
          <div className="slot"><Avatar n={me.user!.avatar} mood="happy" /><span>{me.user!.nickname}</span></div>
          <strong>VS</strong>
          <div className="slot seeking"><i /><i /><div key={face}><Avatar n={face} /></div><span>???</span></div>
        </div>
        <h1 aria-live="polite">{!online && seconds > 2 ? "Reconnecting…" : asked || late ? "Calling in a bot…" : "Finding an opponent…"}</h1>
        <div className="wait"><i style={{ scale: `${Math.min(1, (seconds * 1000) / BOT_AFTER_MS)} 1` }} /></div>
        <p className="clock">{clock(seconds)}</p>
        {offered && !asked && !late ? (
          <div className="offer">
            <Avatar n={0} bot mood="happy" />
            <div><b>Nobody's free yet</b><span>Play a bot now, or keep looking.</span></div>
            <button ref={button} className="button" disabled={!online} onClick={() => { setAsked(true); send({ type: "bot" }); }}><Icon name="bolt" />Play a bot now</button>
          </div>
        ) : <p className="tip" key={tip}>{TIPS[tip]}</p>}
      </section>
    </main>
  );
}
