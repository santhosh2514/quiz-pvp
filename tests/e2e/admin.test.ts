import { expect, test } from "vitest";
import { Player } from "./player";

const question = (text: string) => ({ topic: "music", question: text, options: ["One", "Two", "Three", "Four"], answer: "Three", difficulty: "hard" });

test("only admins get in, and requests from other sites are refused", async () => {
  const guest = await Player.guest("Nosy");
  expect((await guest.api("/api/admin/questions")).status).toBe(403);
  await guest.signIn(`nosy-${Date.now()}@example.test`);
  expect((await guest.api("/api/admin/import", { text: "[]" })).status).toBe(403);
  expect((await guest.api("/api/challenges", { topic: "music" }, "POST", "https://evil.example")).status).toBe(403);
});

test("import checks, drafts, editing, approval and reports", async () => {
  const admin = await new Player("Admin").signIn("admin@example.test");
  const tag = `zz${Date.now()}`;
  const text = JSON.stringify([question(`${tag} alpha?`), question(`Alpha ${tag}`), { ...question(`${tag} beta?`), answer: "Nine" }]);

  const { data: check } = await admin.api("/api/admin/import", { text });
  expect(check.rows.map((r: any) => [!!r.question, r.duplicate])).toEqual([[true, false], [true, true], [false, false]]);
  expect((await admin.api(`/api/admin/questions?q=${tag}`)).data.questions).toEqual([]);

  expect((await admin.api("/api/admin/import", { text, commit: true, skipDuplicates: true })).data.saved).toBe(1);
  const find = async () => (await admin.api(`/api/admin/questions?q=${tag}`)).data.questions;
  const [saved] = await find();
  expect(saved).toMatchObject({ status: "draft", correct: 2, difficulty: 3, options: ["One", "Two", "Three", "Four"], topic_id: "music" });
  expect((await admin.api("/api/admin/import", { text })).data.rows[0].duplicate).toBe(true);

  const edited = { topicId: "movies", text: `${tag} edited`, options: ["It's", "B", "C", "D"], correct: 0, difficulty: 1 };
  expect((await admin.api(`/api/admin/questions/${saved.id}`, edited, "PUT")).status).toBe(200);
  expect((await admin.api(`/api/admin/questions/${saved.id}`, { ...edited, options: ["B", "B", "C", "D"] }, "PUT")).status).toBe(400);

  await admin.api("/api/admin/status", { ids: [saved.id], status: "approved" });
  const guest = await Player.guest("Reporter");
  expect((await guest.api(`/api/questions/${saved.id}/report`, { reason: "wrong" })).status).toBe(200);
  await guest.api(`/api/questions/${saved.id}/report`, { reason: "unclear" });
  expect((await find())[0]).toMatchObject({ status: "approved", text: `${tag} edited`, correct: 0, reports: 1 });

  await admin.api("/api/admin/status", { ids: [saved.id], status: "disabled" }); // keep test questions out of real matches
  expect((await find())[0].status).toBe("disabled");
});

test("signing in keeps a guest's nickname and player", async () => {
  const p = await Player.guest("Keeper");
  expect((await p.api("/api/me", { nickname: "Keeper", avatar: 321 }, "PATCH")).status).toBe(200);
  await p.api("/api/me", { nickname: "Keeper", avatar: 5000 }, "PATCH"); // out of range, so ignored
  const before = (await p.api("/api/me")).data.user;
  expect(before.avatar).toBe(321);
  const email = `keeper-${Date.now()}@example.test`;
  await p.signIn(email);
  const after = (await p.api("/api/me")).data.user;
  expect(after).toMatchObject({ id: before.id, nickname: "Keeper", guest: false });

  const other = await Player.guest("Phone two");
  await other.signIn(email);
  expect((await other.api("/api/me")).data.user.id).toBe(before.id);
});
