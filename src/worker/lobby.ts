import { DurableObject } from "cloudflare:workers";
import { BOT_AFTER_MS, BOT_OFFER_MS } from "../shared/rules";
import type { QueueMessage, ServerMessage } from "../shared/protocol";
import type { MatchPlayer } from "./match";
import { randomId } from "./users";

interface Waiting { player: MatchPlayer; topicId: string; since: number; matched: boolean }

/** One instance holds every queue. The queue is simply the set of open sockets, so it survives hibernation. */
export class Lobby extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const player: MatchPlayer = JSON.parse(decodeURIComponent(request.headers.get("x-player")!));
    const topicId = request.headers.get("x-topic")!;
    for (const { ws, info } of this.waiting()) {
      if (info.player.userId === player.userId) this.drop(ws, { type: "error", message: "You started searching in another tab" });
    }
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ player, topicId, since: Date.now(), matched: false } satisfies Waiting);

    const opponent = this.waiting().find(({ ws, info }) => ws !== server && info.topicId === topicId);
    if (opponent) this.ctx.waitUntil(this.start(topicId, [opponent.ws, server]));
    await this.schedule();
    return new Response(null, { status: 101, webSocket: client });
  }

  async alarm() {
    const due = this.waiting().filter(({ info }) => info.since + BOT_AFTER_MS <= Date.now());
    await Promise.all(due.map(({ ws, info }) => this.start(info.topicId, [ws])));
    await this.schedule();
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    let message: QueueMessage;
    try { message = JSON.parse(String(raw)); } catch { return; }
    if (message?.type !== "bot") return;
    // A second of slack, because the player's clock starts when the connection opens.
    const me = this.waiting().find((w) => w.ws === ws);
    if (!me || Date.now() < me.info.since + BOT_OFFER_MS - 1_000) return;
    await this.start(me.info.topicId, [ws]);
    await this.schedule();
  }
  webSocketClose(ws: WebSocket) { ws.close(); }

  private waiting() {
    return this.ctx.getWebSockets()
      .filter((ws) => ws.readyState === WebSocket.OPEN)
      .map((ws) => ({ ws, info: ws.deserializeAttachment() as Waiting | null }))
      .filter((w): w is { ws: WebSocket; info: Waiting } => !!w.info && !w.info.matched)
      .sort((a, b) => a.info.since - b.info.since);
  }

  private async schedule() {
    const next = this.waiting()[0];
    if (next) await this.ctx.storage.setAlarm(next.info.since + BOT_AFTER_MS);
    else await this.ctx.storage.deleteAlarm();
  }

  private async start(topicId: string, sockets: WebSocket[]) {
    // Mark first: other joins can run while the match is being created.
    const infos = sockets.map((ws) => {
      const info = ws.deserializeAttachment() as Waiting;
      ws.serializeAttachment({ ...info, matched: true });
      return info;
    });
    const matchId = randomId();
    try {
      await this.env.MATCH.get(this.env.MATCH.idFromName(matchId)).create({
        id: matchId, mode: sockets.length === 2 ? "queue" : "bot", topicId, players: infos.map((i) => i.player),
      });
      for (const ws of sockets) this.drop(ws, { type: "matched", matchId });
    } catch (error) {
      console.error("Could not create match", error);
      for (const ws of sockets) this.drop(ws, { type: "error", message: "Couldn't start the match. Please try again." });
    }
  }

  private drop(ws: WebSocket, message: ServerMessage) {
    try {
      ws.send(JSON.stringify(message));
      ws.close(1000);
    } catch { /* already gone */ }
  }
}
