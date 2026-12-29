import { type Context, Hono } from "hono";
import type { Board, ProfileData, TopicInfo } from "../shared/protocol";
import { dayNumber, dayStreak, ROUNDS, weekEnd, weekKey } from "../shared/rules";
import { admin } from "./admin";
import { auth } from "./auth";
import type { MatchPlayer } from "./match";
import { type App, loadUser, randomId } from "./users";

export { Lobby } from "./lobby";
export { Match } from "./match";

const app = new Hono<App>();
const RANDOM = "random";

// Changes and live connections must come from our own pages.
app.use(async (c, next) => {
  const guarded = !["GET", "HEAD"].includes(c.req.method) || c.req.header("upgrade");
  if (guarded && c.req.header("origin") !== new URL(c.req.url).origin) return c.json({ error: "Wrong origin" }, 403);
  await next();
});
app.use(loadUser);

let topicCache: { at: number; topics: TopicInfo[] } | null = null;
async function getTopics(db: D1Database): Promise<TopicInfo[]> {
  if (topicCache && Date.now() - topicCache.at < 30_000) return topicCache.topics;
  const { results } = await db.prepare(
    "SELECT id, name, (SELECT COUNT(*) FROM questions q WHERE q.status = 'approved' AND q.topic_id = topics.id) AS n FROM topics ORDER BY sort",
  ).all<{ id: string; name: string; n: number }>();
  const total = results.reduce((sum, t) => sum + t.n, 0);
  const topics = [
    ...results.map((t) => ({ id: t.id, name: t.name, ready: t.n >= ROUNDS })),
    { id: RANDOM, name: "Random", ready: total >= ROUNDS },
  ];
  topicCache = { at: Date.now(), topics };
  return topics;
}

const matchStub = (env: Env, id: string) => env.MATCH.get(env.MATCH.idFromName(id));

function connect(c: Context<App>, stub: { fetch(request: Request): Promise<Response> }, extra: Record<string, string> = {}) {
  const user = c.get("user")!;
  const player: MatchPlayer = { userId: user.id, nickname: user.nickname, avatar: user.avatar };
  return stub.fetch(new Request(c.req.url, {
    headers: { upgrade: "websocket", "x-player": encodeURIComponent(JSON.stringify(player)), ...extra },
  }));
}

app.use("/ws/*", async (c, next) => {
  if (c.req.header("upgrade")?.toLowerCase() !== "websocket") return c.text("Expected a WebSocket", 426);
  if (!c.get("user")) return c.text("Choose a nickname first", 401);
  await next();
});
app.get("/ws/queue/:topic", async (c) => {
  const topic = (await getTopics(c.env.DB)).find((t) => t.id === c.req.param("topic"));
  if (!topic?.ready) return c.text("This topic isn't ready", 404);
  return connect(c, c.env.LOBBY.get(c.env.LOBBY.idFromName("main")), { "x-topic": topic.id });
});
app.get("/ws/match/:id{[0-9a-f]+}", (c) => connect(c, matchStub(c.env, c.req.param("id"))));

app.route("/api", auth);
app.route("/api/admin", admin);

app.get("/api/topics", async (c) => c.json(await getTopics(c.env.DB)));

app.post("/api/challenges", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Choose a nickname first" }, 401);
  const { topic } = await c.req.json<{ topic?: string }>().catch(() => ({ topic: undefined }));
  if (!(await getTopics(c.env.DB)).find((t) => t.id === topic)?.ready) return c.json({ error: "This topic isn't ready yet" }, 400);
  const id = randomId(8);
  await matchStub(c.env, id).create({
    id, mode: "friend", topicId: topic!, players: [{ userId: user.id, nickname: user.nickname, avatar: user.avatar }],
  });
  return c.json({ id });
});
app.get("/api/challenges/:id{[0-9a-f]+}", async (c) => {
  const info = await matchStub(c.env, c.req.param("id")).info(c.get("user")?.id ?? null);
  return info ? c.json(info) : c.json({ error: "This challenge has expired" }, 404);
});

