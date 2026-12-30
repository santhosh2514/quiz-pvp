import { expect, test } from "vitest";
import { Player, sleep } from "./player";

test("two players are paired, one drops and rejoins, and the scores add up", async () => {
  const [a, b] = await Promise.all([Player.guest("Asha"), Player.guest("Ben")]);
  const [idA, idB] = await Promise.all([a.queue("movies-mix"), b.queue("movies-mix")]);
  expect(idA).toBe(idB);

  const seatA = a.join(idA);
  let seatB = b.join(idB);
  await seatB.until((s) => s.last?.round === 1);
  seatB.ws.close();
  await seatA.until((s) => s.last?.players[1 - s.last.you]?.connected === false, 5_000);
  await sleep(500);
  seatB = b.join(idB);
  const back = await seatB.until((s) => s.states.length > 0);
  expect(["question", "reveal"]).toContain(back.phase);
  expect(back.round).toBeGreaterThanOrEqual(1);

  const [endA, endB] = await Promise.all([seatA.finished(), seatB.finished()]);
  expect(endA.review).toEqual(endB.review);
  expect(new Set(endA.review!.map((q) => q.id)).size).toBe(7);
  expect(endA.scores).toEqual(endB.scores);
  expect(endA.marks).toEqual([0, 1].map((seat) => endA.review!.map((q) => q.picks[seat] === q.correct)));
  expect(endA.result!.guest).toBe(true);
  expect(endA.result!.points).toBe(0);
  const bonus = { win: 100, draw: 50, loss: 0 }[endA.result!.outcome];
  expect(endA.result!.xp).toBe(endA.scores[endA.you] + bonus);

  for (const s of [...seatA.states, ...seatB.states]) {
    if (s.phase === "question" && s.yourPick === null) expect([s.correct, s.opponentPick, s.review]).toEqual([null, null, null]);
    if (s.phase === "question") {
      const them = 1 - s.you;
      expect([s.opponentPick, s.gains[them], s.marks[them].length]).toEqual([null, null, s.round]);
    }
    if (s.phase === "intro") expect(s.question).toBeNull();
  }

  // Both ask for a rematch.
  seatA.send({ type: "rematch" });
  await seatB.until((s) => s.last!.rematch[1 - s.last!.you]);
  seatB.send({ type: "rematch" });
  await Promise.all([seatA, seatB].map((s) => s.until(() => !!s.rematchId)));
  expect(seatA.rematchId).toBe(seatB.rematchId);
  const again = [a.join(seatA.rematchId!), b.join(seatB.rematchId!)];
  const first = await again[0].until((s) => s.last?.phase === "question");
  expect(endA.review!.map((q) => q.text)).not.toContain(first.question!.text);
});

test("a player never meets themselves, and strangers can't open a match", async () => {
  const [a, b, c] = await Promise.all(["Tab", "Other", "Stranger"].map((n) => Player.guest(n)));
  const firstTab = a.queue("movies-mix").catch((e: Error) => e.message);
  await sleep(300);
  const secondTab = a.queue("movies-mix");
  expect(await firstTab).toMatch(/another tab/);
  const [idA, idB] = await Promise.all([secondTab, b.queue("movies-mix")]);
  expect(idA).toBe(idB);
  const stranger = c.join(idA);
  await stranger.until((s) => s.errors.length > 0);
  expect(stranger.states).toHaveLength(0);
});
