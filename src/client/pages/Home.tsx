import { type CSSProperties, useEffect, useState } from "react";
import type { Board, ProfileData, TopicInfo } from "../../shared/protocol";
import { APP_NAME, levelFor, titleFor } from "../../shared/rules";
import { Emblem, Icon } from "../art";
import { Avatar } from "../avatars";
import { calm } from "../fx";
import { api, go, Link, Message, Notice, Print, useLoad, useShared } from "../lib";
import { CAST, Scene, theme, topicPoster } from "../posters";
import { LevelBar, MuteButton, Nav, NextPoster, totalXp } from "../ui";

const CATEGORIES = [
  { id: "movies", name: "Movies", line: "Mix, then pick a film" },
  { id: "music", name: "Music", line: "Songs, albums and composers" },
  { id: "cricket", name: "Cricket", line: "Last ball, six to win" },
] as const;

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
  const movies = topics.filter((t) => t.category === "movies");
  const readyMovies = movies.filter((t) => t.ready).length;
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
            <h1>{APP_NAME}</h1>
            <p>Seven questions, ten seconds each. Pick Movies or Music, then a pack.</p>
            <button className="button big" onClick={() => go("/g/movies")}><Icon name="bolt" />Play Movies</button>
            <div className="also">
              <button className="button glass" onClick={() => go("/g/music")}><Icon name="bolt" />Play Music</button>
              <Link to="/ranks/overall" className="button glass" aria-label="Overall leaderboard"><Icon name="cup" /></Link>
            </div>
          </div>
        </section>
        <div className="side">
          <section className="others">
            <h2>Pick a shelf</h2>
            {CATEGORIES.map((c, i) => {
              const packs = topics.filter((t) => t.category === c.id);
              const ready = packs.some((t) => t.ready);
              return (
                <Link key={c.id} to={`/g/${c.id}`} className={`other ${ready ? "" : "soon"}`} style={{ "--i": i } as CSSProperties}>
                  <span className="cover" style={{ viewTransitionName: `poster-${c.id}` }}><Scene name={topicPoster(c.id)} /></span>
                  <span><b>{c.name}</b><small>{ready ? `${packs.filter((t) => t.ready).length} pack${packs.filter((t) => t.ready).length === 1 ? "" : "s"} ready · ${c.line}` : "Coming soon"}</small></span>
                  <Emblem id={c.id} />
                </Link>
              );
            })}
            {!readyMovies && movies.length > 0 && <Notice>Movies packs need 7 approved questions before they open.</Notice>}
          </section>
          {me.user && <Progress />}
        </div>
        <div className="reel" aria-hidden><div>{[...CAST, ...CAST].map((name, i) => <Scene key={i} name={name} />)}</div></div>
        <div className="foot"><Link to="/privacy" className="text-link">Privacy</Link></div>
      </main>
      <Nav here="play" />
    </>
  );
}

export function Category({ id }: { id: string }) {
  const { topics } = useShared();
  const category = CATEGORIES.find((c) => c.id === id);
  const packs = topics.filter((t) => t.category === id);
  if (!category) return <Message title="We don't have that shelf"><Link to="/" className="button">See all topics</Link></Message>;
  return (
    <>
      <header className="top">
        <Link to="/" className="round-button" aria-label="Back to shelves"><Icon name="back" /></Link>
        <strong className="logo">{category.name}</strong>
        <MuteButton />
      </header>
      <main className="page packs">
        <div>
          <h1>Pick a pack</h1>
          <p className="quiet">{category.line}. Each match shuffles 7 questions, and the last one is a bonus.</p>
        </div>
        <section className="others">
          {packs.map((t, i) => <Pack key={t.id} topic={t} i={i} />)}
        </section>
      </main>
      <Nav here="play" />
    </>
  );
}

function Pack({ topic, i }: { topic: TopicInfo; i: number }) {
  return (
    <Link to={`/t/${topic.id}`} className={`other ${topic.ready ? "" : "soon"}`} style={{ "--i": i } as CSSProperties}>
      <span className="cover" style={{ viewTransitionName: `poster-${topic.id}` }}><Scene name={topicPoster(topic.id)} /></span>
      <span><b>{topic.name}</b><small>{topic.ready ? topic.blurb : "Coming soon"}</small></span>
      <Emblem id={topic.category} />
    </Link>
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

function Progress() {
  const { data } = useLoad<ProfileData>("/profile");
  const { data: board } = useLoad<Board>("/leaderboard/overall");
  if (!data) return <div className="progress" />;
  const { days, today, wins } = data.streak;
  const focus = "movies-mix";
  return (
    <div className="progress">
      <Link to={`/t/${focus}`} className="standing"><LevelBar topicId={focus} category="movies" xp={data.xp.find((x) => x.topic_id === focus)?.xp ?? 0} /></Link>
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
      <Link to={`/g/${topic.category}`} className="round-button back" aria-label="Back to packs"><Icon name="back" /></Link>
      <div className="art" style={{ viewTransitionName: `poster-${id}` } as CSSProperties}><Print name={topicPoster(id)} live /></div>
      <section>
        <Emblem id={topic.category} />
        <h1>{topic.name}</h1>
        <p className="line">{topic.blurb}</p>
        {me.user ? <TopicLevel id={id} category={topic.category} /> : <p className="line">You start as a {titleFor(id, 1, topic.category)}. Win to climb.</p>}
        {topic.ready ? (
          <div className="stack">
            <button className="button big" onClick={() => go(`/play/${id}`)}><Icon name="bolt" />Play now</button>
            <button className="button plain" onClick={challenge}><Icon name="share" />Challenge a friend</button>
            <Link to={`/ranks/${id}`} className="text-link">This week's leaderboard</Link>
          </div>
        ) : <p>We're still writing questions for this topic.</p>}
        {error && <Notice>{error}</Notice>}
      </section>
    </main>
  );
}

function TopicLevel({ id, category }: { id: string; category: string }) {
  const { data } = useLoad<ProfileData>("/profile");
  if (!data) return <div className="level" />;
  const xp = data.xp.find((x) => x.topic_id === id)?.xp ?? 0;
  return <LevelBar key={levelFor(xp)} topicId={id} category={category} xp={xp} from={0} delay={250} />;
}
