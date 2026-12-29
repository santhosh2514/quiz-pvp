import type { Board } from "../../shared/protocol";
import { Avatar, go, Notice, SignIn, useLoad, useShared } from "../lib";
import { Nav } from "./Home";

export function Ranks({ board }: { board: string }) {
  const { me, topics } = useShared();
  const { data, error } = useLoad<Board>(`/leaderboard/${board}`);
  const boards = [{ id: "overall", name: "Overall" }, ...topics.filter((t) => t.id !== "random")];
  const days = data ? Math.ceil((data.endsAt - Date.now()) / 86_400_000) : 0;
  const outside = data?.me && !data.rows.some((r) => r.you);
  return (
    <>
      <main className="page">
        <h1>This week</h1>
        <p className="quiet">{data ? `Resets Monday, ${days === 1 ? "less than a day" : `${days} days`} to go` : "\u00a0"}</p>
        <div className="chips">{boards.map((b) => <button key={b.id} className={`topic-${b.id}`} aria-pressed={b.id === board} onClick={() => go(`/ranks/${b.id}`, true)}>{b.name}</button>)}</div>
        {error && <Notice>{error}</Notice>}
        {data && !data.rows.length && <p className="empty">Nobody has scored yet this week. Win a match to take first place.</p>}
        <ol className="ranks">
          {data?.rows.map((r, i) => <li key={i} className={r.you ? "you" : ""}><b>{r.rank}</b><Avatar n={r.avatar} /><span>{r.nickname}</span><strong>{r.points.toLocaleString()}</strong></li>)}
          {outside && <li className="you"><b>{data.me!.rank}</b><Avatar n={me.user!.avatar} /><span>{me.user!.nickname}</span><strong>{data.me!.points.toLocaleString()}</strong></li>}
        </ol>
        {(!me.user || me.user.guest) && <section className="card"><h2>Want to be on here?</h2><p>Sign in, and your matches will count from then on.</p><SignIn next={`/ranks/${board}`} /></section>}
      </main>
      <Nav here="ranks" />
    </>
  );
}
