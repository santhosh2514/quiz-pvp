import type { Outcome } from "./rules";

export type Mode = "queue" | "bot" | "friend";
export type Phase = "waiting" | "intro" | "question" | "reveal" | "finished" | "abandoned" | "expired";
export type Pair<T> = [T, T];

export interface PlayerView {
  nickname: string;
  avatar: number;
  bot: boolean;
  level: number;
  title: string;
  connected: boolean;
}

export interface SeatResult {
  outcome: Outcome;
  points: number;
  xp: number;
  totalXp: number;
}

export interface ReviewItem {
  id: number;
  text: string;
  options: string[];
  correct: number;
  picks: Pair<number | null>;
}

/** Everything one player may know right now. Sent in full on every change, so rejoining needs nothing special. */
export interface MatchView {
  id: string;
  mode: Mode;
  topicId: string;
  phase: Phase;
  you: 0 | 1;
  players: Pair<PlayerView | null>;
  scores: Pair<number>;
  round: number;
  remainingMs: number;
  question: { text: string; options: string[]; topicId: string; bonus: boolean } | null;
  /** Right or wrong for each round so far. The opponent's current round appears once it has closed. */
  marks: Pair<boolean[]>;
  /** Points won this round, under the same rule. */
  gains: Pair<number | null>;
  yourPick: number | null;
  opponentAnswered: boolean;
  /** Only set once you have answered or the round has closed. */
  correct: number | null;
  /** Only set once the round has closed. */
  opponentPick: number | null;
  result: (SeatResult & { guest: boolean }) | null;
  review: ReviewItem[] | null;
  rematch: Pair<boolean>;
}

export type ServerMessage =
  | { type: "state"; state: MatchView }
  | { type: "matched"; matchId: string }
  | { type: "error"; message: string };

/** Sent by a queued player who would rather not wait any longer. */
export type QueueMessage = { type: "bot" };
export type ClientMessage = { type: "answer"; round: number; pick: number } | { type: "rematch" };

export interface Me {
  user: { id: string; nickname: string; avatar: number; guest: boolean; admin: boolean } | null;
  google: boolean;
  devLogin: boolean;
}

export interface TopicInfo { id: string; name: string; ready: boolean; category: string; blurb: string }

export interface ChallengeInfo {
  hostNickname: string;
  hostAvatar: number;
  topicId: string;
  status: "open" | "taken" | "expired";
  yours: boolean;
}

export interface ProfileData {
  xp: { topic_id: string; xp: number }[];
  totals: { outcome: Outcome; n: number }[];
  recent: { topic_id: string; outcome: Outcome; score: number; their_score: number; opponent: string; bot: number }[];
  streak: { wins: number; days: number; today: boolean };
}

export interface BoardRow { rank: number; nickname: string; avatar: number; points: number; you: boolean }
export interface Board { week: string; endsAt: number; rows: BoardRow[]; me: { rank: number; points: number } | null }

export type QuestionStatus = "draft" | "approved" | "disabled";
export interface AdminQuestion {
  id: number;
  topic_id: string;
  text: string;
  options: string[];
  correct: number;
  difficulty: number;
  bonus: number;
  status: QuestionStatus;
  source: string;
  played: number;
  answered_right: number;
  reports: number;
}

export interface AdminPerson {
  email: string;
  /** Missing until they first sign in. */
  nickname: string | null;
  avatar: number | null;
  /** Listed in ADMIN_EMAILS, so always an admin. */
  owner: boolean;
  you: boolean;
}
