import { DurableObject } from "cloudflare:workers";
import {
  ABANDON_MS, INTRO_MS, planBot, pointsFor, QUESTION_MS, REVEAL_MS, ROOM_MS, ROUNDS, SPLASH_MS, titleFor,
} from "../shared/rules";
import type { ChallengeInfo, ClientMessage, MatchView, Mode, Pair, Phase, SeatResult, ServerMessage } from "../shared/protocol";
import { levelOf, pickQuestions, saveMatch, type StoredQuestion } from "./results";
import { randomId } from "./users";

export interface MatchPlayer { userId: string | null; nickname: string; avatar: number }
interface Answer { pick: number; points: number }
interface Setup { id: string; mode: Mode; topicId: string; players: MatchPlayer[] }

interface State extends Setup {
  levels: number[];
  category?: string;
  phase: Phase;
  round: number;
  roundStartedAt: number;
  /** When the current phase is over. */
  endsAt: number;
  questions: StoredQuestion[];
  answers: Pair<(Answer | null)[]>;
  bot: { pick: number; at: number } | null;
  /** Since when no human has been connected. */
  emptySince: number | null;
  results: (SeatResult & { guest: boolean })[] | null;
  rematch: Pair<boolean>;
  rematchId: string | null;
}

const BOT_NAMES = ["Pixel", "Gizmo", "Turbo", "Widget", "Sprocket", "Beep", "Rusty", "Cog"];
const JOIN_MS = 10_000;
const KEEP_MS = 24 * 3_600_000;
const OVER: Phase[] = ["finished", "abandoned", "expired"];

/**
 * One match. The server owns the questions, clock and score. State is saved on every change and
 * timed with alarms, so the object can sleep between messages.
 */
