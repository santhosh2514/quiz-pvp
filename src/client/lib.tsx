import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import type { Me, ServerMessage, TopicInfo } from "../shared/protocol";
import { calm } from "./fx";
import { type PosterName, Scene } from "./posters";

// ---- Server ----

export async function api<T = unknown>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      headers: options.body === undefined ? {} : { "content-type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new Error("Can't reach the game. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  // Cloudflare answers with its own error page once the daily request allowance runs out.
  if (!response.ok) throw new Error(data?.error ?? "We're taking a break. Back soon!");
  return data as T;
}

export function useLoad<T>(path: string) {
  const [state, set] = useState<{ path: string; data?: T; error?: string }>({ path });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let live = true;
    api<T>(path).then((data) => live && set({ path, data }), (e: Error) => live && set({ path, error: e.message }));
    return () => { live = false; };
  }, [path, turn]);
  const reload = useCallback(() => setTurn((t) => t + 1), []);
  return { ...(state.path === path ? state : { data: undefined, error: undefined }), reload };
}

/** Keeps a live connection open, reconnecting after drops, until the server ends it or the screen closes. */
export function useSocket(path: string, onMessage: (message: ServerMessage) => void) {
  const [online, setOnline] = useState(false);
  const [ended, setEnded] = useState<string | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const handler = useRef(onMessage);
  handler.current = onMessage;

  useEffect(() => {
    let stopped = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout>;
    const open = () => {
      const ws = new WebSocket(`${location.origin.replace("http", "ws")}${path}`);
      socket.current = ws;
      ws.onopen = () => { failures = 0; setOnline(true); };
      ws.onmessage = (event) => {
        const message: ServerMessage = JSON.parse(event.data);
        if (message.type === "error") { stopped = true; setEnded(message.message); }
        else if (!stopped) handler.current(message);
      };
      ws.onclose = (event) => {
        setOnline(false);
        if (stopped || event.code === 1000) return;
        if (event.code === 4001) return setEnded("You opened this match somewhere else.");
        if (++failures > 8) return setEnded("We lost the connection. Check your signal and try again.");
        timer = setTimeout(open, Math.min(4_000, 500 * failures));
      };
    };
    open();
    return () => { stopped = true; clearTimeout(timer); socket.current?.close(1000); };
  }, [path]);

  const send = useCallback((message: unknown) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message));
  }, []);
  return { online, ended, send };
}

// ---- Shared data ----

interface Shared { me: Me; topics: TopicInfo[]; refresh: () => Promise<void> }
const SharedContext = createContext<Shared>(null!);
export const SharedProvider = SharedContext.Provider;
export const useShared = () => useContext(SharedContext);

// ---- Navigation ----

const subscribe = (notify: () => void) => {
  addEventListener("popstate", notify);
  return () => removeEventListener("popstate", notify);
};
export const usePath = () => useSyncExternalStore(subscribe, () => location.pathname);

const depth = (path: string) => (["/", "/ranks", "/me"].includes(path) || path.startsWith("/ranks/") ? 0 : path.startsWith("/t/") ? 1 : 2);

/** Moves to another screen with a page turn, or with a clapperboard when a match begins. */
export function go(path: string, replace = false) {
  const kind = path.startsWith("/m/") ? "clap" : depth(path) < depth(location.pathname) ? "back" : depth(path) > depth(location.pathname) ? "deeper" : "side";
  history[replace ? "replaceState" : "pushState"](null, "", path);
  const show = () => { dispatchEvent(new PopStateEvent("popstate")); scrollTo(0, 0); };
  if (!document.startViewTransition || document.hidden || calm()) return show();
  document.documentElement.dataset.move = kind;
  const turn = document.startViewTransition(() => flushSync(show));
  // A second tap mid-turn skips the first animation, which rejects these; the screen itself has still changed.
  for (const promise of [turn.ready, turn.finished, turn.updateCallbackDone]) promise.catch(() => {});
}

export function Link({ to, children, ...rest }: { to: string; children: ReactNode; className?: string; "aria-label"?: string; "aria-current"?: "page"; style?: React.CSSProperties }) {
  return (
    <a {...rest} href={to} onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      if (to !== location.pathname) go(to);
    }}>{children}</a>
  );
}

// ---- Small pieces ----

export const Notice = ({ children }: { children: ReactNode }) => <p className="notice" role="alert">{children}</p>;

/** A full screen with one thing to say, set like a poster. */
export function Message({ title, poster = "villager", children }: { title: string; poster?: PosterName; children?: ReactNode }) {
  return <main className="message"><Print name={poster} live /><h1>{title}</h1>{children}</main>;
}

/** Artwork on its paper border. */
export const Print = ({ name, live, children }: { name: PosterName; live?: boolean; children?: ReactNode }) => (
  <div className="print"><Scene name={name} live={live} />{children}</div>
);

export function SignIn({ next = "/" }: { next?: string }) {
  const { me, refresh } = useShared();
  const [error, setError] = useState("");
  if (me.google) return <a className="button" href={`/api/auth/google?next=${encodeURIComponent(next)}`}>Sign in with Google</a>;
  if (!me.devLogin) return <p className="quiet">Sign-in isn't available yet.</p>;
  return (
    <form className="inline-form" onSubmit={async (e) => {
      e.preventDefault();
      const email = new FormData(e.currentTarget).get("email");
      try { await api("/auth/dev", { body: { email } }); await refresh(); if (next !== location.pathname) go(next); }
      catch (err) { setError((err as Error).message); }
    }}>
      <label htmlFor="dev-email">Test sign-in (localhost only)</label>
      <div><input id="dev-email" name="email" type="email" defaultValue="admin@example.test" required /><button className="button">Sign in</button></div>
      {error && <Notice>{error}</Notice>}
    </form>
  );
}
