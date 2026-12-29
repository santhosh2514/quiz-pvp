import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Me, ServerMessage, TopicInfo } from "../shared/protocol";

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

export function go(path: string, replace = false) {
  history[replace ? "replaceState" : "pushState"](null, "", path);
  dispatchEvent(new PopStateEvent("popstate"));
  scrollTo(0, 0);
}

export function Link({ to, children, ...rest }: { to: string; children: ReactNode; className?: string; "aria-label"?: string; "aria-current"?: "page"; style?: React.CSSProperties }) {
  return (
    <a {...rest} href={to} onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      go(to);
    }}>{children}</a>
  );
}

// ---- Pictures ----

const ICONS: Record<string, ReactNode> = {
  movies: <><path d="M8 26h48v28H8z" /><path d="m7 21 45-13 2.500 8.500-45 13z" /><path className="cut" d="m17 18 7 7M29 14.500l7 7M41 11l7 7M26 34l14 7-14 7z" /></>,
  cricket: <><path d="M44 6 50 12 41 21 46 26 22 54Q14 60 8 54 4 48 10 40L35 15 38 18Z" /><circle cx="50" cy="46" r="9" /><path className="cut" d="M45 40q5 6 9 12" /></>,
  music: <><path d="M22 12 54 6v36h-6V19l-20 4v25h-6z" /><ellipse cx="19" cy="49" rx="10" ry="8" /><ellipse cx="45" cy="43" rx="10" ry="8" /></>,
  random: <><rect x="9" y="9" width="46" height="46" rx="10" /><g className="cut dot"><circle cx="22" cy="22" r="4.500" /><circle cx="42" cy="22" r="4.500" /><circle cx="32" cy="32" r="4.500" /><circle cx="22" cy="42" r="4.500" /><circle cx="42" cy="42" r="4.500" /></g></>,
};
export const TopicIcon = ({ id }: { id: string }) => <svg className="topic-icon" viewBox="0 0 64 64" aria-hidden>{ICONS[id] ?? ICONS.random}</svg>;

const FACE_COLOURS = ["#ff7a59", "#ffc531", "#39c98a", "#35b5e5", "#8f6bff", "#f56bb0", "#9bd13c", "#ff9f43"];
const EYES = [
  <><circle cx="22" cy="28" r="4" /><circle cx="42" cy="28" r="4" /></>,
  <><path d="M17 30q5-8 10 0M37 30q5-8 10 0" className="line" /></>,
  <><rect x="15" y="22" width="14" height="10" rx="4" /><rect x="35" y="22" width="14" height="10" rx="4" /><path d="M29 26h6" className="line" /></>,
  <><circle cx="22" cy="28" r="4" /><path d="M37 28h10" className="line" /></>,
];
const MOUTHS = [
  <path d="M22 42q10 10 20 0" className="line" />, <path d="M22 40h20q-2 11-10 11t-10-11z" />,
  <path d="M25 45h14" className="line" />, <circle cx="32" cy="45" r="4.500" />,
];
export function Avatar({ n, bot }: { n: number; bot?: boolean }) {
  return (
    <svg className="avatar" viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx={bot ? 10 : 32} fill={bot ? "#c9c4da" : FACE_COLOURS[n % 8]} />
      {EYES[bot ? 2 : (n >> 3) % 4]}{MOUTHS[bot ? 2 : (n >> 5) % 4]}
    </svg>
  );
}

// ---- Small pieces ----

export const Notice = ({ children }: { children: ReactNode }) => <p className="notice" role="alert">{children}</p>;

export function Message({ title, children }: { title: string; children?: ReactNode }) {
  return <main className="message"><h1>{title}</h1>{children}</main>;
}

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
