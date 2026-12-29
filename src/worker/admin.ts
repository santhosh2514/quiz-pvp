import { Hono } from "hono";
import { normalise, parseImport, toQuestion, validateQuestion } from "../shared/questions";
import { admins } from "./admins";
import { type App, isAdmin } from "./users";

export const admin = new Hono<App>();
const PAGE = 50;
const STATUSES = ["draft", "approved", "disabled"];

admin.use(async (c, next) => {
  if (!isAdmin(c.env, c.get("user"))) return c.json({ error: "Admins only" }, 403);
  await next();
});

admin.route("/admins", admins);

const topicIds = async (db: D1Database) =>
  (await db.prepare("SELECT id FROM topics ORDER BY sort").all<{ id: string }>()).results.map((t) => t.id);

/** Which of these normalised texts already exist? */
async function existing(db: D1Database, norms: string[]): Promise<Set<string>> {
  const { results } = await db.prepare("SELECT norm FROM questions WHERE norm IN (SELECT value FROM json_each(?))")
    .bind(JSON.stringify(norms)).all<{ norm: string }>();
  return new Set(results.map((r) => r.norm));
}

admin.get("/summary", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT topic_id, status, COUNT(*) AS n FROM questions GROUP BY topic_id, status").all();
  return c.json(results);
});

admin.get("/questions", async (c) => {
  const { topic, status, difficulty, q, reported } = c.req.query();
  const page = Math.max(0, Math.floor(Number(c.req.query("page")) || 0));
  const where = ["1 = 1"];
  const values: unknown[] = [];
  const add = (sql: string, value: unknown) => { where.push(sql); values.push(value); };
  if (topic) add("topic_id = ?", topic);
  if (status) add("status = ?", status);
  if (difficulty) add("difficulty = ?", Number(difficulty));
  if (q) add("instr(lower(text || ' ' || options), lower(?)) > 0", q);
  if (reported) where.push("reports > 0");
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM (SELECT id, topic_id, text, options, correct, difficulty, status, source, played, answered_right,
       (SELECT COUNT(*) FROM reports r WHERE r.question_id = questions.id) AS reports FROM questions)
     WHERE ${where.join(" AND ")} ORDER BY id DESC LIMIT ${PAGE + 1} OFFSET ${page * PAGE}`,
  ).bind(...values).all<{ options: string }>();
  return c.json({
    questions: results.slice(0, PAGE).map((r) => ({ ...r, options: JSON.parse(r.options) })),
    more: results.length > PAGE,
  });
});

admin.post("/questions", async (c) => {
  const question = toQuestion(await c.req.json());
  const errors = validateQuestion(question, await topicIds(c.env.DB));
  if (errors.length) return c.json({ error: errors.join(". ") }, 400);
  const norm = normalise(question.text);
  const duplicate = (await existing(c.env.DB, [norm])).size > 0;
  await c.env.DB.prepare(
    "INSERT INTO questions (topic_id, text, options, correct, difficulty, source, norm, created_by, created_at) VALUES (?, ?, ?, ?, ?, 'admin', ?, ?, ?)",
  ).bind(question.topicId, question.text, JSON.stringify(question.options), question.correct, question.difficulty, norm, c.get("user")!.id, Date.now()).run();
  return c.json({ ok: true, duplicate });
});

admin.put("/questions/:id{[0-9]+}", async (c) => {
  const question = toQuestion(await c.req.json());
  const errors = validateQuestion(question, await topicIds(c.env.DB));
  if (errors.length) return c.json({ error: errors.join(". ") }, 400);
  const { meta } = await c.env.DB.prepare(
    "UPDATE questions SET topic_id = ?, text = ?, options = ?, correct = ?, difficulty = ?, norm = ? WHERE id = ?",
  ).bind(question.topicId, question.text, JSON.stringify(question.options), question.correct, question.difficulty, normalise(question.text), Number(c.req.param("id"))).run();
  return meta.changes ? c.json({ ok: true }) : c.json({ error: "Question not found" }, 404);
});

admin.post("/status", async (c) => {
  const { ids, status } = await c.req.json<{ ids: number[]; status: string }>();
  if (!Array.isArray(ids) || !ids.every(Number.isInteger) || !STATUSES.includes(status)) return c.json({ error: "Bad request" }, 400);
  await c.env.DB.prepare("UPDATE questions SET status = ? WHERE id IN (SELECT value FROM json_each(?))").bind(status, JSON.stringify(ids)).run();
  return c.json({ ok: true });
});

admin.get("/questions/:id{[0-9]+}/reports", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT reason, created_at FROM reports WHERE question_id = ? ORDER BY created_at DESC LIMIT 50")
    .bind(Number(c.req.param("id"))).all();
  return c.json(results);
});

admin.delete("/questions/:id{[0-9]+}/reports", async (c) => {
  await c.env.DB.prepare("DELETE FROM reports WHERE question_id = ?").bind(Number(c.req.param("id"))).run();
  return c.json({ ok: true });
});

/** With `commit` false this only checks the text; with true it also saves the valid rows as drafts. */
admin.post("/import", async (c) => {
  const { text, topic, commit, skipDuplicates } = await c.req.json<{ text: string; topic: string; commit?: boolean; skipDuplicates?: boolean }>();
  let rows;
  try {
    rows = parseImport(String(text ?? ""), String(topic ?? ""), await topicIds(c.env.DB));
  } catch (error) {
    return c.json({ error: (error as Error).message }, 400);
  }
  const known = await existing(c.env.DB, rows.map((r) => normalise(r.text)));
  for (const row of rows) row.duplicate ||= known.has(normalise(row.text));
  if (!commit) return c.json({ rows });

  const valid = rows.flatMap((r) => (r.question && !(skipDuplicates && r.duplicate) ? [{ ...r.question, norm: normalise(r.text) }] : []));
  await c.env.DB.prepare(
    `INSERT INTO questions (topic_id, text, options, correct, difficulty, source, norm, created_by, created_at)
     SELECT value->>'topicId', value->>'text', value->'options', value->>'correct', value->>'difficulty', 'import', value->>'norm', ?2, ?3 FROM json_each(?1)`,
  ).bind(JSON.stringify(valid), c.get("user")!.id, Date.now()).run();
  return c.json({ saved: valid.length });
});
