import { expect, test } from "vitest";
import { normalise, parseImport } from "../../src/shared/questions";

const TOPICS = ["movies", "cricket", "music"];
const good = { topic: "movies", question: "Who directed Jaws?", options: ["Lucas", "Spielberg", "Scott", "Kubrick"], answer: "spielberg", difficulty: "easy" };

test("reads JSON, with or without a code fence", () => {
  const text = JSON.stringify([good]);
  for (const input of [text, "```json\n" + text + "\n```", JSON.stringify({ questions: [good] })]) {
    expect(parseImport(input, "", TOPICS)[0].question).toEqual({
      topicId: "movies", text: "Who directed Jaws?", options: good.options, correct: 1, difficulty: 1, bonus: false,
    });
  }
});

test("reads CSV with quotes, commas and answer letters", () => {
  const csv = 'question,option_a,option_b,option_c,option_d,answer,difficulty\r\n"Who said ""Hi, you""?",Ann,"Bob, Jr",Cat,Dan,B,hard\r\n';
  const [row] = parseImport(csv, "music", TOPICS);
  expect(row.question).toEqual({ topicId: "music", text: 'Who said "Hi, you"?', options: ["Ann", "Bob, Jr", "Cat", "Dan"], correct: 1, difficulty: 3, bonus: false });
});

test("an answer that is itself an option beats the letter reading", () => {
  const [row] = parseImport(JSON.stringify([{ ...good, options: ["C", "B", "A", "D"], answer: "A" }]), "", TOPICS);
  expect(row.question?.correct).toBe(2);
});

test("explains what is wrong with a row", () => {
  const errors = (change: object) => parseImport(JSON.stringify([{ ...good, ...change }]), "", TOPICS)[0].errors.join();
  expect(errors({ options: ["a", "b", "c"], answer: "a" })).toContain("exactly 4");
  expect(errors({ options: ["a", "A", "c", "d"], answer: "c" })).toContain("same");
  expect(errors({ answer: "Hitchcock" })).toContain("Correct answer");
  expect(errors({ topic: "chess" })).toContain("Unknown topic");
  expect(errors({ difficulty: "brutal" })).toContain("Difficulty");
  expect(errors({ question: "x".repeat(161) })).toContain("longer");
  expect(() => parseImport("[{]", "", TOPICS)).toThrow("valid JSON");
  expect(() => parseImport("question,answer\nx,y", "", TOPICS)).toThrow("Missing columns");
});

test("reads a bonus flag", () => {
  expect(parseImport(JSON.stringify([{ ...good, bonus: true }]), "", TOPICS)[0].question?.bonus).toBe(true);
  expect(parseImport("question,option_a,option_b,option_c,option_d,answer,bonus\nHi,A,B,C,D,A,yes\n", "movies", TOPICS)[0].question?.bonus).toBe(true);
});

test("flags likely duplicates", () => {
  expect(normalise("What year was Jaws released?")).toBe(normalise("In which year was JAWS released"));
  const rows = parseImport(JSON.stringify([good, { ...good, question: "Jaws: directed by whom?" }]), "", TOPICS);
  expect(rows.map((r) => r.duplicate)).toEqual([false, true]);
});
