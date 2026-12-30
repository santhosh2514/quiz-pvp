# Quiz duel game: version 1 spec

A public, mobile-first web game. Two players answer the same seven questions at the same time, and speed matters. Version 1 is a proof of concept that must run on free infrastructure.

Items marked **(proposed)** are defaults chosen while writing this spec, not decisions the owner has confirmed.

## 1. Match rules

- 7 questions, 4 options each, 10 seconds per question. About 2 minutes in total.
- A correct answer earns 10 points plus up to 10 for speed. A wrong or missed answer earns 0.
- The last question is worth double. Maximum match score: 160.
- Both players see the same questions and the same option order.
- The round ends when both have answered or time runs out. Both picks and the correct answer are then shown for about 2 seconds.
- Equal scores are a draw.
- **Disconnects:** the match continues. Missed questions score 0, and the player can rejoin at the current question. If both players leave, the match is abandoned and earns nothing (proposed).

## 2. Topics and matchmaking

- The game is KollyQuiz. Players pick a shelf (Movies, Music, or Cricket), then a pack such as Kollywood Mix or Vada Chennai. Tamil cinema and music fans are the first audience.
- Each pack has its own question bank, queue and weekly board. A match shuffles 7 questions from that bank, preferring ones the players have not just seen. When the bank has bonus questions, the last round uses one of those.
- Players are paired first come, first served. Skill matching waits until there are enough players (proposed).
- After 30 seconds without an opponent, the player can choose to play a bot straight away. After 60 seconds a bot is sent automatically.
- Bots are always labelled as bots. They answer at human-like speeds and get some questions wrong, with difficulty tied to the player's level (proposed).

## 3. Friend challenges

- "Challenge" creates a private room and a link to share.
- Challenges are live only. The room stays open for 10 minutes.
- A friend who arrives late sees who challenged them and a "challenge back" button.
- Friends can play as guests. The results screen offers a rematch.

## 4. Accounts

- Guests choose a nickname and play straight away.
- Google sign-in is offered after a match. It saves progress and is required to appear on leaderboards.
- Signing in keeps the XP earned as a guest on that device (proposed).

## 5. Leaderboards and levels

- Weekly boards: one per topic and one overall. Reset is Monday 00:00 India time (proposed).
- Random matches count toward the overall board only, and have their own XP level (proposed).
- Leaderboard points = match score + 100 for a win or 50 for a draw (proposed).

| Match type | Leaderboard points | Daily limit |
|---|---|---|
| Live human | 100% | First 3 matches against the same opponent (proposed) |
| Bot | 25% | First 10 bot matches |

The same-opponent limit stops two friends trading wins to climb the board. Friend matches against guests share one limit of 3 a day, because a guest can take a new name at any time.

- XP is earned in every completed match and never resets. It raises the level for that topic.
- Each topic has a few titles unlocked by level. This stays light in version 1.

## 6. Admin panel

- Only admins can open it. The server checks this on every request, so a removed admin loses access straight away.
- The **Admins** page lists the admins, and any admin can add or remove others by Google email address. Someone can be added before they first sign in.
- The owner is set outside the game (`ADMIN_EMAILS`) and can't be removed. Admins can't remove themselves.
- Add, edit, disable and search questions, with filters for topic, difficulty and status.
- Bulk import by pasting or uploading CSV or JSON, such as questions generated in an AI tool. The panel provides a prompt to copy that produces the right format.
- Import checks: exactly 4 different options, one correct answer, length limits, and a warning for likely duplicates.
- Imported questions start as **drafts**. Only approved questions appear in matches.
- Each question shows how often it was played and answered correctly, which exposes wrong or badly pitched questions.
- Players can report a question from the results screen (proposed).
- Target: about 200 approved questions per topic, 600 in total.
- Player-submitted questions come in version 2. The database records a source and status for each question so they can join the same review queue.

## 7. Screens and look

Home (topic tiles, Random, challenge) > Finding opponent > Versus intro > Match > Results > Leaderboard > Profile. The admin panel is separate and suits a desktop screen.

The look is a retro film poster: cream paper, warm print colours, gradients and flat faceless figures.

- **Nine film-style pictures**, supplied by the owner, show faceless figures that recall well-known Tamil screen characters. The game never names a film or an actor beside them. Confirm the rights to the pictures, and to the likenesses, before a public launch.
- The home page is built around KollyQuiz: its pictures take turns behind Play Movies and Play Music, with shelves for Movies, Music and Cricket below.
- The film pictures appear in Movies and Music packs. Cricket has scenes of its own, with no people in them.
- Each question in a match gets a different picture where the topic has enough of them. Player avatars are faces cut from the pictures. The bot is always tinted blue-green.
- Both avatars and scores sit at the top, with the countdown between them, a tug-of-war bar and a mark for each round.
- Large answer buttons sit within thumb reach. Right and wrong states don't rely on colour alone.
- Every beat has a sound, a movement and (on Android) a vibration. Sound and vibration can be switched off, and the game respects the device's reduced-motion setting.
- Cheers for right answers grow with the run of right answers. All wording in the game is in English.

**Reasons to come back:** a poster collection that unlocks with total XP, level-ups with titles, day and win streaks, and the next goal shown after every match. No paid boosts, fake opponents or losses for staying away: a missed day only resets the day streak.

Questions are text only in version 1. Film stills, posters and song clips raise copyright and storage issues.

## 8. Technical design

| Part | Choice |
|---|---|
| Front end | React, TypeScript and Vite, installable to the home screen |
| Server | Cloudflare Workers |
| Live match | One Durable Object per match, over WebSockets |
| Matchmaking | One Durable Object holding the queues |
| Database | Cloudflare D1 |
| Sign-in | Google OAuth |

- The server owns the questions, timer and score. The correct answer is never sent before the player has answered or the round has closed.
- Match state stays in the match's Durable Object. Results are saved to D1 once, at the end.
- Match servers should sleep between messages and use alarms for round timers, to save free compute time.

**Data:** users, topics, questions, matches, match players, weekly scores, topic XP, question reports.

**Free capacity (estimate, not load-tested):** roughly 1,900 matches a day. The match servers are built to sleep between messages, so the tightest limit is 100,000 storage writes a day at about 52 writes per match. If they stayed awake throughout, compute time would cap it at about 800. When a daily limit is reached, the affected operations fail until 00:00 UTC. The app shows a friendly "back soon" screen.

## 9. Risks

1. **Few live opponents.** Most early matches will be against bots. Friend challenges are the main way to get human matches.
2. **Repeated questions.** A regular player exhausts 200 questions in about 29 matches, sooner with random repeats. Recently seen questions should be avoided.
3. **Wrong answers in AI-written questions.** Cricket records go out of date, so questions should state a date or avoid "current" facts.
4. **Looking up answers.** The 10-second timer limits this but doesn't prevent it.

## 10. Build order

1. **Playable core:** admin panel, question import, and a full match against a bot.
2. **Live play:** matchmaking, human matches, disconnect and rejoin.
3. **Friend challenges:** rooms, links, rematch.
4. **Accounts and rankings:** Google sign-in, weekly leaderboards, XP and titles.
5. **Launch:** 600 approved questions, load test, usage-limit screen, deployment.

## 11. Not in version 1

Player-submitted questions, play-later challenges, power-ups, chat, push notifications, image or audio questions, skill-based matching, payments, native apps.

## 12. Still open

- The game is named KollyQuiz. The live address still uses the older CineBattle hostname.
