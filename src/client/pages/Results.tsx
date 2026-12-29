import { useState } from "react";
import type { MatchView, ReviewItem } from "../../shared/protocol";
import { api, Avatar, go, Link, SignIn, useShared } from "../lib";
import { LevelBar } from "./Home";

export function Results({ view, online, rematch }: { view: MatchView; online: boolean; rematch: () => void }) {
  const { topics } = useShared();
  const me = view.players[view.you]!;
  const them = view.players[1 - view.you]!;
  const mine = view.scores[view.you];
  const theirs = view.scores[1 - view.you];
  const { result } = view;
  const asked = view.rematch[view.you];
  const invited = view.rematch[1 - view.you];
  const topic = topics.find((t) => t.id === view.topicId)?.name;

  return (
    <main className="results">
      <section className={`banner topic-${view.topicId}`}>
        <h1>{mine > theirs ? "You win!" : mine < theirs ? `${them.nickname} wins` : "It's a draw"}</h1>
        <div className="final">
          <div><Avatar n={me.avatar} /><b>{mine}</b><span>{me.nickname}</span></div>
          <div><Avatar n={them.avatar} bot={them.bot} /><b>{theirs}</b><span>{them.nickname}{them.bot && " (bot)"}</span></div>
        </div>
      </section>
      {result ? (
        <section className="earned">
          <div><b>+{result.xp}</b><span>{topic} XP</span></div>
          {!result.guest && <div><b>+{result.points}</b><span>leaderboard points</span></div>}
          <LevelBar topicId={view.topicId} xp={result.totalXp} />
          {!result.guest && !result.points && <p className="quiet">You've reached today's leaderboard limit against {them.bot ? "bots" : them.nickname}. You still earn XP.</p>}
        </section>
      ) : <p className="quiet">We couldn't save this match, so it earned no points.</p>}
      {result?.guest && <section className="card"><h2>Get on the leaderboard</h2><p>Sign in to save your XP and earn leaderboard points from your next match.</p><SignIn next={`/t/${view.topicId}`} /></section>}
      <div className="stack">
        {view.mode === "bot"
          ? <button className="button big" onClick={() => go(`/play/${view.topicId}`)}>Play again</button>
          : <button className="button big" onClick={rematch} disabled={asked || !online || !them.connected}>
              {!them.connected ? `${them.nickname} has left` : asked ? `Waiting for ${them.nickname}…` : invited ? "Accept rematch" : "Rematch"}
            </button>}
        {view.mode !== "bot" && <button className="button outline" onClick={() => go(`/play/${view.topicId}`)}>Find a new opponent</button>}
        <Link to="/" className="text-link">Back to topics</Link>
      </div>
      <h2>The questions</h2>
      <ol className="review">{view.review!.map((q) => <Reviewed key={q.id} q={q} you={view.you} them={them.nickname} />)}</ol>
    </main>
  );
}

function Reviewed({ q, you, them }: { q: ReviewItem; you: 0 | 1; them: string }) {
  const [state, setState] = useState<"idle" | "open" | "sent" | "failed">("idle");
  const pick = q.picks[you];
  const theirs = q.picks[1 - you];
  const said = (p: number | null) => (p === null ? "no answer" : q.options[p]);
  async function report(reason: string) {
    try { await api(`/questions/${q.id}/report`, { body: { reason } }); setState("sent"); } catch { setState("failed"); }
  }
  return (
    <li>
      <h3>{q.text}</h3>
      <p className="right">✓ {q.options[q.correct]}</p>
      <p className={pick === q.correct ? "" : "wrong"}>You: {pick === q.correct ? "correct" : said(pick)}</p>
      <p>{them}: {theirs === q.correct ? "correct" : said(theirs)}</p>
      {state === "idle" && <button className="text-link" onClick={() => setState("open")}>Report question</button>}
      {state === "open" && <div className="reasons">{[["wrong", "Wrong answer"], ["unclear", "Unclear"], ["offensive", "Offensive"]].map(([id, label]) => <button key={id} onClick={() => report(id)}>{label}</button>)}</div>}
      {state === "sent" && <p className="quiet">Thanks, we'll check it.</p>}
      {state === "failed" && <p className="quiet">That didn't send. <button className="text-link" onClick={() => setState("open")}>Try again</button></p>}
    </li>
  );
}
