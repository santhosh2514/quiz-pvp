import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import type { MatchView, PlayerView } from "../../shared/protocol";
import { QUESTION_MS, ROUNDS, SPLASH_MS } from "../../shared/rules";
import { Icon } from "../art";
import { Avatar, Portrait } from "../avatars";
import { burst, useCount } from "../fx";
import { go, Link, Message, useShared, useSocket } from "../lib";
import { matchPosters, ownScenes, type PosterName, preload, Scene, theme } from "../posters";
import { buzz, sfx } from "../sound";
import { MuteButton, Pips } from "../ui";
import { Results } from "./Results";
import { Room } from "./Room";

export type LiveView = MatchView & { deadline: number };

export function Match({ id }: { id: string }) {
  const [view, setView] = useState<LiveView | null>(null);
  const [picked, setPicked] = useState<{ round: number; pick: number } | null>(null);
  const topicId = view?.topicId;
  const posters = useMemo(() => (topicId ? matchPosters(id, topicId, ROUNDS) : []), [id, topicId]);
  useEffect(() => { if (topicId) preload(topicId); }, [topicId]);
  const { online, ended, send } = useSocket(`/ws/match/${id}`, (m) => {
    if (m.type === "state") setView({ ...m.state, deadline: performance.now() + m.state.remainingMs });
    if (m.type === "matched") { sfx.matched(); go(`/m/${m.matchId}`, true); }
  });
  const splash = useSplash(view);

  if (view?.phase === "finished") return <Results view={view} online={online} rematch={() => send({ type: "rematch" })} />;
  if (ended) return <Message title="This match isn't available" poster="couple"><p>{ended}</p><Link to="/" className="button">Back to topics</Link></Message>;
  if (!view) return <main className="curtain" aria-label="Loading" />;
  if (view.phase === "expired") {
    return <Message title="Nobody joined in time" poster="couple"><p>Challenges stay open for 10 minutes.</p>
      <button className="button" onClick={() => go(`/c/new-${view.topicId}`, true)}>Make a new link</button><Link to="/" className="text-link">Back to topics</Link></Message>;
  }
  if (view.phase === "abandoned") {
    return <Message title="Match called off" poster="couple"><p>Both players left, so nobody earned any points.</p><Link to={`/t/${view.topicId}`} className="button">Play again</Link></Message>;
  }
  if (view.phase === "waiting" && !view.players[1 - view.you]) return <Room view={view} />;
  const coming = view.phase === "reveal" ? view.round + 1 : view.round;
  return (
    <>
      {view.phase === "waiting" || view.phase === "intro" ? <Versus view={view} /> : (
        <Round key={view.round} view={view} poster={posters[view.round]} online={online} picked={picked?.round === view.round ? picked.pick : view.yourPick}
          choose={(pick) => { sfx.pick(); buzz(18); setPicked({ round: view.round, pick }); send({ type: "answer", round: view.round, pick }); }} />
      )}
      {splash && <Splash round={coming} poster={posters[coming]} />}
    </>
  );
}

/** The next round's title card covers the last moments of the intro and of every reveal but the final one. */
function useSplash(view: LiveView | null) {
  const [on, setOn] = useState(false);
  const phase = view?.phase;
  const wanted = phase === "intro" || (phase === "reveal" && view!.round < ROUNDS - 1);
  const deadline = view?.deadline ?? 0;
  useEffect(() => {
    setOn(false);
    if (!wanted) return;
    const timer = setTimeout(() => setOn(true), Math.max(0, deadline - SPLASH_MS - performance.now()));
    return () => clearTimeout(timer);
  }, [wanted, phase, view?.round]); // eslint-disable-line -- the deadline moves by a few ms on every message
  return on && wanted;
}

export function useSecondsLeft(deadline: number) {
  const left = () => Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    setSeconds(left());
    const timer = setInterval(() => setSeconds(left()), 100);
    return () => clearInterval(timer);
  }, [deadline]);
  return seconds;
}

function Splash({ round, poster }: { round: number; poster: PosterName }) {
  const last = round === ROUNDS - 1;
  useEffect(() => { if (last) sfx.final(); else sfx.round(); buzz(last ? [30, 40, 30, 40, 60] : 25); }, [last]);
  return (
    <div className={`splash ${last ? "last" : ""}`} style={theme(poster)}>
      <Scene name={poster} live />
      <div><strong>{last ? "Bonus question" : `Round ${round + 1}`}</strong>{last && <em>Double points</em>}</div>
    </div>
  );
}

