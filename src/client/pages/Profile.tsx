import { useState } from "react";
import { api, Avatar, go, Link, Notice, SignIn, TopicIcon, useLoad, useShared } from "../lib";
import { LevelBar, Nav } from "./Home";

interface ProfileData {
  xp: { topic_id: string; xp: number }[];
  totals: { outcome: string; n: number }[];
  recent: { topic_id: string; outcome: string; score: number; their_score: number; opponent: string; bot: number }[];
}

export function Profile() {
  const { me, topics, refresh } = useShared();
  const user = me.user!;
  const { data, error } = useLoad<ProfileData>("/profile");
  const [editing, setEditing] = useState(false);
  const [problem, setProblem] = useState("");
  const count = (outcome: string) => data?.totals.find((t) => t.outcome === outcome)?.n ?? 0;
  const name = (id: string) => topics.find((t) => t.id === id)?.name ?? id;

  return (
    <>
      <main className="page profile">
        <Avatar n={user.avatar} />
        {editing ? (
          <form className="inline-form" onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api("/me", { method: "PATCH", body: { nickname: new FormData(e.currentTarget).get("nickname") } });
              await refresh(); setEditing(false); setProblem("");
            } catch (err) { setProblem((err as Error).message); }
          }}><div><input name="nickname" aria-label="Nickname" defaultValue={user.nickname} minLength={2} maxLength={16} required autoFocus /><button className="button">Save</button></div></form>
        ) : <h1>{user.nickname} <button className="text-link" onClick={() => setEditing(true)}>Edit</button></h1>}
        {problem && <Notice>{problem}</Notice>}
        {error && <Notice>{error}</Notice>}
        <div className="totals"><div><b>{count("win")}</b>Won</div><div><b>{count("draw")}</b>Drawn</div><div><b>{count("loss")}</b>Lost</div></div>
        {user.guest && <section className="card"><h2>Playing as a guest</h2><p>Sign in to keep your progress on any device and join the leaderboards.</p><SignIn next="/me" /></section>}
        <section className="levels">
          {topics.map((t) => <div key={t.id} className={`topic-${t.id}`}><TopicIcon id={t.id} /><div><h2>{t.name}</h2><LevelBar topicId={t.id} xp={data?.xp.find((x) => x.topic_id === t.id)?.xp ?? 0} /></div></div>)}
        </section>
        {!!data?.recent.length && <><h2>Recent matches</h2><ul className="recent">{data.recent.map((m, i) => (
          <li key={i}><b className={m.outcome}>{{ win: "Won", draw: "Drew", loss: "Lost" }[m.outcome]}</b><span>{m.opponent}{m.bot ? " (bot)" : ""}<small>{name(m.topic_id)}</small></span><strong>{m.score}–{m.their_score}</strong></li>
        ))}</ul></>}
        <div className="foot">
          {user.admin && <Link to="/admin" className="text-link">Admin panel</Link>}
          {!user.guest && <button className="text-link" onClick={async () => { await api("/signout", { method: "POST" }); await refresh(); go("/"); }}>Sign out</button>}
        </div>
      </main>
      <Nav here="me" />
    </>
  );
}
