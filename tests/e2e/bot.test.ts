import { expect, test } from "vitest";
import { Player, sleep } from "./player";

const email = `solo-${Date.now()}@example.test`;

test.concurrent("after 30 seconds a player can ask for a bot, for a quarter of the points", async () => {
  const p = await Player.guest("Solo");
  await p.signIn(email);
  const start = Date.now();
  const id = await p.queue("cricket", 30_000);
  expect(Date.now() - start).toBeLessThan(33_000);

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
  expect((await p.api("/api/leaderboard/movies-mix")).data.me).toBeNull();
  const { data: profile } = await p.api("/api/profile");
  expect(profile.xp).toEqual([{ topic_id: "cricket", xp: full }]);
  expect(profile.recent[0].bot).toBe(1);
}, 130_000);

test.concurrent("asking too early does nothing, and a bot arrives by itself after 60 seconds", async () => {
  const p = await Player.guest("Patient");
  const start = Date.now();
  const id = await p.queue("music-mix", 5_000);
  expect(Date.now() - start).toBeGreaterThan(59_500);
  expect(Date.now() - start).toBeLessThan(64_000);
  expect((await p.join(id).until((s) => s.states.length > 0)).mode).toBe("bot");
}, 80_000);

test.concurrent("a match everyone leaves is abandoned and earns nothing", async () => {
  const [host, friend] = await Promise.all([Player.guest("Quitter"), Player.guest("Leaver")]);
  const { data: { id } } = await host.api("/api/challenges", { topic: "music-mix" });
  const seats = [host.join(id), friend.join(id)];
  for (const s of seats) s.strategy = () => null; // hold the first question open until both have left
  await Promise.all(seats.map((s) => s.until(() => s.last?.phase === "question")));
  for (const s of seats) s.ws.close();
  await sleep(28_000);
  const back = await host.join(id).until((s) => s.states.length > 0);
  expect(back.phase).toBe("abandoned");
  expect((await host.api("/api/profile")).data.recent).toEqual([]);
}, 60_000);