function Versus({ view }: { view: MatchView }) {
  const { topics } = useShared();
  const ready = view.phase === "intro";
  useEffect(() => {
    if (!ready) return;
    sfx.roll();
    const timer = setTimeout(() => { sfx.slam(); buzz(60); }, 720);
    return () => clearTimeout(timer);
  }, [ready]);
  const scenes = ownScenes(view.topicId);
  const side = (p: PlayerView, className: "me" | "them") => (
    <section className={className}>
      <Portrait n={p.avatar} bot={p.bot} scene={scenes?.[className === "me" ? 0 : 1]} />
      <div className="name"><h2>{p.nickname}</h2><p>{p.bot ? "Bot" : <>Level {p.level}<span>{p.title}</span></>}</p></div>
    </section>
  );
  return (
    <main className="versus">
      {side(view.players[1 - view.you]!, "them")}{side(view.players[view.you]!, "me")}
      <div className="clash" aria-hidden>{ready && <strong>VS</strong>}</div>
      <p className="billing">{ready ? topics.find((t) => t.id === view.topicId)?.name : "Waiting for both players…"}</p>
    </main>
  );
}

/** Cheers grow with the run of right answers. */
const CHEERS = ["Super!", "Mass!", "On fire!", "Next level!", "Blockbuster!"];

