import { useState } from "react";
import { levelFor, titleFor, xpAtLevel } from "../../shared/rules";
import { APP_NAME } from "../../shared/rules";
import { api, Avatar, go, Link, Message, Notice, TopicIcon, useLoad, useShared } from "../lib";

export function Nav({ here }: { here: "play" | "ranks" | "me" }) {
  const tab = (id: typeof here, to: string, label: string) => <Link to={to} aria-current={here === id ? "page" : undefined}>{label}</Link>;
  return <nav className="tabs">{tab("play", "/", "Play")}{tab("ranks", "/ranks", "Leaderboard")}{tab("me", "/me", "Profile")}</nav>;
}

type ProfileXp = { xp: { topic_id: string; xp: number }[] };

export function Home() {
  const { me, topics } = useShared();
  return (
    <>
      <header className="top">
        <strong className="logo">{APP_NAME}</strong>
        {me.user && <Link to="/me" className="whoami">{me.user.nickname}<Avatar n={me.user.avatar} /></Link>}
      </header>
      <main className="home">
        <h1>Pick your topic</h1>
        <div className="tiles">
          {topics.map((t) => (
            <Link key={t.id} to={`/t/${t.id}`} className={`tile topic-${t.id}`}>
              <TopicIcon id={t.id} /><b>{t.name}</b>
              <span>{t.ready ? (t.id === "random" ? "A bit of everything" : "Play now") : "Coming soon"}</span>
            </Link>
          ))}
        </div>
        <p className="quiet">7 questions, 10 seconds each. Faster answers score more, and the last one counts double.</p>
      </main>
      <Nav here="play" />
    </>
  );
}

export function Topic({ id }: { id: string }) {
  const { me, topics } = useShared();
  const topic = topics.find((t) => t.id === id);
  const [error, setError] = useState("");
  if (!topic) return <Message title="We don't have that topic"><Link to="/" className="button">See all topics</Link></Message>;

  async function challenge() {
    if (!me.user) return go(`/c/new-${id}`);
    try { go(`/c/${(await api<{ id: string }>("/challenges", { body: { topic: id } })).id}`); }
    catch (e) { setError((e as Error).message); }
  }
  return (
    <main className={`topic-page topic-${id}`}>
      <Link to="/" className="back" aria-label="Back to topics">←</Link>
      <TopicIcon id={id} />
      <h1>{topic.name}</h1>
      {me.user && <Progress id={id} />}
      {topic.ready ? (
        <div className="stack">
          <button className="button big" onClick={() => go(`/play/${id}`)}>Play now</button>
          <button className="button big outline" onClick={challenge}>Challenge a friend</button>
          <Link to={`/ranks/${id === "random" ? "overall" : id}`} className="text-link">This week's leaderboard</Link>
        </div>
      ) : <p>We're still writing questions for this topic.</p>}
      {error && <Notice>{error}</Notice>}
    </main>
  );
}

function Progress({ id }: { id: string }) {
  const { data } = useLoad<ProfileXp>("/profile");
  if (!data) return <div className="progress" />;
  return <LevelBar topicId={id} xp={data.xp.find((x) => x.topic_id === id)?.xp ?? 0} />;
}

export function LevelBar({ topicId, xp }: { topicId: string; xp: number }) {
  const level = levelFor(xp);
  const from = xpAtLevel(level);
  const to = xpAtLevel(level + 1);
  return (
    <div className="progress">
      <div><b>Level {level}</b><span>{titleFor(topicId, level)}</span></div>
      <div className="meter"><i style={{ width: `${((xp - from) / (to - from)) * 100}%` }} /></div>
      <small>{to - xp} XP to level {level + 1}</small>
    </div>
  );
}
