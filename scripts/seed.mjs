// Adds any missing starter questions, already approved, so the game is playable.
// Fills the local database, or the live one with --remote. Questions that are already there are left alone.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { normalise, parseImport } from "../src/shared/questions.ts";

const remote = process.argv.includes("--remote");
const rows = parseImport(readFileSync("seed/starter-questions.json", "utf8"), "", ["movies", "cricket", "music"]);
const bad = rows.filter((r) => !r.question || r.duplicate);
if (bad.length) throw new Error(`Problems in the starter questions: ${JSON.stringify(bad, null, 2)}`);

const sql = (value) => `'${String(value).replaceAll("'", "''")}'`;
const values = rows.map(({ question: q }) =>
  `(${sql(q.topicId)}, ${sql(q.text)}, ${sql(JSON.stringify(q.options))}, ${q.correct}, ${q.difficulty}, 'approved', 'import', ${sql(normalise(q.text))}, ${Date.now()})`);
mkdirSync(".wrangler", { recursive: true });
writeFileSync(".wrangler/seed.sql",
  `INSERT INTO questions (topic_id, text, options, correct, difficulty, status, source, norm, created_at)
   SELECT v.* FROM (VALUES ${values.join(",\n")}) AS v WHERE v.column8 NOT IN (SELECT norm FROM questions);`);
execFileSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", remote ? "--remote" : "--local", "--yes", "--file", ".wrangler/seed.sql",
  ...(!remote && process.env.STATE_DIR ? ["--persist-to", process.env.STATE_DIR] : [])], { stdio: "inherit" });