function Round({ view, poster, picked, online, choose }: { view: LiveView; poster: PosterName; picked: number | null; online: boolean; choose: (pick: number) => void }) {
  const { you, phase, correct } = view;
  const them = 1 - you;
  const me = view.players[you]!;
  const rival = view.players[them]!;
  const question = view.question!;
  const open = phase === "question";
  const last = view.round === ROUNDS - 1;
  const seconds = useSecondsLeft(view.deadline);
  const settled = correct !== null;
  const right = settled && picked === correct;
  const missed = phase === "reveal" && picked === null;
  const streak = view.marks[you].length - 1 - view.marks[you].lastIndexOf(false);
  const answers = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);

  // ---- One sound and one physical response for every beat ----
  useEffect(() => { if (open) sfx.go(); }, []); // eslint-disable-line
  useEffect(() => {
    if (!settled || picked === null) return;
    if (right) { sfx.correct(streak); buzz([20, 40, 35]); burst(answers.current!.children[picked], 22 + streak * 8); }
    else { sfx.wrong(); buzz(130); }
  }, [settled]); // eslint-disable-line
  useEffect(() => { if (missed) { sfx.timeout(); buzz(90); } }, [missed]);
  useEffect(() => { if (open && view.opponentAnswered) sfx.rival(); }, [view.opponentAnswered]); // eslint-disable-line
  const ticking = open && picked === null && seconds <= 3 && seconds > 0;
  useEffect(() => { if (ticking) { sfx.tick(); buzz(12); } }, [ticking, seconds]);

  const canAnswer = open && picked === null && online;
  useEffect(() => {
    if (!canAnswer) return;
    const press = (e: KeyboardEvent) => { const i = "1234".indexOf(e.key); if (e.key.length === 1 && i >= 0 && !e.repeat && !document.querySelector("dialog[open]")) choose(i); };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [canAnswer]); // eslint-disable-line

  const lead = view.scores[you] - view.scores[them];
  const status = !online ? "Reconnecting…" : !rival.connected ? `${rival.nickname} lost connection` : open && view.opponentAnswered && picked === null ? `${rival.nickname} has answered` : open && picked !== null ? `Waiting for ${rival.nickname}…` : phase === "reveal" && !missed && !right ? `It was ${question.options[correct!]}` : "\u00a0";

  return (
    <main className={`duel ${ticking ? "hurry" : ""} ${settled && !right && picked !== null ? "hurt" : ""}`} style={theme(poster)}>
      <Scene name={poster} live />
      <header>
        <Plate p={me} score={view.scores[you]} gain={view.gains[you]} marks={view.marks[you]} ahead={lead > 0} mood={settled ? (right ? "happy" : "sad") : "idle"} side="me" />
        <Timer view={view} seconds={seconds} />
        <Plate p={rival} score={view.scores[them]} gain={view.gains[them]} marks={view.marks[them]} ahead={lead < 0} mood="idle" side="them" />
        <div className="tug" role="img" aria-label={lead === 0 ? "Level scores" : lead > 0 ? `You lead by ${lead}` : `${rival.nickname} leads by ${-lead}`}><i style={{ "--share": 0.5 + Math.max(-0.42, Math.min(0.42, lead / 130)) } as CSSProperties} /></div>
      </header>
      <div className="stage" aria-hidden>
        {right && <p className="cheer good"><strong>{CHEERS[Math.min(streak, 5) - 1]}</strong><span>+{view.gains[you]}</span>{streak > 1 && <em><Icon name="flame" />{streak} in a row</em>}</p>}
        {settled && !right && picked !== null && <p className="cheer bad"><strong>Oh no!</strong></p>}
        {missed && <p className="cheer bad"><strong>Time's up!</strong></p>}
      </div>
      <section className="question">
        <p className="tag-line">{last || question.bonus ? <b className="double">{question.bonus ? "Bonus question, double points" : "Final question, double points"}</b> : `Question ${view.round + 1} of ${ROUNDS}`}</p>
        <h1 className={question.text.length > 110 ? "longest" : question.text.length > 64 ? "long" : ""}>{question.text}</h1>
      </section>
      <div className="answers" ref={answers}>
        {question.options.map((option, i) => {
          const good = correct === i;
          const bad = settled && !good && picked === i;
          const state = good ? "good" : bad ? "bad" : picked === i ? "picked" : settled ? "faded" : "";
          return (
            <button key={i} data-quiet className={state} disabled={!canAnswer} onClick={() => choose(i)} style={{ "--i": i } as CSSProperties}>
              <span className="key">{good ? <Icon name="check" /> : bad ? <Icon name="cross" /> : "ABCD"[i]}</span>
              <span className="option">{option}{good && <span className="hidden"> (correct answer)</span>}</span>
              <span className="picks">{picked === i && <Avatar n={me.avatar} />}{view.opponentPick === i && <Avatar n={rival.avatar} bot={rival.bot} />}</span>
            </button>
          );
        })}
      </div>
      <footer><button className="round-button" aria-label="Leave match" onClick={() => setLeaving(true)}><Icon name="cross" /></button><p aria-live="polite">{status}</p><MuteButton /></footer>
      {leaving && <Leave stay={() => setLeaving(false)} topicId={view.topicId} />}
    </main>
  );
}

function Plate({ p, score, gain, marks, ahead, mood, side }: { p: PlayerView; score: number; gain: number | null; marks: boolean[]; ahead: boolean; mood: "happy" | "sad" | "idle"; side: string }) {
  const shown = useCount(score, { length: 600, onStep: sfx.count });
  return (
    <div className={`plate ${side} ${p.connected ? "" : "away"}`}>
      <span className="face">{ahead && <Icon name="crown" />}<Avatar n={p.avatar} bot={p.bot} mood={mood} /></span>
      <span className="who">{p.nickname}</span>
      <b key={gain ? "up" : ""} className={gain ? "up" : ""}>{shown}</b>
      <Pips marks={marks} />
    </div>
  );
}

function Timer({ view, seconds }: { view: LiveView; seconds: number }) {
  const open = view.phase === "question";
  return (
    <div className="timer" role="timer" aria-label={`${open ? seconds : 0} seconds left`}>
      <svg viewBox="0 0 64 64" aria-hidden><circle cx="32" cy="32" r="27" /><circle key={view.phase} cx="32" cy="32" r="27" pathLength="1"
        style={open ? { animationDuration: `${QUESTION_MS}ms`, animationDelay: `${view.deadline - performance.now() - QUESTION_MS}ms` } : { animation: "none", strokeDashoffset: 1 }} /></svg>
      <b key={seconds}>{open ? seconds : ""}</b>
    </div>
  );
}

function Leave({ stay, topicId }: { stay: () => void; topicId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current!.showModal(); }, []);
  return (
    <dialog ref={dialog} onClose={stay}>
      <h2>Leave this match?</h2><p>It carries on without you. Anything you don't answer scores nothing.</p>
      <button className="button" onClick={() => dialog.current!.close()}>Keep playing</button>
      <button className="button plain" onClick={() => go(`/t/${topicId}`, true)}>Leave</button>
    </dialog>
  );
}

