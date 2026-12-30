import {
  dayStart, leaderboardPoints, levelFor, outcomeOf, type Outcome, ROUNDS, shuffle, weekKey, xpFor,
} from "../shared/rules";
import type { Mode, SeatResult } from "../shared/protocol";

export interface StoredQuestion {
  id: number;
  topicId: string;
  text: string;
  options: string[];
  correct: number;
  difficulty: number;
  bonus: boolean;
}

const preferUnseen = (ids: number[], seen: Set<number>) => {
  const shuffled = shuffle(ids);
  return [...shuffled.filter((id) => !seen.has(id)), ...shuffled.filter((id) => seen.has(id))];
};

/** Picks 7 questions from a topic, preferring unseen ones. The last round is a bonus question when the bank has one. */
export async function pickQuestions(db: D1Database, topicId: string, userIds: string[]): Promise<StoredQuestion[]> {
  const pool = db.prepare("SELECT id, bonus FROM questions WHERE status = 'approved' AND topic_id = ?").bind(topicId);
  const recent = userIds.map((id) =>
    db.prepare(
      "SELECT m.question_ids AS ids FROM match_players p JOIN matches m ON m.id = p.match_id WHERE p.user_id = ? ORDER BY p.ended_at DESC LIMIT 20",
    ).bind(id));
  const [all, ...histories] = await db.batch<{ id?: number; bonus?: number; ids?: string }>([pool, ...recent]);

  const seen = new Set(histories.flatMap((h) => h.results.flatMap((r) => JSON.parse(r.ids!) as number[])));
  const regular = all.results.filter((q) => !q.bonus).map((q) => q.id!);
  const bonus = all.results.filter((q) => q.bonus).map((q) => q.id!);
  if (regular.length + bonus.length < ROUNDS) throw new Error("This topic doesn't have enough questions yet");

  const chosen = regular.length >= ROUNDS - 1 && bonus.length
    ? [...preferUnseen(regular, seen).slice(0, ROUNDS - 1), preferUnseen(bonus, seen)[0]]
    : preferUnseen([...regular, ...bonus], seen).slice(0, ROUNDS);

  const { results } = await db.prepare(
    "SELECT id, topic_id, text, options, correct, difficulty, bonus FROM questions WHERE id IN (SELECT value FROM json_each(?))",
  ).bind(JSON.stringify(chosen)).all<{ id: number; topic_id: string; text: string; options: string; correct: number; difficulty: number; bonus: number }>();
  if (results.length < ROUNDS) throw new Error("Couldn't load the questions");
  const byId = new Map(results.map((q) => [q.id, q]));
  return chosen.map((id) => {
    const q = byId.get(id)!;
    const options: string[] = JSON.parse(q.options);
    const order = shuffle([0, 1, 2, 3]);
    return {
      id: q.id, topicId: q.topic_id, text: q.text, difficulty: q.difficulty, bonus: !!q.bonus,
      options: order.map((i) => options[i]), correct: order.indexOf(q.correct),
    };
  });
}

export async function levelOf(db: D1Database, userId: string, topicId: string): Promise<number> {
  const xp = await db.prepare("SELECT xp FROM topic_xp WHERE user_id = ? AND topic_id = ?").bind(userId, topicId).first<number>("xp");
  return levelFor(xp ?? 0);
}

export interface FinishedMatch {
  id: string;
  mode: Mode;
  topicId: string;
  endedAt: number;
  questions: { id: number; right: number; answered: number }[];
  players: { userId: string | null; nickname: string; score: number }[];
}

/** Saves a match exactly once, even if the caller retries, and returns what each player earned. */
export async function saveMatch(db: D1Database, match: FinishedMatch): Promise<(SeatResult & { guest: boolean })[]> {
  const { players, endedAt, topicId } = match;
  const signedIn = await Promise.all(players.map(async (p) =>
    !!p.userId && !!(await db.prepare("SELECT google_sub FROM users WHERE id = ?").bind(p.userId).first<string>("google_sub"))));

  const alreadySaved = await db.prepare("SELECT 1 FROM matches WHERE id = ?").bind(match.id).first();
  if (!alreadySaved) {
    const statements = [
      db.prepare("INSERT INTO matches (id, topic_id, mode, question_ids, ended_at) VALUES (?, ?, ?, ?, ?)")
        .bind(match.id, topicId, match.mode, JSON.stringify(match.questions.map((q) => q.id)), endedAt),
      db.prepare(
        "UPDATE questions SET played = played + j.answered, answered_right = answered_right + j.right FROM (SELECT value->>'id' AS id, value->>'answered' AS answered, value->>'right' AS right FROM json_each(?)) AS j WHERE questions.id = j.id",
      ).bind(JSON.stringify(match.questions)),
    ];
    for (const [seat, player] of players.entries()) {
      const other = players[1 - seat];
      const vsBot = !other.userId;
      const outcome = outcomeOf(player.score, other.score);
      // Friend matches against guests share one daily limit, or fresh guest names would dodge it.
      const opponentKey = vsBot ? "bot" : match.mode === "friend" && !signedIn[1 - seat] ? "guest-friend" : other.userId!;
      let points = 0;
      if (signedIn[seat]) {
        const played = await db.prepare(
          "SELECT COUNT(*) AS n FROM match_players WHERE user_id = ? AND ended_at >= ? AND opponent_key = ?",
        ).bind(player.userId, dayStart(endedAt), opponentKey).first<number>("n");
        points = leaderboardPoints(player.score, outcome, vsBot, played ?? 0);
      }
      const xp = player.userId ? xpFor(player.score, outcome) : 0;
      statements.push(db.prepare(
        "INSERT INTO match_players (match_id, seat, user_id, opponent_key, nickname, score, outcome, points, xp, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(match.id, seat, player.userId, opponentKey, player.nickname, player.score, outcome, points, xp, endedAt));
      if (player.userId) {
        statements.push(db.prepare(
          "INSERT INTO topic_xp (user_id, topic_id, xp) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET xp = xp + excluded.xp",
        ).bind(player.userId, topicId, xp));
      }
      if (points) {
        for (const board of ["overall", topicId]) {
          statements.push(db.prepare(
            "INSERT INTO weekly_scores (week, board, user_id, points) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET points = points + excluded.points",
          ).bind(weekKey(endedAt), board, player.userId, points));
        }
      }
    }
    await db.batch(statements); // one transaction: the matches primary key makes a repeat fail as a whole
  }

  return Promise.all(players.map(async (p, seat) => {
    const row = await db.prepare(
      "SELECT p.outcome, p.points, p.xp, COALESCE(x.xp, 0) AS totalXp FROM match_players p LEFT JOIN topic_xp x ON x.user_id = p.user_id AND x.topic_id = ? WHERE p.match_id = ? AND p.seat = ?",
    ).bind(topicId, match.id, seat).first<{ outcome: Outcome; points: number; xp: number; totalXp: number }>();
    return { ...row!, guest: !!p.userId && !signedIn[seat] };
  }));
}
