import { expect, test } from "vitest";
import { Player, sleep } from "./player";

const email = `solo-${Date.now()}@example.test`;

test.concurrent("a lone player gets a labelled bot after about 10 seconds, for a quarter of the points", async () => {
  const p = await Player.guest("Solo");
  await p.signIn(email);
  const start = Date.now();
  const id = await p.queue("cricket");
  const waited = Date.now() - start;
  expect(waited).toBeGreaterThan(9_500);
  expect(waited).toBeLessThan(13_000);

  const seat = p.join(id);
  const end = await seat.until((s) => s.last?.phase === "finished", 85_000); // bots take human time to answer
  expect(end.mode).toBe("bot");
  expect(end.players[1]!.bot).toBe(true);
  expect(end.result!.guest).toBe(false);
  const full = end.scores[0] + { win: 100, draw: 50, loss: 0 }[end.result!.outcome];
  expect(end.result!.points).toBe(Math.round(full / 4));
  expect(end.result!.xp).toBe(full);

  for (const board of ["cricket", "overall"]) {
    const { data } = await p.api(`/api/leaderboard/${board}`);
    if (end.result!.points) expect(data.me.points).toBe(end.result!.points);
  }
  expect((await p.api("/api/leaderboard/movies")).data.me).toBeNull();
  const { data: profile } = await p.api("/api/profile");
  expect(profile.xp).toEqual([{ topic_id: "cricket", xp: full }]);
  expect(profile.recent[0].bot).toBe(1);
}, 100_000);

test.concurrent("a match everyone leaves is abandoned and earns nothing", async () => {
  const p = await Player.guest("Quitter");
  const id = await p.queue("random");
  const seat = p.join(id);
  await seat.until((s) => s.last?.phase === "question");
  seat.ws.close();
  await sleep(28_000);
  const back = await p.join(id).until((s) => s.states.length > 0);
  expect(back.phase).toBe("abandoned");
  expect((await p.api("/api/profile")).data.recent).toEqual([]);
}, 100_000);
