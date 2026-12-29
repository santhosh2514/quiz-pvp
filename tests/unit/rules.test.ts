import { expect, test } from "vitest";
import {
  cleanNickname, dayStart, dayStreak, leaderboardPoints, levelFor, planBot, pointsFor, titleFor, weekEnd, weekKey, xpAtLevel, xpFor,
} from "../../src/shared/rules";

test("scoring rewards speed, and the last round is worth double", () => {
  expect(pointsFor(true, 0, 0)).toBe(20);
  expect(pointsFor(true, 5_000, 0)).toBe(15);
  expect(pointsFor(true, 10_000, 0)).toBe(10);
  expect(pointsFor(true, 10_001, 0)).toBe(0);
  expect(pointsFor(false, 0, 0)).toBe(0);
  expect(pointsFor(true, 0, 6)).toBe(40);
  expect([0, 1, 2, 3, 4, 5, 6].reduce((sum, r) => sum + pointsFor(true, 0, r), 0)).toBe(160);
});

test("leaderboard points follow the spec's limits", () => {
  expect(leaderboardPoints(120, "win", false, 0)).toBe(220);
  expect(leaderboardPoints(120, "draw", false, 2)).toBe(170);
  expect(leaderboardPoints(120, "win", false, 3)).toBe(0);
  expect(leaderboardPoints(120, "win", true, 9)).toBe(55);
  expect(leaderboardPoints(120, "win", true, 10)).toBe(0);
  expect(xpFor(120, "loss")).toBe(120);
});

test("weeks turn over on Monday at midnight in India", () => {
  const sunday = Date.parse("2026-12-27T23:59:59+05:30");
  expect(weekKey(sunday)).toBe("2026-12-21");
  expect(weekKey(sunday + 1_000)).toBe("2026-12-28");
  expect(weekEnd(sunday)).toBe(sunday + 1_000);
  expect(dayStart(sunday)).toBe(Date.parse("2026-12-27T00:00:00+05:30"));
});

test("levels and titles", () => {
  expect(levelFor(0)).toBe(1);
  for (const level of [2, 5, 20]) {
    expect(levelFor(xpAtLevel(level))).toBe(level);
    expect(levelFor(xpAtLevel(level) - 1)).toBe(level - 1);
  }
  expect(titleFor("cricket", 4)).toBe("Net Bowler");
  expect(titleFor("cricket", 5)).toBe("Night Watchman");
  expect(titleFor("cricket", 99)).toBe("Captain");
});

test("bots stay beatable and answer in time", () => {
  for (const level of [1, 50]) for (const difficulty of [1, 2, 3]) {
    const plans = Array.from({ length: 4_000 }, () => planBot(level, difficulty, 2));
    const accuracy = plans.filter((p) => p.pick === 2).length / plans.length;
    expect(accuracy).toBeGreaterThan(0.35);
    expect(accuracy).toBeLessThan(0.95);
    expect(plans.every((p) => p.delayMs >= 2_000 && p.delayMs < 8_000 && p.pick >= 0 && p.pick < 4)).toBe(true);
  }
});

test("day streaks survive until the end of the next day", () => {
  expect(dayStreak([], 100)).toBe(0);
  expect(dayStreak([100, 99, 98, 96], 100)).toBe(3);
  expect(dayStreak([99, 98], 100)).toBe(2);
  expect(dayStreak([98, 97], 100)).toBe(0);
});

test("nicknames", () => {
  expect(cleanNickname("  Asha \n Rao ")).toBe("Asha Rao");
  expect(cleanNickname("x")).toBeNull();
  expect(cleanNickname("a".repeat(17))).toBeNull();
  expect(cleanNickname(42)).toBeNull();
});
