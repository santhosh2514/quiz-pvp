import { useEffect, useState } from "react";
import type { MatchView, PlayerView } from "../../shared/protocol";
import { QUESTION_MS, ROUNDS } from "../../shared/rules";
import { Avatar, go, Link, Message, TopicIcon, useShared, useSocket } from "../lib";
import { Results } from "./Results";

const MAX_SCORE = 160;

export function Match({ id }: { id: string }) {
  const [view, setView] = useState<(MatchView & { deadline: number }) | null>(null);
  const [picked, setPicked] = useState<{ round: number; pick: number } | null>(null);
  const { online, ended, send } = useSocket(`/ws/match/${id}`, (m) => {
    if (m.type === "state") setView({ ...m.state, deadline: performance.now() + m.state.remainingMs });
    if (m.type === "matched") go(`/m/${m.matchId}`, true);
  });

  if (view?.phase === "finished") return <Results view={view} online={online} rematch={() => send({ type: "rematch" })} />;
  if (ended) return <Message title="This match isn't available"><p>{ended}</p><Link to="/" className="button">Back to topics</Link></Message>;
  if (!view) return null;
  if (view.phase === "expired") {
    return <Message title="Nobody joined in time"><p>Challenges stay open for 10 minutes.</p>
      <button className="button" onClick={() => go(`/c/new-${view.topicId}`, true)}>Make a new link</button><Link to="/" className="text-link">Back to topics</Link></Message>;
  }
  if (view.phase === "abandoned") {
    return <Message title="Match called off"><p>Both players left, so nobody earned any points.</p><Link to={`/t/${view.topicId}`} className="button">Play again</Link></Message>;
  }
  if (view.phase === "waiting") return view.players[1 - view.you] ? <Joining view={view} /> : <Room view={view} />;
  if (view.phase === "intro") return <Versus view={view} />;
  return (
    <Round view={view} online={online} picked={picked?.round === view.round ? picked.pick : view.yourPick}
      choose={(pick) => { setPicked({ round: view.round, pick }); send({ type: "answer", round: view.round, pick }); }} />
  );
}

function useSecondsLeft(deadline: number) {
  const left = () => Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    setSeconds(left());
    const timer = setInterval(() => setSeconds(left()), 100);
    return () => clearInterval(timer);
  }, [deadline]);
  return seconds;
}

function Room({ view }: { view: MatchView & { deadline: number } }) {
  const { topics } = useShared();
  const [copied, setCopied] = useState(false);
  const seconds = useSecondsLeft(view.deadline);
  const link = `${location.origin}/c/${view.id}`;
  const topic = topics.find((t) => t.id === view.topicId)?.name;
  async function share() {
    if (navigator.share) return navigator.share({ text: `I challenge you to ${topic}. Join within 10 minutes!`, url: link }).catch(() => {});
    await navigator.clipboard.writeText(link);
    setCopied(true);
  }
  return (
    <main className={`searching topic-${view.topicId}`}>
      <p className="eyebrow">{topic} challenge</p>
      <TopicIcon id={view.topicId} />
      <h1>Send this link to a friend</h1>
      <input className="share-link" readOnly value={link} aria-label="Challenge link" onFocus={(e) => e.target.select()} />
      <button className="button big" onClick={share}>{copied ? "Copied" : "Share link"}</button>
      <p>Stay on this screen. The match starts when they join.</p>
      <p className="clock">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</p>
      <Link to={`/t/${view.topicId}`} className="text-link">Cancel</Link>
    </main>
  );
}

const Joining = ({ view }: { view: MatchView }) => (
  <main className={`searching topic-${view.topicId}`}><h1>Waiting for {view.players[1 - view.you]!.nickname}…</h1></main>
);

function Versus({ view }: { view: MatchView }) {
  const side = (p: PlayerView, className: string) => (
    <section className={className}>
      <Avatar n={p.avatar} bot={p.bot} /><h2>{p.nickname}</h2>
      <p>{p.bot ? "Bot" : `Level ${p.level}, ${p.title}`}</p>
    </section>
  );
  return <main className={`versus topic-${view.topicId}`}>{side(view.players[1 - view.you]!, "them")}<strong>VS</strong>{side(view.players[view.you]!, "me")}</main>;
}

function Round({ view, picked, online, choose }: {
  view: MatchView & { deadline: number }; picked: number | null; online: boolean; choose: (pick: number) => void;
}) {
  const me = view.players[view.you]!;
  const them = view.players[1 - view.you]!;
  const question = view.question!;
  const open = view.phase === "question";
  const seconds = useSecondsLeft(view.deadline);
  const last = view.round === ROUNDS - 1;
  const score = (p: PlayerView, points: number, side: string) => (
    <div className={side}><Avatar n={p.avatar} bot={p.bot} /><div><span>{p.nickname}</span><b>{points}</b></div></div>
  );
  const bar = (points: number, side: string) => <div className={`bar ${side}`} aria-hidden><i style={{ height: `${(points / MAX_SCORE) * 100}%` }} /></div>;

  return (
    <main className={`round topic-${view.topicId}`}>
      <header>
        {score(me, view.scores[view.you], "me")}
        <div className={`timer ${open && seconds <= 3 ? "hurry" : ""}`} role="timer" aria-label={`${open ? seconds : 0} seconds left`}>
          <svg viewBox="0 0 64 64" aria-hidden><circle cx="32" cy="32" r="28" /><circle key={`${view.round}${view.phase}`} cx="32" cy="32" r="28" pathLength="1"
            style={open ? { animationDuration: `${QUESTION_MS}ms`, animationDelay: `${view.remainingMs - QUESTION_MS}ms` } : { animation: "none", strokeDashoffset: 1 }} /></svg>
          <b>{open ? seconds : ""}</b>
        </div>
        {score(them, view.scores[1 - view.you], "them")}
      </header>
      {bar(view.scores[view.you], "left")}{bar(view.scores[1 - view.you], "right")}
      <p className="status" aria-live="polite">
        {!online ? "Reconnecting…" : !them.connected ? `${them.nickname} lost connection` : last ? "Final question, double points" : `Question ${view.round + 1} of ${ROUNDS}`}
      </p>
      <h1 key={view.round} className={question.text.length > 90 ? "long" : ""}>{question.text}</h1>
      <div className="answers" key={`a${view.round}`}>
        {question.options.map((option, i) => {
          const right = view.correct === i;
          const wrong = view.correct !== null && !right && picked === i;
          const state = right ? "right" : wrong ? "wrong" : picked === i ? "picked" : view.correct !== null ? "faded" : "";
          return (
            <button key={i} className={state} disabled={!open || picked !== null || !online} onClick={() => choose(i)}>
              <span className="mark">{picked === i && <Avatar n={me.avatar} />}</span>
              <span>{option}{right && <em aria-label="Correct"> ✓</em>}{wrong && <em aria-label="Wrong"> ✕</em>}</span>
              <span className="mark">{view.opponentPick === i && <Avatar n={them.avatar} bot={them.bot} />}</span>
            </button>
          );
        })}
      </div>
      <p className="status">{open && view.opponentAnswered ? `${them.nickname} has answered` : open && picked !== null ? `Waiting for ${them.nickname}` : "\u00a0"}</p>
    </main>
  );
}
