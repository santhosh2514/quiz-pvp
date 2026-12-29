import type { Context, MiddlewareHandler } from "hono";
import { AVATARS } from "../shared/rules";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";

export interface User {
  id: string;
  nickname: string;
  avatar: number;
  google_sub: string | null;
  email: string | null;
  /** 1 when their address was added in the admin panel. */
  listed: number;
}
export type App = { Bindings: Env; Variables: { user: User | null } };

const COOKIE = "sid";
const SESSION_MS = 90 * 86_400_000;

export const isLocal = (c: Context<App>) => ["localhost", "127.0.0.1", "[::1]"].includes(new URL(c.req.url).hostname);
export const devLoginOn = (c: Context<App>) => c.env.DEV_LOGIN === "1" && isLocal(c);
/** The owners, from the ADMIN_EMAILS secret. They are always admins, and nobody can change that inside the game. */
export const ownerEmails = (env: Env) => (env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
/** Checked on every request, so adding or removing an admin takes effect at once. Only a Google sign-in counts. */
export const isAdmin = (env: Env, user: User | null) =>
  !!user?.email && !!user.google_sub && (!!user.listed || ownerEmails(env).includes(user.email.toLowerCase()));

export function randomId(bytes = 16): string {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hash(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const loadUser: MiddlewareHandler<App> = async (c, next) => {
  const token = getCookie(c, COOKIE);
  c.set("user", token
    ? await c.env.DB.prepare(
        "SELECT u.id, u.nickname, u.avatar, u.google_sub, u.email, EXISTS (SELECT 1 FROM admins a WHERE a.email = lower(u.email)) AS listed FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?",
      ).bind(await hash(token), Date.now()).first<User>()
    : null);
  await next();
};

export async function startSession(c: Context<App>, userId: string) {
  const token = randomId(32);
  await c.env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(await hash(token), userId, Date.now() + SESSION_MS).run();
  setCookie(c, COOKIE, token, { httpOnly: true, secure: !isLocal(c), sameSite: "Lax", path: "/", maxAge: SESSION_MS / 1000 });
}

export async function endSession(c: Context<App>) {
  const token = getCookie(c, COOKIE);
  if (token) await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await hash(token)).run();
  deleteCookie(c, COOKIE, { path: "/" });
}

export async function createUser(env: Env, nickname: string, google?: { sub: string; email: string }, avatar?: number): Promise<string> {
  const id = randomId();
  await env.DB.prepare("INSERT INTO users (id, nickname, avatar, google_sub, email, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(id, nickname, avatar ?? Math.floor(Math.random() * AVATARS), google?.sub ?? null, google?.email ?? null, Date.now()).run();
  return id;
}

/**
 * Signs in a verified identity. A guest playing on this device keeps their XP: the guest either
 * becomes the account, or is folded into the account that already exists.
 */
export async function signIn(c: Context<App>, google: { sub: string; email: string }, name: string) {
  const { DB } = c.env;
  const current = c.get("user");
  const guest = current && !current.google_sub ? current : null;
  const existing = await DB.prepare("SELECT id FROM users WHERE google_sub = ?").bind(google.sub).first<{ id: string }>();
  let userId: string;

  if (existing) {
    userId = existing.id;
    await DB.prepare("UPDATE users SET email = ? WHERE id = ?").bind(google.email, userId).run();
    if (guest) {
      await DB.batch([
        DB.prepare(
          "INSERT INTO topic_xp (user_id, topic_id, xp) SELECT ?1, topic_id, xp FROM topic_xp WHERE user_id = ?2 ON CONFLICT DO UPDATE SET xp = xp + excluded.xp",
        ).bind(userId, guest.id),
        DB.prepare("UPDATE match_players SET user_id = ? WHERE user_id = ?").bind(userId, guest.id),
        DB.prepare("DELETE FROM topic_xp WHERE user_id = ?").bind(guest.id),
        DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(guest.id),
        DB.prepare("DELETE FROM users WHERE id = ?").bind(guest.id),
      ]);
    }
  } else if (guest) {
    userId = guest.id;
    await DB.prepare("UPDATE users SET google_sub = ?, email = ? WHERE id = ?").bind(google.sub, google.email, userId).run();
  } else {
    userId = await createUser(c.env, name, google);
  }
  await endSession(c);
  await startSession(c, userId);
}
