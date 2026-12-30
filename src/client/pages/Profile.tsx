import { type CSSProperties, useState } from "react";
import type { ProfileData } from "../../shared/protocol";
import type { Outcome } from "../../shared/rules";
import { Emblem, Icon } from "../art";
import { Avatar } from "../avatars";
import { useCount } from "../fx";
import { api, go, Link, Notice, Print, SignIn, useLoad, useShared } from "../lib";
import { COLLECTION } from "../posters";
import { sfx } from "../sound";
import { AvatarPicker, LevelBar, Nav, Switches, totalXp } from "../ui";

export function Profile() {
  const { me, topics, refresh } = useShared();
  const user = me.user!;
  const { data, error } = useLoad<ProfileData>("/profile");
  const [editing, setEditing] = useState(false);
  const count = (outcome: Outcome) => data?.totals.find((t) => t.outcome === outcome)?.n ?? 0;
  const name = (id: string) => topics.find((t) => t.id === id)?.name ?? id;
  const xp = data ? totalXp(data.xp) : 0;

  return (
    <>
      <main className="page profile">
        {editing ? <Edit done={() => setEditing(false)} /> : (
          <section className="whoami"><Avatar n={user.avatar} mood="happy" /><div><h1>{user.nickname}</h1><button className="button plain small" onClick={() => setEditing(true)}>Edit player</button></div></section>
        )}
        {error && <Notice>{error}</Notice>}
        <div className="totals">
          <Total n={count("win")} label="Won" /><Total n={count("draw")} label="Drawn" /><Total n={count("loss")} label="Lost" /><Total n={data?.streak.days ?? 0} label="Day streak" flame />
        </div>
        {user.guest && <section className="card"><h2>Playing as a guest</h2><p>Sign in to keep your progress on any device and join the leaderboards.</p><SignIn next="/me" /></section>}

        <section><h2>Poster collection <small>{COLLECTION.filter((p) => p.xp <= xp).length} of {COLLECTION.length}</small></h2>
          <ul className="collection">
            {data && COLLECTION.map((p, i) => (
              <li key={p.name} className={p.xp <= xp ? "" : "locked"} style={{ "--i": i } as CSSProperties}><Print name={p.name}>{p.xp > xp && <span><Icon name="lock" />{p.xp.toLocaleString()} XP</span>}</Print><b>{p.xp <= xp ? p.title : "Locked"}</b></li>
            ))}
          </ul>
        </section>

        <section><h2>Levels</h2>
          <div className="levels">{topics.map((t) => <div key={t.id}><Emblem id={t.category} /><div><h3>{t.name}</h3><LevelBar topicId={t.id} category={t.category} xp={data?.xp.find((x) => x.topic_id === t.id)?.xp ?? 0} /></div></div>)}</div>
        </section>
        {!!data?.recent.length && <section><h2>Recent matches</h2><ul className="recent">{data.recent.map((m, i) => (
          <li key={i}><b className={m.outcome}>{{ win: "Won", draw: "Drew", loss: "Lost" }[m.outcome]}</b><span>{m.opponent}{m.bot ? " (bot)" : ""}<small>{name(m.topic_id)}</small></span><strong>{m.score}–{m.their_score}</strong></li>
        ))}</ul></section>}
        <section><h2>Settings</h2><Switches /></section>
        <div className="foot">
          <Link to="/privacy" className="text-link">Privacy</Link>
          {user.admin && <Link to="/admin" className="text-link">Admin panel</Link>}
          {!user.guest && <button className="text-link" onClick={async () => { await api("/signout", { method: "POST" }); await refresh(); go("/"); }}>Sign out</button>}
        </div>
      </main>
      <Nav here="me" />
    </>
  );
}

const Total = ({ n, label, flame }: { n: number; label: string; flame?: boolean }) => <div>{flame && <Icon name="flame" />}<b>{useCount(n)}</b>{label}</div>;

function Edit({ done }: { done: () => void }) {
  const { me, refresh } = useShared();
  const [avatar, setAvatar] = useState(me.user!.avatar);
  const [problem, setProblem] = useState("");
  return (
    <form className="sheet" onSubmit={async (e) => {
      e.preventDefault();
      try {
        await api("/me", { method: "PATCH", body: { nickname: new FormData(e.currentTarget).get("nickname"), avatar } });
        await refresh(); sfx.correct(1); done();
      } catch (err) { setProblem((err as Error).message); }
    }}>
      <AvatarPicker value={avatar} onChange={setAvatar} />
      <input name="nickname" aria-label="Nickname" defaultValue={me.user!.nickname} minLength={2} maxLength={16} required />
      {problem && <Notice>{problem}</Notice>}
      <div className="pair-buttons"><button type="button" className="button plain" onClick={done}>Cancel</button><button className="button">Save</button></div>
    </form>
  );
}