export class Match extends DurableObject<Env> {
  private s: State | undefined;
  private starting = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => { this.s = await ctx.storage.get<State>("state"); });
  }

  // ---- Called by the worker, the lobby and other matches ----

  async create(setup: Setup) {
    if (this.s) return;
    const now = Date.now();
    this.s = {
      ...setup, levels: [], phase: "waiting", round: 0, roundStartedAt: 0,
      // A challenge room has one player until a friend arrives; everything else starts almost at once.
      endsAt: now + (setup.mode === "friend" && setup.players.length === 1 ? ROOM_MS : JOIN_MS),
      questions: [], answers: [[], []], bot: null, emptySince: now, results: null, rematch: [false, false], rematchId: null,
    };
    await this.save();
  }

  info(userId: string | null): ChallengeInfo | null {
    const s = this.s;
    if (!s || s.mode !== "friend") return null;
    const yours = !!userId && s.players.some((p) => p.userId === userId);
    return {
      hostNickname: s.players[0].nickname, hostAvatar: s.players[0].avatar, topicId: s.topicId, yours,
      status: s.phase === "expired" || (s.phase === "waiting" && s.endsAt <= Date.now()) ? "expired" : s.players.length > 1 ? "taken" : "open",
    };
  }

  async fetch(request: Request): Promise<Response> {
    const s = this.s;
    const player: MatchPlayer = JSON.parse(decodeURIComponent(request.headers.get("x-player")!));
    const { 0: client, 1: server } = new WebSocketPair();
    const refuse = (message: string) => {
      server.accept();
      server.send(JSON.stringify({ type: "error", message } satisfies ServerMessage));
      server.close(1000);
      return new Response(null, { status: 101, webSocket: client });
    };
    if (!s) return refuse("This match doesn't exist or has been cleared");

    let seat = s.players.findIndex((p) => p.userId === player.userId);
    if (seat < 0) {
      if (s.mode !== "friend" || s.players.length > 1 || s.phase !== "waiting" || s.endsAt <= Date.now()) {
        return refuse("This match is already full or over");
      }
      seat = s.players.push(player) - 1;
    }
    for (const old of this.sockets(seat)) old.close(4001, "Opened somewhere else");
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(seat);
    s.emptySince = null;
    await this.save();

    // A challenge room has nobody to play until the friend takes the second seat.
    const full = s.mode === "bot" || s.players.length === 2;
    if (s.phase === "waiting" && full && s.players.every((p, i) => !p.userId || this.sockets(i).length)) await this.start();
    else this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }

  // ---- Socket events ----

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const s = this.s;
    const seat = ws.deserializeAttachment() as 0 | 1;
    if (!s || typeof raw !== "string" || raw.length > 200) return;
    let message: ClientMessage;
    try { message = JSON.parse(raw); } catch { return; }

    if (message?.type === "answer") {
      const now = Date.now();
      const valid = s.phase === "question" && message.round === s.round && !s.answers[seat][s.round]
        && now <= s.endsAt && [0, 1, 2, 3].includes(message.pick);
      if (valid) await this.answer(seat, message.pick, now);
    } else if (message?.type === "rematch" && s.phase === "finished" && s.mode !== "bot" && !s.rematchId && !s.rematch[seat]) {
      s.rematch[seat] = true;
      if (s.rematch[0] && s.rematch[1]) {
        s.rematchId = randomId();
        await this.env.MATCH.get(this.env.MATCH.idFromName(s.rematchId))
          .create({ id: s.rematchId, mode: "friend", topicId: s.topicId, players: s.players });
        this.send(this.sockets(), { type: "matched", matchId: s.rematchId });
      }
      await this.save();
      this.broadcast();
    }
  }

  async webSocketClose(ws: WebSocket) {
    ws.close();
    await this.left(ws);
  }
  async webSocketError(ws: WebSocket) { await this.left(ws); }

  private async left(ws: WebSocket) {
    const s = this.s;
    if (!s || OVER.includes(s.phase)) return this.broadcast(ws);
    if (!this.sockets().some((other) => other !== ws)) {
      s.emptySince = Date.now();
      await this.save();
    }
    this.broadcast(ws);
  }

  // ---- Clock ----

  async alarm(info?: AlarmInvocationInfo) {
    const s = this.s;
    if (!s) return;
    const now = Date.now();
    if (now < this.nextAlarm()) return this.save(); // an old alarm: set the right one again

    if (OVER.includes(s.phase)) {
      this.s = undefined;
      for (const ws of this.sockets()) ws.close(1000);
      await this.ctx.storage.deleteAll();
      return;
    }
    if (s.phase === "waiting") {
      if (s.players.length < 2 && s.mode === "friend") return this.end("expired");
      return this.sockets().length ? this.start() : this.end("abandoned");
    }
    if (!this.sockets().length) s.emptySince ??= now; // a server restart drops everyone without a close event
    if (s.emptySince !== null && now - s.emptySince >= ABANDON_MS) return this.end("abandoned");

    if (s.phase === "intro") return this.ask(0);
    if (s.phase === "question") {
      if (s.bot && now < s.endsAt) return this.answer(1, s.bot.pick, now);
      return this.reveal();
    }
    if (s.round + 1 < ROUNDS) return this.ask(s.round + 1);
    await this.finish(info?.retryCount ?? 0);
  }

  private nextAlarm(): number {
    const s = this.s!;
    return s.phase === "question" && s.bot ? Math.min(s.bot.at, s.endsAt) : s.endsAt;
  }

  // ---- Match flow ----

  private async start() {
    const s = this.s!;
    if (this.starting) return;
    this.starting = true;
    try {
      if (s.players.length === 1) {
        const name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
        s.players.push({ userId: null, nickname: name, avatar: Math.floor(Math.random() * 1000) });
      }
      const db = this.env.DB;
      s.category = await db.prepare("SELECT category FROM topics WHERE id = ?").bind(s.topicId).first<string>("category") ?? undefined;
      const levels = await Promise.all(s.players.map((p) => (p.userId ? levelOf(db, p.userId, s.topicId) : 0)));
      s.levels = levels.map((level) => level || Math.max(...levels));
      s.questions = await pickQuestions(db, s.topicId, s.players.flatMap((p) => p.userId ?? []));
      s.phase = "intro";
      s.endsAt = Date.now() + INTRO_MS;
      await this.save();
      this.broadcast();
    } catch (error) {
      console.error("Could not start match", error);
      this.send(this.sockets(), { type: "error", message: "Couldn't start the match. Please try again." });
      await this.end("abandoned");
    } finally {
      this.starting = false;
    }
  }

  private async ask(round: number) {
    const s = this.s!;
    const now = Date.now();
    const question = s.questions[round];
    s.phase = "question";
    s.round = round;
    s.roundStartedAt = now;
    s.endsAt = now + QUESTION_MS;
    if (s.mode === "bot") {
      const plan = planBot(s.levels[0], question.difficulty, question.correct);
      s.bot = { pick: plan.pick, at: now + plan.delayMs };
    }
    await this.save();
    this.broadcast();
  }

  private async answer(seat: 0 | 1, pick: number, now: number) {
    const s = this.s!;
    s.answers[seat][s.round] = {
      pick, points: pointsFor(pick === s.questions[s.round].correct, now - s.roundStartedAt, s.round),
    };
    if (seat === 1) s.bot = null;
    if (s.answers[1 - seat][s.round]) return this.reveal();
    await this.save();
    this.broadcast();
  }

  private async reveal() {
    const s = this.s!;
    for (const seat of [0, 1] as const) s.answers[seat][s.round] ??= null;
    s.bot = null;
    s.phase = "reveal";
    s.endsAt = Date.now() + REVEAL_MS + (s.round + 1 < ROUNDS ? SPLASH_MS : 0);
    await this.save();
    this.broadcast();
  }

  private async finish(retries: number) {
    const s = this.s!;
    try {
      s.results = await saveMatch(this.env.DB, {
        id: s.id, mode: s.mode, topicId: s.topicId, endedAt: s.endsAt,
        questions: s.questions.map((q, round) => {
          // Only human answers count towards a question's statistics.
          const answers = s.players.flatMap((p, seat) => (p.userId ? s.answers[seat][round] ?? [] : []));
          return { id: q.id, answered: answers.length, right: answers.filter((a) => a.pick === q.correct).length };
        }),
        players: s.players.map((p, seat) => ({ userId: p.userId, nickname: p.nickname, score: this.score(seat) })),
      });
    } catch (error) {
      if (retries < 3) throw error; // the alarm runs again shortly
      console.error("Could not save match", error); // show the scores anyway
    }
    await this.end("finished");
  }

  private async end(phase: "finished" | "abandoned" | "expired") {
    const s = this.s!;
    s.phase = phase;
    s.endsAt = Date.now() + KEEP_MS;
    await this.save();
    this.broadcast();
  }

  // ---- Helpers ----

  private async save() {
    await this.ctx.storage.put("state", this.s!);
    await this.ctx.storage.setAlarm(this.nextAlarm());
  }

  private sockets(seat?: number): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) =>
      ws.readyState === WebSocket.OPEN && (seat === undefined || ws.deserializeAttachment() === seat));
  }

  private score(seat: number, rounds = ROUNDS): number {
    return this.s!.answers[seat].slice(0, rounds).reduce((sum, a) => sum + (a?.points ?? 0), 0);
  }

  private send(sockets: WebSocket[], message: ServerMessage) {
    const text = JSON.stringify(message);
    for (const ws of sockets) try { ws.send(text); } catch { /* closing */ }
  }

  private broadcast(except?: WebSocket) {
    if (!this.s) return;
    const open = this.sockets().filter((ws) => ws !== except);
    const online = new Set(open.map((ws) => ws.deserializeAttachment() as number));
    for (const ws of open) this.send([ws], { type: "state", state: this.view(ws.deserializeAttachment() as 0 | 1, online) });
  }

  /** What one seat may see. Correct answers and the opponent's result stay hidden until they are due. */
  private view(you: 0 | 1, online: Set<number>): MatchView {
    const s = this.s!;
    const them = (1 - you) as 0 | 1;
    const inRound = s.phase === "question" || s.phase === "reveal";
    const closed = s.phase === "reveal";
    const question = inRound ? s.questions[s.round] : null;
    const mine = inRound ? s.answers[you][s.round] ?? null : null;
    const theirs = inRound ? s.answers[them][s.round] ?? null : null;

    const player = (seat: number) => {
      const p = s.players[seat];
      if (!p) return null;
      const level = s.levels[seat] ?? 1;
      return {
        nickname: p.nickname, avatar: p.avatar, bot: !p.userId, level, title: titleFor(s.topicId, level, s.category),
        connected: !p.userId || online.has(seat),
      };
    };
    const scores: Pair<number> = [0, 0];
    scores[you] = this.score(you);
    scores[them] = this.score(them, s.phase === "question" ? s.round : ROUNDS);

    const started = !["waiting", "intro"].includes(s.phase);
    const marked = (seat: 0 | 1, current: boolean) => s.questions.slice(0, started ? s.round + (current ? 1 : 0) : 0)
      .map((q, r) => s.answers[seat][r]?.pick === q.correct);
    const settled = s.phase !== "question";
    const marks: Pair<boolean[]> = [[], []];
    marks[you] = marked(you, settled || !!mine);
    marks[them] = marked(them, settled);
    const gains: Pair<number | null> = [null, null];
    if (mine || closed) gains[you] = mine?.points ?? 0;
    if (closed) gains[them] = theirs?.points ?? 0;

    return {
      id: s.id, mode: s.mode, topicId: s.topicId, phase: s.phase, you, players: [player(0), player(1)], scores,
      round: s.round, remainingMs: Math.max(0, s.endsAt - Date.now()),
      question: question && { text: question.text, options: question.options, topicId: question.topicId, bonus: question.bonus },
      marks, gains,
      yourPick: mine?.pick ?? null,
      opponentAnswered: !!theirs,
      correct: question && (mine || closed) ? question.correct : null,
      opponentPick: closed ? theirs?.pick ?? null : null,
      result: s.results?.[you] ?? null,
      review: s.phase === "finished"
        ? s.questions.map((q, r) => ({
            id: q.id, text: q.text, options: q.options, correct: q.correct,
            picks: [s.answers[0][r]?.pick ?? null, s.answers[1][r]?.pick ?? null],
          }))
        : null,
      rematch: s.rematch,
    };
  }
}
