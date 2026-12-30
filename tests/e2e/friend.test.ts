import { expect, test } from "vitest";
import { Player, sleep } from "./player";

test("challenge links work once, and only 3 matches a day against one friend count", async () => {
  const stamp = Date.now();
  const host = await new Player("Host").signIn(`host-${stamp}@example.test`);
  const friend = await new Player("Friend").signIn(`friend-${stamp}@example.test`);

  const play = async () => {
    const { data: { id } } = await host.api("/api/challenges", { topic: "music-mix" });
    const visitor = new Player("visitor");
    expect((await visitor.api(`/api/challenges/${id}`)).data).toMatchObject({ status: "open", yours: false, topicId: "music-mix" });
    const h = host.join(id);
    expect((await h.until((s) => s.states.length > 0)).phase).toBe("waiting");
    const f = friend.join(id);
    f.strategy = () => 1;
    await f.until((s) => s.last?.phase === "intro");
    expect((await visitor.api(`/api/challenges/${id}`)).data.status).toBe("taken");
    return (await Promise.all([h.finished(), f.finished()]))[0].result!;
  };
  // Overlap the first three to save time, but far enough apart that each is saved before the next ends.
  const firstThree = await Promise.all([0, 1, 2].map(async (i) => { await sleep(i * 1_500); return play(); }));
  const fourth = await play();
  for (const r of firstThree) expect(r.points).toBe(r.xp);
  expect(fourth.points).toBe(0);

  const { data: board } = await host.api("/api/leaderboard/music-mix");
  expect(board.me?.points ?? 0).toBe(firstThree.reduce((sum, r) => sum + r.points, 0));
}, 110_000);

test("unknown challenges and wrong topics are refused", async () => {
  const p = await Player.guest("Late");
  expect((await p.api("/api/challenges/0123456789abcdef")).status).toBe(404);
  expect((await p.api("/api/challenges", { topic: "chess" })).status).toBe(400);
  expect((await new Player("nobody").api("/api/challenges", { topic: "music-mix" })).status).toBe(401);
});
