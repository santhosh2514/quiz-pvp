import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { cleanNickname, isAvatar } from "../shared/rules";
import { type App, createUser, devLoginOn, endSession, isAdmin, isLocal, randomId, signIn, startSession } from "./users";

export const auth = new Hono<App>();

const STATE = "oauth_state";
const safePath = (path: string | undefined) => (path && /^\/(?![/\\])/.test(path) ? path : "/");
const callbackUrl = (url: string) => new URL("/api/auth/google/callback", url).toString();
const nameFrom = (value: unknown) => cleanNickname([...String(value ?? "")].slice(0, 16).join("")) ?? "Player";

auth.get("/me", (c) => {
  const user = c.get("user");
  return c.json({
    user: user && { id: user.id, nickname: user.nickname, avatar: user.avatar, guest: !user.google_sub, admin: isAdmin(c.env, user) },
    google: !!c.env.GOOGLE_CLIENT_ID,
    devLogin: devLoginOn(c),
  });
});

auth.post("/guest", async (c) => {
  if (c.get("user")) return c.json({ error: "You already have a player" }, 409);
  const body = await c.req.json<{ nickname?: unknown; avatar?: unknown }>().catch(() => null);
  const nickname = cleanNickname(body?.nickname);
  if (!nickname) return c.json({ error: "Use 2 to 16 characters for your nickname" }, 400);
  await startSession(c, await createUser(c.env, nickname, undefined, isAvatar(body?.avatar) ? body.avatar : undefined));
  return c.json({ ok: true });
});

auth.patch("/me", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Choose a nickname first" }, 401);
  const body = await c.req.json<{ nickname?: unknown; avatar?: unknown }>().catch(() => null);
  const nickname = cleanNickname(body?.nickname);
  if (!nickname) return c.json({ error: "Use 2 to 16 characters for your nickname" }, 400);
  await c.env.DB.prepare("UPDATE users SET nickname = ?, avatar = ? WHERE id = ?")
    .bind(nickname, isAvatar(body?.avatar) ? body.avatar : user.avatar, user.id).run();
  return c.json({ ok: true });
});

auth.post("/signout", async (c) => {
  await endSession(c);
  return c.json({ ok: true });
});

auth.get("/auth/google", (c) => {
  if (!c.env.GOOGLE_CLIENT_ID) return c.text("Google sign-in is not set up", 503);
  const state = randomId();
  setCookie(c, STATE, `${state}:${safePath(c.req.query("next"))}`, {
    httpOnly: true, secure: !isLocal(c), sameSite: "Lax", path: "/api/auth", maxAge: 600,
  });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENT_ID, redirect_uri: callbackUrl(c.req.url), response_type: "code",
    scope: "openid email profile", state, prompt: "select_account",
  }).toString();
  return c.redirect(url.toString());
});

auth.get("/auth/google/callback", async (c) => {
  const saved = getCookie(c, STATE) ?? "";
  deleteCookie(c, STATE, { path: "/api/auth" });
  const split = saved.indexOf(":");
  const next = safePath(saved.slice(split + 1));
  const code = c.req.query("code");
  if (split < 1 || saved.slice(0, split) !== c.req.query("state") || !code) return c.redirect("/?signin=failed");

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code, client_id: c.env.GOOGLE_CLIENT_ID, client_secret: c.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: callbackUrl(c.req.url), grant_type: "authorization_code",
    }),
  });
  if (!response.ok) return c.redirect("/?signin=failed");
  const { id_token } = await response.json<{ id_token: string }>();
  // The token comes straight from Google over TLS, so its claims can be read without checking the signature.
  const payload = id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), (ch) => ch.charCodeAt(0))));
  if (claims.aud !== c.env.GOOGLE_CLIENT_ID || !claims.sub || !claims.email_verified) return c.redirect("/?signin=failed");
  await signIn(c, { sub: claims.sub, email: claims.email }, nameFrom(claims.given_name ?? claims.name));
  return c.redirect(next);
});

/** Test sign-in for local development. Needs DEV_LOGIN=1 and a localhost address. */
auth.post("/auth/dev", async (c) => {
  if (!devLoginOn(c)) return c.notFound();
  const { email } = await c.req.json<{ email?: unknown }>();
  if (typeof email !== "string" || !email.endsWith(".test")) return c.json({ error: "Use an address ending in .test" }, 400);
  await signIn(c, { sub: `dev:${email}`, email }, nameFrom(email.split("@")[0]));
  return c.json({ ok: true });
});
