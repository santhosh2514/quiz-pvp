# KollyQuiz

A mobile-first, two-player live quiz. Pick Movies or Music, then a pack such as Kollywood Mix or Vada Chennai. Seven questions, ten seconds each, faster answers score more. The last round is a bonus question and counts double.

Runs on Cloudflare's free plan: Workers, Durable Objects for matchmaking and live matches, and D1 for the database. The pages are React and Vite.

## Run it locally

Needs Node 24 or newer.

```sh
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate:local
npm run db:seed:local
npm run dev
```

Open http://localhost:5173. To play yourself, open a second window in private browsing and pick the same topic within 60 seconds. After 30 seconds you can ask for a bot instead.

For the admin panel, open http://localhost:5173/admin and use the test sign-in with `admin@example.test`. The test sign-in only works on localhost with `DEV_LOGIN=1`.

If Windows reports an internal error from the database, the folder path is probably too long. Use a shorter folder, or set `STATE_DIR=C:/some/short/folder` in `.env.local` for `npm run dev`. The two `db:` commands then need the same folder: pass `-- --persist-to C:/some/short/folder` to the migrate command, and set `STATE_DIR` in the shell for the seed command.

## Checks

```sh
npm run typecheck
npm test            # rules and question import
npm run test:e2e    # real matches against the running dev server, about a minute
```

## Put it online

1. `npx wrangler login`
2. `npx wrangler d1 create cinebattle`, then copy the printed `database_id` into `wrangler.jsonc`.
3. `npm run db:migrate:remote`, then `npm run db:seed:remote` to add the starter questions, already approved.
4. `npm run deploy`. The game now works for guests. The steps below add sign-in, leaderboards and the admin panel.
5. In Google Cloud, create an OAuth client (web application) with the redirect address `https://<your-site>/api/auth/google/callback`.
6. Run `npx wrangler secret put` for each of `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `ADMIN_EMAILS` (comma-separated Google addresses of the owners, who can add more admins inside the game). Don't set `DEV_LOGIN`.
7. Sign in and open `/admin` to add a pack, then review, add or import questions. A pack opens once it has 7 approved questions. Mark a few as bonus so the last round can use them.

## Where things are

| Path | What it holds |
|---|---|
| `src/shared/rules.ts` | Scoring, limits, levels, titles, bot skill, app name |
| `src/worker/match.ts` | One live match: clock, answers, rejoining, challenge rooms |
| `src/worker/lobby.ts` | Matchmaking queues and the bot fallback |
| `src/worker/results.ts` | Question picking and saving results |
| `src/worker/admin.ts`, `admins.ts` | Admin panel API, and who may use it |
| `src/client/pages/` | Game screens |
| `src/client/posters/art/`, `faces/` | The nine film pictures, and the avatar faces cut from them |
| `src/client/posters/index.tsx` | Which topic uses which picture, their colours and unlock order |
| `src/client/posters/cricket.tsx`, `random.tsx` | The scenes for Cricket and Random, which have no film pictures |
| `src/client/avatars.tsx` | Player avatars and the versus screen |
| `src/client/sound.ts` | Sound effects (made in code, no audio files) and vibration |
| `src/client/fx.ts` | Confetti and counting numbers |
| `src/client/styles.css` | Colours, layout and all motion |
| `src/client/admin/` | Admin panel |
| `migrations/` | Database tables |
