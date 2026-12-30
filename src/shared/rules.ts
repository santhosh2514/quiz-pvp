export const APP_NAME = "KollyQuiz"; // change it here, in index.html and in the manifest
/** Shown on the privacy page. */
export const CONTACT_EMAIL = "santhosh.a@autovrse.in";

export const ROUNDS = 7;
export const QUESTION_MS = 10_000;
/** The "Round 3" card closes the intro and every reveal, so it needs no phase (or saved state) of its own. */
export const SPLASH_MS = 1_200;
export const INTRO_MS = 3_000 + SPLASH_MS;
export const REVEAL_MS = 2_000;
/** After this long in the queue a player may ask for a bot; later one is sent anyway. */
export const BOT_OFFER_MS = 30_000;
export const BOT_AFTER_MS = 60_000;
export const ROOM_MS = 10 * 60_000;
export const ABANDON_MS = 15_000;

export const BOT_DAILY_LIMIT = 10;
export const OPPONENT_DAILY_LIMIT = 3;

export type Outcome = "win" | "draw" | "loss";

/** 10 for being right plus up to 10 for speed; the last round is worth double. */
export function pointsFor(correct: boolean, elapsedMs: number, round: number): number {
  if (!correct || elapsedMs > QUESTION_MS) return 0;
  const speed = Math.round(10 * (1 - Math.max(0, elapsedMs) / QUESTION_MS));
  return (10 + speed) * (round === ROUNDS - 1 ? 2 : 1);
}

export function outcomeOf(mine: number, theirs: number): Outcome {
  return mine > theirs ? "win" : mine < theirs ? "loss" : "draw";
}

const bonus = (outcome: Outcome) => (outcome === "win" ? 100 : outcome === "draw" ? 50 : 0);

export const xpFor = (score: number, outcome: Outcome) => score + bonus(outcome);

/** `playedToday` counts earlier matches today against the same opponent (or against bots). */
export function leaderboardPoints(score: number, outcome: Outcome, vsBot: boolean, playedToday: number): number {
  if (playedToday >= (vsBot ? BOT_DAILY_LIMIT : OPPONENT_DAILY_LIMIT)) return 0;
  const full = score + bonus(outcome);
  return vsBot ? Math.round(full / 4) : full;
}

export const levelFor = (xp: number) => Math.floor(Math.sqrt(xp / 100)) + 1;
export const xpAtLevel = (level: number) => (level - 1) ** 2 * 100;

const TITLES: Record<string, [string, string, string, string]> = {
  movies: ["Crowd Extra", "Side Hero", "Mass Hero", "Blockbuster"],
  cricket: ["Net Bowler", "Night Watchman", "All-Rounder", "Captain"],
  music: ["Bathroom Singer", "Chorus", "Playback Star", "Maestro"],
};
export const TITLE_LEVELS = [1, 5, 10, 20];

/** Titles follow the category. A pack such as Vada Chennai uses the Movies titles. */
export function titleFor(topicId: string, level: number, category?: string): string {
  const key = category ?? (topicId === "cricket" ? "cricket" : topicId === "music-mix" || topicId === "roja" || topicId === "music" ? "music" : "movies");
  const titles = TITLES[key] ?? TITLES.movies;
  return titles[TITLE_LEVELS.findLastIndex((min) => level >= min)] ?? titles[0];
}

// India has no daylight saving, so a fixed offset is exact.
const IST_MS = 5.5 * 3_600_000;
const DAY_MS = 86_400_000;

export const dayStart = (now: number) => Math.floor((now + IST_MS) / DAY_MS) * DAY_MS - IST_MS;

export const dayNumber = (now: number) => Math.floor((now + IST_MS) / DAY_MS);

/** Days in a row, newest first. Yesterday keeps a streak alive until today is over. */
export function dayStreak(days: number[], today: number): number {
  if (!days.length || days[0] < today - 1) return 0;
  let length = 1;
  while (days[length] === days[0] - length) length++;
  return length;
}

/** Date of the current week's Monday in India time, e.g. "2026-12-28". */
export function weekKey(now: number): string {
  const day = Math.floor((now + IST_MS) / DAY_MS);
  const sinceMonday = (day + 3) % 7; // day 0, 1 January 1970, was a Thursday
  return new Date((day - sinceMonday) * DAY_MS).toISOString().slice(0, 10);
}
export const weekEnd = (now: number) => Date.parse(weekKey(now)) - IST_MS + 7 * DAY_MS;

export interface BotPlan { pick: number; delayMs: number }

/** Bots get sharper and quicker with the player's level, but always stay beatable. */
export function planBot(level: number, difficulty: number, correct: number, random = Math.random): BotPlan {
  const skill = Math.min(level, 20) / 20;
  const accuracy = 0.5 + 0.3 * skill - 0.1 * (difficulty - 2);
  const pick = random() < accuracy ? correct : (correct + 1 + Math.floor(random() * 3)) % 4;
  return { pick, delayMs: Math.round(2_000 + (1 - 0.4 * skill) * random() * 5_500) };
}

export function shuffle<T>(items: readonly T[], random = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Avatars are drawn from a number. */
export const AVATARS = 1000;
export const isAvatar = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < AVATARS;

export function cleanNickname(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const name = input.replace(/[\p{C}\s]+/gu, " ").trim();
  const length = [...name].length;
  return length >= 2 && length <= 16 ? name : null;
}
