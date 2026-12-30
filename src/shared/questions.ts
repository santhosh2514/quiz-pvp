export interface QuestionInput {
  topicId: string;
  text: string;
  options: string[];
  correct: number;
  difficulty: number;
  bonus: boolean;
}

export interface ImportRow {
  row: number;
  text: string;
  question: QuestionInput | null;
  errors: string[];
  duplicate: boolean;
}

export const MAX_QUESTION = 160;
export const MAX_OPTION = 60;
export const MAX_IMPORT = 300;

const STOPWORDS = new Set(
  "a an the of in on at to for by from with and or is was were are be been did do does has have had which what who whom whose when where how many much name this that these it its as".split(" "),
);

/** Same significant words in any order means "probably the same question". */
export function normalise(text: string): string {
  const words = text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}]+/gu) ?? [];
  const kept = words.filter((w) => !STOPWORDS.has(w));
  return [...new Set(kept.length ? kept : words)].sort().join(" ");
}

const clean = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function validateQuestion(q: QuestionInput, topicIds: readonly string[]): string[] {
  const errors: string[] = [];
  if (!topicIds.includes(q.topicId)) errors.push(q.topicId ? `Unknown topic "${q.topicId}"` : "Topic is missing");
  if (!q.text) errors.push("Question is empty");
  if (q.text.length > MAX_QUESTION) errors.push(`Question is longer than ${MAX_QUESTION} characters`);
  if (q.options.length !== 4 || q.options.some((o) => !o)) errors.push("Needs exactly 4 options");
  if (q.options.some((o) => o.length > MAX_OPTION)) errors.push(`An option is longer than ${MAX_OPTION} characters`);
  if (new Set(q.options.map((o) => o.toLowerCase())).size !== q.options.length) errors.push("Two options are the same");
  if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct > 3) errors.push("Correct answer doesn't match an option");
  if (![1, 2, 3].includes(q.difficulty)) errors.push("Difficulty must be easy, medium or hard");
  return errors;
}

/** Accepts either an API body or an imported record and trims everything. */
export function toQuestion(raw: Record<string, unknown>, fallbackTopic = ""): QuestionInput {
  const options = (Array.isArray(raw.options)
    ? raw.options
    : [raw.option_a, raw.option_b, raw.option_c, raw.option_d]
  ).map(clean);
  const answer = clean(raw.answer);
  let correct = typeof raw.correct === "number" ? raw.correct : options.findIndex((o) => o && same(o, answer));
  if (correct < 0 && /^[a-d]$/i.test(answer)) correct = "abcd".indexOf(answer.toLowerCase());
  const level = clean(raw.difficulty).toLowerCase() || "medium";
  const difficulty = { easy: 1, medium: 2, hard: 3 }[level] ?? Number(level);
  const bonusRaw = raw.bonus ?? raw.is_bonus;
  const bonus = bonusRaw === true || bonusRaw === 1 || /^(yes|true|1|bonus)$/i.test(clean(bonusRaw));
  return {
    topicId: clean(raw.topicId ?? raw.topic).toLowerCase() || fallbackTopic,
    text: clean(raw.text ?? raw.question),
    options,
    correct,
    difficulty,
    bonus,
  };
}

/** Standard CSV with quoted fields. Tabs work too, so cells can be pasted from a spreadsheet. */
export function parseDelimited(input: string): string[][] {
  const delimiter = input.split("\n", 1)[0].includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (input[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && !field) quoted = true;
    else if (c === delimiter) { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (quoted) throw new Error("A quoted field is never closed");
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim()));
}

const HEADERS = ["question", "option_a", "option_b", "option_c", "option_d", "answer"];

/** Reads pasted JSON (with or without a code fence) or CSV. Throws with a readable message if neither fits. */
export function parseImport(input: string, fallbackTopic: string, topicIds: readonly string[]): ImportRow[] {
  const text = input.replace(/^\uFEFF/, "").trim().replace(/^```\w*\s*\n?/, "").replace(/\n?```$/, "").trim();
  if (!text) throw new Error("Nothing to import");

  let records: Record<string, unknown>[];
  if (text.startsWith("[") || text.startsWith("{")) {
    let data: unknown;
    try { data = JSON.parse(text); } catch (e) { throw new Error(`This isn't valid JSON: ${(e as Error).message}`); }
    const list = Array.isArray(data) ? data : (data as { questions?: unknown }).questions;
    if (!Array.isArray(list)) throw new Error("Expected a JSON list of questions");
    records = list.map((r) => (r && typeof r === "object" ? (r as Record<string, unknown>) : {}));
  } else {
    const [header, ...rows] = parseDelimited(text);
    const names = header.map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
    const missing = HEADERS.filter((h) => !names.includes(h));
    if (missing.length) throw new Error(`Missing columns: ${missing.join(", ")}`);
    records = rows.map((r) => Object.fromEntries(names.map((n, i) => [n, r[i] ?? ""])));
  }
  if (!records.length) throw new Error("No questions found");
  if (records.length > MAX_IMPORT) throw new Error(`Import at most ${MAX_IMPORT} questions at a time`);

  const seen = new Set<string>();
  return records.map((record, i) => {
    const question = toQuestion(record, fallbackTopic);
    const errors = validateQuestion(question, topicIds);
    const norm = normalise(question.text);
    const duplicate = seen.has(norm);
    seen.add(norm);
    return { row: i + 1, text: question.text, question: errors.length ? null : question, errors, duplicate };
  });
}
