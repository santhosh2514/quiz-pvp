import { type CSSProperties, useEffect, useState } from "react";
import type { Board, ProfileData } from "../../shared/protocol";
import { APP_NAME, levelFor, titleFor } from "../../shared/rules";
import { Emblem, Icon } from "../art";
import { Avatar } from "../avatars";
import { calm } from "../fx";
import { api, go, Link, Message, Notice, Print, useLoad, useShared } from "../lib";
import { CAST, Scene, theme, topicPoster } from "../posters";
import { LevelBar, MuteButton, Nav, NextPoster, totalXp } from "../ui";

const LINES: Record<string, string> = { movies: "First day, first show", music: "From gaana to melody", cricket: "Last ball, six to win", random: "Shuffle the deck" };
const FOCUS = "movies"; // The topic the front page is built around.

/** Opens a room and goes to it. A new visitor picks a player first. */
function useChallenge(topicId: string) {
  const { me } = useShared();
  const [error, setError] = useState("");
  const challenge = async () => {
    if (!me.user) return go(`/c/new-${topicId}`);
    try { go(`/c/${(await api<{ id: string }>("/challenges", { body: { topic: topicId } })).id}`); }
    catch (e) { setError((e as Error).message); }
  };
  return { challenge, error };
}

export function Home() {
  const { me, topics } = useShared();
  const main = topics.find((t) => t.id === FOCUS) ?? topics[0];
  const { challenge, error } = useChallenge(main.id);
  return (
    <>
      <header className="top">
        <strong className="logo">{APP_NAME}</strong>
        {me.user ? <Player /> : <MuteButton />}
      </header>
      <main className="home">
        <section className="premiere">
          <Showreel />
          <div>
            <p className="kicker">Now showing</p>
            <h1>{main.name}</h1>
            <p>Seven questions, ten seconds each. Think you know Kollywood better?</p>
            <button className="button big" disabled={!main.ready} onClick={() => go(`/play/${main.id}`)}><Icon name="bolt" />{main.ready ? "Play now" : "Coming soon"}</button>
            <div className="also"><button className="button glass" disabled={!main.ready} onClick={challenge}><Icon name="share" />Challenge a friend</button><Link to={`/ranks/${main.id}`} className="button glass" aria-label={`${main.name} leaderboard`}><Icon name="cup" /></Link></div>
            {error && <Notice>{error}</Notice>}
          </div>
        </section>
        <div className="side">
          <section className="others">
            <h2>More to play</h2>
            {topics.filter((t) => t !== main).map((t, i) => (
              <Link key={t.id} to={`/t/${t.id}`} className={`other ${t.ready ? "" : "soon"}`} style={{ "--i": i } as CSSProperties}>
                <span className="cover" style={{ viewTransitionName: `poster-${t.id}` }}><Scene name={topicPoster(t.id)} /></span>
                <span><b>{t.name}</b><small>{t.ready ? LINES[t.id] : "Coming soon"}</small></span><Emblem id={t.id} />
              </Link>
            ))}
          </section>
          {me.user && <Progress focus={main.id} />}
        </div>
        <div className="reel" aria-hidden><div>{[...CAST, ...CAST].map((name, i) => <Scene key={i} name={name} />)}</div></div>
        <div className="foot"><Link to="/privacy" className="text-link">Privacy</Link></div>
      </main>
      <Nav here="play" />
    </>
  );
}

/** The cast take turns filling the front page. */
function Showreel() {
  const [turn, setTurn] = useState(() => Math.floor(Math.random() * CAST.length));
  const [earlier, setEarlier] = useState<number | null>(null);
  useEffect(() => {
    if (calm()) return;
    const timer = setInterval(() => { if (!document.hidden) setTurn((t) => { setEarlier(t); return t + 1; }); }, 4_800);
    return () => clearInterval(timer);
  }, []);
  const shown = [...new Set([earlier, turn])].filter((t) => t !== null);
  return <div className="showreel">{shown.map((t) => <Scene key={t} name={CAST[t % CAST.length]} live className={t === turn && earlier !== null ? "entering" : ""} />)}</div>;
}

function Player() {
  const { me } = useShared();
  const { data } = useLoad<ProfileData>("/profile");
  return (
    <Link to="/me" className="player">
      {!!data?.streak.days && <span className={`streak ${data.streak.today ? "" : "cold"}`} title={data.streak.today ? "Days in a row" : "Play today to keep your streak"}><Icon name="flame" />{data.streak.days}</span>}
      <span>{me.user!.nickname}</span><Avatar n={me.user!.avatar} />
    </Link>
  );
}

function Progress({ focus }: { focus: string }) {
  const { data } = useLoad<ProfileData>("/profile");
  const { data: board } = useLoad<Board>("/leaderboard/overall");
  if (!data) return <div className="progress" />;
  const { days, today, wins } = data.streak;
  return (
    <div className="progress">
      <Link to={`/t/${focus}`} className="standing"><LevelBar topicId={focus} xp={data.xp.find((x) => x.topic_id === focus)?.xp ?? 0} /></Link>
      <NextPoster xp={totalXp(data.xp)} />
      {(days > 0 || wins > 1 || board?.me) && (
        <p className="facts">
          {days > 0 && <span><Icon name="flame" />{today ? `${days} day streak` : `Play today to keep your ${days} day streak`}</span>}
          {wins > 1 && <span><Icon name="bolt" />{wins} wins in a row</span>}
          {board?.me && <span><Icon name="cup" />#{board.me.rank} this week</span>}
        </p>
      )}
    </div>
  );
}

export function Topic({ id }: { id: string }) {
  const { me, topics } = useShared();
  const topic = topics.find((t) => t.id === id);
  const { challenge, error } = useChallenge(id);
  if (!topic) return <Message title="We don't have that topic"><Link to="/" className="button">See all topics</Link></Message>;
  return (
    <main className="topic" style={theme(topicPoster(id))}>
      <Link to="/" className="round-button back" aria-label="Back to topics"><Icon name="back" /></Link>
      <div className="art" style={{ viewTransitionName: `poster-${id}` } as CSSProperties}><Print name={topicPoster(id)} live /></div>
      <section>
        <Emblem id={id} />
        <h1>{topic.name}</h1>
        <p className="line">{LINES[id]}</p>
        {me.user ? <TopicLevel id={id} /> : <p className="line">You start as a {titleFor(id, 1)}. Win to climb.</p>}
        {topic.ready ? (
          <div className="stack">
            <button className="button big" onClick={() => go(`/play/${id}`)}><Icon name="bolt" />Play now</button>
            <button className="button plain" onClick={challenge}><Icon name="share" />Challenge a friend</button>
            <Link to={`/ranks/${id === "random" ? "overall" : id}`} className="text-link">This week's leaderboard</Link>
          </div>
        ) : <p>We're still writing questions for this topic.</p>}
        {error && <Notice>{error}</Notice>}
      </section>
    </main>
  );
}

function TopicLevel({ id }: { id: string }) {
  const { data } = useLoad<ProfileData>("/profile");
  if (!data) return <div className="level" />;
  const xp = data.xp.find((x) => x.topic_id === id)?.xp ?? 0;
  return <LevelBar key={levelFor(xp)} topicId={id} xp={xp} from={0} delay={250} />;
}
