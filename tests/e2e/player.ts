// A scripted player that talks to the running dev server exactly as the browser does.
import type { MatchView, ServerMessage } from "../../src/shared/protocol";

const ORIGIN = process.env.GAME_URL ?? "http://localhost:5173";
export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class Player {
  cookie = "";
  constructor(readonly name: string) {}

  static async guest(name: string) {
    const p = new Player(name);
    const r = await p.api("/api/guest", { nickname: name });
    if (r.status !== 200) throw new Error(`guest: ${r.status}`);
    return p;
  }
  async signIn(email: string) {
    const r = await this.api("/api/auth/dev", { email });
    if (r.status !== 200) throw new Error(`Dev sign-in failed (${r.status}). Is DEV_LOGIN=1 set in .dev.vars?`);
    return this;
  }

  async api(path: string, body?: unknown, method = body === undefined ? "GET" : "POST", origin = ORIGIN) {
    const response = await fetch(ORIGIN + path, {
      method, headers: { cookie: this.cookie, origin, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = response.headers.getSetCookie().filter((c) => c.startsWith("sid=") && !c.startsWith("sid=;"));
    if (set.length) this.cookie = set.at(-1)!.split(";")[0];
    return { status: response.status, data: await response.json().catch(() => null) as any };
  }

  socket(path: string) {
    // Node's WebSocket accepts headers as an extension to the browser API.
    return new WebSocket(ORIGIN.replace("http", "ws") + path, { headers: { cookie: this.cookie, origin: ORIGIN } } as never);
  }

  /** Waits for an opponent. With `botAt`, asks for a bot after that many milliseconds. */
  queue(topic: string, botAt?: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const ws = this.socket(`/ws/queue/${topic}`);
      if (botAt !== undefined) ws.onopen = () => setTimeout(() => ws.send('{"type":"bot"}'), botAt);
      ws.onmessage = (e) => {
        const m: ServerMessage = JSON.parse(e.data);
        if (m.type === "matched") resolve(m.matchId);
        if (m.type === "error") reject(new Error(m.message));
      };
      ws.onerror = () => reject(new Error("queue socket failed"));
    });
  }

  join(matchId: string) { return new Seat(this.socket(`/ws/match/${matchId}`)); }
}

export class Seat {
  states: MatchView[] = [];
  errors: string[] = [];
  rematchId: string | null = null;
  /** Decides each answer. The default always picks the first option. */
  strategy: (view: MatchView) => number | null = () => 0;
  private answered = -1;

  constructor(readonly ws: WebSocket) {
    ws.onmessage = (e) => {
      const m: ServerMessage = JSON.parse(e.data);
      if (m.type === "error") this.errors.push(m.message);
      if (m.type === "matched") this.rematchId = m.matchId;
      if (m.type !== "state") return;
      this.states.push(m.state);
      if (m.state.phase === "question" && this.answered !== m.state.round && m.state.yourPick === null) {
        this.answered = m.state.round;
        const pick = this.strategy(m.state);
        if (pick !== null) this.send({ type: "answer", round: m.state.round, pick });
      }
    };
  }
  get last() { return this.states.at(-1); }
  send(message: unknown) { this.ws.send(JSON.stringify(message)); }

  async until(done: (seat: this) => boolean, ms = 50_000) {
    const end = Date.now() + ms;
    while (!done(this)) {
      if (Date.now() > end) throw new Error(`Timed out. Last state: ${JSON.stringify(this.last)} errors: ${this.errors}`);
      await sleep(20);
    }
    return this.last!;
  }
  finished() { return this.until((s) => s.last?.phase === "finished"); }
}
