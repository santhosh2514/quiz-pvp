import { useEffect, useRef, useState } from "react";
import type { MatchView, ProfileData, ReviewItem } from "../../shared/protocol";
import { levelFor, titleFor } from "../../shared/rules";
import { Icon } from "../art";
import { Avatar } from "../avatars";
import { burst, celebrate, useCount } from "../fx";
import { api, go, Print, SignIn, useLoad, useShared } from "../lib";
import { COLLECTION, Scene, theme, topicPoster } from "../posters";
import { buzz, sfx } from "../sound";
import { After, LevelBar, NextPoster, Pips, totalXp } from "../ui";

const BEAT = { score: 500, crown: 1_300, reward: 1_500, unlock: 2_900 };

export function Results({ view, online, rematch }: { view: MatchView; online: boolean; rematch: () => void }) {
  const { topics } = useShared();
  const { data: profile } = useLoad<ProfileData>("/profile");
  const me = view.players[view.you]!;
  const them = view.players[1 - view.you]!;
  const mine = view.scores[view.you];
  const theirs = view.scores[1 - view.you];
  const outcome = mine > theirs ? "win" : mine < theirs ? "loss" : "draw";
  const { result } = view;
  const asked = view.rematch[view.you];
  const invited = view.rematch[1 - view.you];
  const topic = topics.find((t) => t.id === view.topicId)?.name;
  const before = result ? result.totalXp - result.xp : 0;
  const level = result ? levelFor(result.totalXp) : 0;
  const xp = profile ? totalXp(profile.xp) : null;
  const poster = result && xp !== null ? COLLECTION.find((p) => p.xp > xp - result.xp && p.xp <= xp) : undefined;

  useEffect(() => {
    if (outcome === "win") { sfx.win(); buzz([40, 60, 40, 60, 120]); celebrate(); } else if (outcome === "loss") { sfx.lose(); buzz(60); } else sfx.draw();
  }, [outcome]);
  useEffect(() => { if (invited && !asked) { sfx.offer(); buzz([30, 50, 30]); } }, [invited, asked]);

  const again = view.mode === "bot"
    ? <button className="button big" onClick={() => go(`/play/${view.topicId}`)}><Icon name="bolt" />Play again</button>
    : <button className={`button big ${invited && !asked ? "urgent" : ""}`} onClick={rematch} disabled={asked || !online || !them.connected}>
        <Icon name="bolt" />{!them.connected ? `${them.nickname} has left` : asked ? `Waiting for ${them.nickname}…` : invited ? "Accept rematch" : "Rematch"}
      </button>;

  return (
    <main className={`results ${outcome}`} style={theme(topicPoster(view.topicId))}>
      <section className="marquee">
        <Scene name={topicPoster(view.topicId)} live />
        <div className="headline">
          <h1><strong>{{ win: "Victory!", loss: "Next time!", draw: "Dead heat!" }[outcome]}</strong><span>{{ win: "You win", loss: `${them.nickname} wins`, draw: "It's a draw" }[outcome]}</span></h1>
        </div>
      </section>
      <section className="final">
        <Final name={me.nickname} avatar={<Avatar n={me.avatar} mood={outcome === "loss" ? "sad" : "happy"} />} score={mine} marks={view.marks[view.you]} crowned={outcome === "win"} />
        <Final name={them.nickname + (them.bot ? " (bot)" : "")} avatar={<Avatar n={them.avatar} bot={them.bot} mood={outcome === "win" ? "sad" : "happy"} />} score={theirs} marks={view.marks[1 - view.you]} crowned={outcome === "loss"} />
      </section>

      {result ? (
        <section className="rewards">
          <div className="earned">
            <Earned value={result.xp} label={`${topic} XP`} />
            {!result.guest && <Earned value={result.points} label="Leaderboard points" />}
            {profile && profile.streak.wins > 1 && <p className="hot"><b><Icon name="flame" />{profile.streak.wins}</b><span>Wins in a row</span></p>}
          </div>
          <LevelBar topicId={view.topicId} category={topics.find((t) => t.id === view.topicId)?.category} xp={result.totalXp} from={before} delay={BEAT.reward} />
          {xp !== null && <NextPoster xp={xp} />}
          {!result.guest && !result.points && <p className="quiet">You've reached today's leaderboard limit against {them.bot ? "bots" : them.nickname}. You still earn XP.</p>}
        </section>
      ) : <p className="quiet">We couldn't save this match, so it earned no points.</p>}
      {result?.guest && <section className="card"><h2>Get on the leaderboard</h2><p>Sign in to save your XP and earn leaderboard points from your next match.</p><SignIn next={`/t/${view.topicId}`} /></section>}
      <details className="review"><summary>See the questions</summary><ol>{view.review!.map((q) => <Reviewed key={q.id} q={q} you={view.you} them={them.nickname} />)}</ol></details>

      <div className={`dock ${view.mode === "bot" ? "single" : ""}`}>
        {again}
        <div>{view.mode !== "bot" && <button className="button plain" onClick={() => go(`/play/${view.topicId}`)}>New opponent</button>}<button className="button plain" onClick={() => go("/")}>Topics</button></div>
      </div>
      {result && (level > levelFor(before) || poster) && <After ms={BEAT.unlock}><Unlocked topicId={view.topicId} category={topics.find((t) => t.id === view.topicId)?.category} level={level > levelFor(before) ? level : 0} from={levelFor(before)} poster={poster} /></After>}
    </main>
  );
}

function Final({ name, avatar, score, marks, crowned }: { name: string; avatar: React.ReactNode; score: number; marks: boolean[]; crowned: boolean }) {
  const shown = useCount(score, { from: 0, delay: BEAT.score, length: 750, onStep: sfx.count });
  return (
    <div className={crowned ? "crowned" : ""}>
      <span className="face">{crowned && <After ms={BEAT.crown}><Icon name="crown" /></After>}{avatar}</span>
      <b>{shown}</b><span className="who">{name}</span><Pips marks={marks} />
    </div>
  );
}
function Earned({ value, label }: { value: number; label: string }) {
  return <p><b>+{useCount(value, { from: 0, delay: BEAT.reward, length: 700 })}</b><span>{label}</span></p>;
}

/** A new level, a new poster for the collection, or both at once. */
function Unlocked({ topicId, category, level, from, poster }: { topicId: string; category?: string; level: number; from: number; poster?: (typeof COLLECTION)[number] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(true);
  useEffect(() => { dialog.current?.showModal(); sfx.level(); buzz([30, 40, 30, 40, 90]); burst(dialog.current, 50); }, []);
  if (!open) return null;
  const title = titleFor(topicId, level, category);
  return (
    <dialog ref={dialog} className="unlocked" onClose={() => setOpen(false)}>
      {poster ? <Print name={poster.name} live /> : <span className="badge" aria-hidden><Icon name="crown" />{level}</span>}
      {level > 0 && <h2>Level {level}</h2>}
      {level > 0 && title !== titleFor(topicId, from, category) && <p>New title: <b>{title}</b></p>}
      {poster && <p>{level > 0 ? "You also unlocked a poster:" : "New poster unlocked:"} <b>{poster.title}</b>.</p>}
      <button className="button" onClick={() => dialog.current!.close()}>Keep going</button>
    </dialog>
  );
}

function Reviewed({ q, you, them }: { q: ReviewItem; you: 0 | 1; them: string }) {
  const [state, setState] = useState<"idle" | "open" | "sent" | "failed">("idle");
  const pick = q.picks[you];
  const theirs = q.picks[1 - you];
  async function report(reason: string) {
    try { await api(`/questions/${q.id}/report`, { body: { reason } }); setState("sent"); } catch { setState("failed"); }
  }
  return (
    <li className={pick === q.correct ? "hit" : "miss"}>
      <h3>{q.text}</h3>
      <p className="right"><Icon name="check" />{q.options[q.correct]}</p>
      {pick !== q.correct && <p className="wrong"><Icon name="cross" />{pick === null ? "You didn't answer" : `You said ${q.options[pick]}`}</p>}
      <p>{them} {theirs === q.correct ? "got it right" : theirs === null ? "didn't answer" : `said ${q.options[theirs]}`}</p>
      {state === "idle" && <button className="text-link" onClick={() => setState("open")}>Report question</button>}
      {state === "open" && <div className="reasons">{[["wrong", "Wrong answer"], ["unclear", "Unclear"], ["offensive", "Offensive"]].map(([id, label]) => <button key={id} onClick={() => report(id)}>{label}</button>)}</div>}
      {state === "sent" && <p className="quiet">Thanks, we'll check it.</p>}
      {state === "failed" && <p className="quiet">That didn't send. <button className="text-link" onClick={() => setState("open")}>Try again</button></p>}
    </li>
  );
}
