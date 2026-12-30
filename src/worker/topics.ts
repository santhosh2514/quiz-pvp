import type { TopicInfo } from "../shared/protocol";
import { ROUNDS } from "../shared/rules";

let cache: { at: number; topics: TopicInfo[] } | null = null;

/** Packs can be added or opened while the game is running, so admin changes drop this. */
export function clearTopicCache() { cache = null; }

export async function getTopics(db: D1Database): Promise<TopicInfo[]> {
  if (cache && Date.now() - cache.at < 30_000) return cache.topics;
  const { results } = await db.prepare(
    "SELECT id, name, category, blurb, (SELECT COUNT(*) FROM questions q WHERE q.status = 'approved' AND q.topic_id = topics.id) AS n FROM topics ORDER BY sort",
  ).all<{ id: string; name: string; category: string; blurb: string; n: number }>();
  const topics = results.map((t) => ({ id: t.id, name: t.name, category: t.category, blurb: t.blurb, ready: t.n >= ROUNDS }));
  cache = { at: Date.now(), topics };
  return topics;
}
