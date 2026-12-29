import type { CSSProperties } from "react";
import type { Board, BoardRow } from "../../shared/protocol";
import { Emblem, Icon } from "../art";
import { Avatar } from "../avatars";
import { useCount } from "../fx";
import { go, Notice, SignIn, useLoad, useShared } from "../lib";
import { Nav } from "../ui";

export function Ranks({ board }: { board: string }) {
  const { me, topics } = useShared();
  const { data, error } = useLoad<Board>(`/leaderboard/${board}`);
  const boards = [{ id: "overall", name: "Overall" }, ...topics.filter((t) => t.id !== "random")];
  const days = data ? Math.ceil((data.endsAt - Date.now()) / 86_400_000) : 0;
  const outside = data?.me && !data.rows.some((r) => r.you);
  const podium = data && data.rows.length >= 3 ? [data.rows[1], data.rows[0], data.rows[2]] : [];
  return (
    <>
      <main className="page ranks-page">
        <h1>This week</h1>
        <p className="quiet">{data ? `Resets Monday, ${days === 1 ? "less than a day" : `${days} days`} to go` : "\u00a0"}</p>
        <div className="chips">{boards.map((b) => <button key={b.id} aria-pressed={b.id === board} onClick={() => go(`/ranks/${b.id}`, true)}>{b.id === "overall" ? <Icon name="cup" /> : <Emblem id={b.id} />}{b.name}</button>)}</div>
        {error && <Notice>{error}</Notice>}
        {data && !data.rows.length && <div className="empty"><Icon name="cup" /><p>Nobody has scored yet this week. Win a match to take first place.</p></div>}
        {!!podium.length && <ol className="podium" key={board}>{podium.map((r, i) => <Step key={r.rank + r.nickname} row={r} place={[2, 1, 3][i]} />)}</ol>}
        <ol className="ranks" key={`r${board}`}>
          {data?.rows.slice(podium.length).map((r, i) => <Row key={i} row={r} i={i} />)}
          {outside && <Row row={{ ...data.me!, nickname: me.user!.nickname, avatar: me.user!.avatar, you: true }} i={0} />}
        </ol>
        {(!me.user || me.user.guest) && <section className="card"><h2>Want to be on here?</h2><p>Sign in, and your matches will count from then on.</p><SignIn next={`/ranks/${board}`} /></section>}
      </main>
      <Nav here="ranks" />
    </>
  );
}

function Step({ row, place }: { row: BoardRow; place: number }) {
  const points = useCount(row.points, { from: 0, delay: 300, length: 900 });
  return (
    <li className={`p${place} ${row.you ? "you" : ""}`}>
      <span className="face">{place === 1 && <Icon name="crown" />}<Avatar n={row.avatar} mood={place === 1 ? "happy" : "idle"} /></span>
      <span className="who">{row.nickname}</span><strong>{points.toLocaleString()}</strong><b>{row.rank}</b>
    </li>
  );
}
const Row = ({ row, i }: { row: BoardRow; i: number }) => (
  <li className={row.you ? "you" : ""} style={{ "--i": Math.min(i, 12) } as CSSProperties}><b>{row.rank}</b><Avatar n={row.avatar} /><span>{row.nickname}</span><strong>{row.points.toLocaleString()}</strong></li>
);
