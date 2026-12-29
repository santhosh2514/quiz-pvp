import { Hono } from "hono";
import type { AdminPerson } from "../shared/protocol";
import { type App, ownerEmails } from "./users";

/** Who may open the admin panel. Mounted inside /api/admin, so only admins get this far. */
export const admins = new Hono<App>();
const clean = (email: unknown) => (typeof email === "string" ? email.trim().toLowerCase() : "");

admins.get("/", async (c) => {
  const owners = ownerEmails(c.env);
  const { results } = await c.env.DB.prepare(
    `SELECT list.email, u.nickname, u.avatar FROM (
       SELECT value AS email, 0 AS added_at FROM json_each(?1) UNION ALL
       SELECT email, added_at FROM admins WHERE email NOT IN (SELECT value FROM json_each(?1))
     ) list LEFT JOIN users u ON lower(u.email) = list.email AND u.google_sub IS NOT NULL
     GROUP BY list.email ORDER BY list.added_at, list.email`,
  ).bind(JSON.stringify(owners)).all<Pick<AdminPerson, "email" | "nickname" | "avatar">>();
  const mine = clean(c.get("user")!.email);
  return c.json(results.map((r): AdminPerson => ({ ...r, owner: owners.includes(r.email), you: r.email === mine })));
});

admins.post("/", async (c) => {
  const email = clean((await c.req.json<{ email?: unknown }>().catch(() => null))?.email);
  if (email.length > 254 || !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email)) return c.json({ error: "Enter a full email address" }, 400);
  if (ownerEmails(c.env).includes(email)) return c.json({ error: "They're already an admin" }, 409);
  const { meta } = await c.env.DB.prepare("INSERT INTO admins (email, added_by, added_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING")
    .bind(email, c.get("user")!.id, Date.now()).run();
  return meta.changes ? c.json({ ok: true }) : c.json({ error: "They're already an admin" }, 409);
});

admins.delete("/", async (c) => {
  const email = clean((await c.req.json<{ email?: unknown }>().catch(() => null))?.email);
  if (ownerEmails(c.env).includes(email)) return c.json({ error: "The game's owner is always an admin" }, 400);
  if (email === clean(c.get("user")!.email)) return c.json({ error: "You can't remove yourself. Ask another admin." }, 400);
  const { meta } = await c.env.DB.prepare("DELETE FROM admins WHERE email = ?").bind(email).run();
  return meta.changes ? c.json({ ok: true }) : c.json({ error: "They're not an admin any more" }, 404);
});