app.get("/api/leaderboard/:board", async (c) => {
  const board = c.req.param("board");
  const week = weekKey(Date.now());
  const user = c.get("user");
  const { results } = await c.env.DB.prepare(
    "SELECT w.user_id, w.points, u.nickname, u.avatar FROM weekly_scores w JOIN users u ON u.id = w.user_id WHERE w.week = ? AND w.board = ? ORDER BY w.points DESC LIMIT 50",
  ).bind(week, board).all<{ user_id: string; points: number; nickname: string; avatar: number }>();
  // Equal points share a rank.
  const rows = results.map((r) => ({
    rank: results.findIndex((o) => o.points === r.points) + 1,
    nickname: r.nickname, avatar: r.avatar, points: r.points, you: r.user_id === user?.id,
  }));
  let me: Board["me"] = rows.find((r) => r.you) ?? null;
  if (!me && user?.google_sub) {
    me = await c.env.DB.prepare(
      `SELECT points, (SELECT COUNT(*) + 1 FROM weekly_scores b WHERE b.week = a.week AND b.board = a.board AND b.points > a.points) AS rank
       FROM weekly_scores a WHERE week = ? AND board = ? AND user_id = ?`,
    ).bind(week, board, user.id).first<{ rank: number; points: number }>();
  }
  return c.json({ week, endsAt: weekEnd(Date.now()), rows, me: me && { rank: me.rank, points: me.points } } satisfies Board);
});

app.get("/api/profile", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Choose a nickname first" }, 401);
  const [xp, totals, recent, outcomes, days] = await c.env.DB.batch<any>([
    c.env.DB.prepare("SELECT topic_id, xp FROM topic_xp WHERE user_id = ?").bind(user.id),
    c.env.DB.prepare("SELECT outcome, COUNT(*) AS n FROM match_players WHERE user_id = ? GROUP BY outcome").bind(user.id),
    c.env.DB.prepare(
      `SELECT m.topic_id, p.outcome, p.score, o.score AS their_score, o.nickname AS opponent, o.user_id IS NULL AS bot, p.points
       FROM match_players p JOIN matches m ON m.id = p.match_id JOIN match_players o ON o.match_id = p.match_id AND o.seat = 1 - p.seat
       WHERE p.user_id = ? ORDER BY p.ended_at DESC LIMIT 10`,
    ).bind(user.id),
    c.env.DB.prepare("SELECT outcome FROM match_players WHERE user_id = ? ORDER BY ended_at DESC LIMIT 50").bind(user.id),
    // 19800000 ms is India's offset, matching dayNumber().
    c.env.DB.prepare("SELECT DISTINCT (ended_at + 19800000) / 86400000 AS day FROM match_players WHERE user_id = ? ORDER BY day DESC LIMIT 100").bind(user.id),
  ]);
  const today = dayNumber(Date.now());
  const played = days.results.map((d) => d.day as number);
  const ended = outcomes.results.findIndex((o) => o.outcome !== "win");
  return c.json({
    xp: xp.results, totals: totals.results, recent: recent.results,
    streak: { wins: ended < 0 ? outcomes.results.length : ended, days: dayStreak(played, today), today: played[0] === today },
  } satisfies ProfileData);
});

app.post("/api/questions/:id{[0-9]+}/report", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Choose a nickname first" }, 401);
  const { reason } = await c.req.json<{ reason?: unknown }>().catch(() => ({ reason: undefined }));
  if (!["wrong", "unclear", "offensive"].includes(reason as string)) return c.json({ error: "Choose a reason" }, 400);
  await c.env.DB.prepare(
    "INSERT INTO reports (question_id, user_id, reason, created_at) SELECT id, ?, ?, ? FROM questions WHERE id = ? ON CONFLICT DO UPDATE SET reason = excluded.reason",
  ).bind(user.id, reason, Date.now(), Number(c.req.param("id"))).run();
  return c.json({ ok: true });
});

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((error, c) => {
  console.error(error);
  // D1 and Durable Objects refuse work once the free daily allowance is used up.
  const limit = /limit|exceeded|quota/i.test(error.message);
  return c.json({ error: limit ? "We've hit today's free limit. Back soon!" : "Something went wrong" }, limit ? 503 : 500);
});

export default app;
