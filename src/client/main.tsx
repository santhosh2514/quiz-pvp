import "@fontsource-variable/rubik";
import "@fontsource/caprasimo/latin-400.css";
import { lazy, type ReactNode, StrictMode, Suspense, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Me, TopicInfo } from "../shared/protocol";
import { Backdrop } from "./art";
import { api, go, Link, Message, SharedProvider, usePath } from "./lib";
import { Challenge } from "./pages/Challenge";
import { Category, Home, Topic } from "./pages/Home";
import { Match } from "./pages/Match";
import { NeedsPlayer } from "./pages/NeedsPlayer";
import { Privacy } from "./pages/Privacy";
import { Profile } from "./pages/Profile";
import { Queue } from "./pages/Queue";
import { Ranks } from "./pages/Ranks";
import { listenForTaps } from "./sound";
import "./styles.css";

const Admin = lazy(() => import("./admin/Admin"));

const Paper = ({ children }: { children: ReactNode }) => <><Backdrop />{children}</>;

function Screen() {
  const [, page = "", id = ""] = usePath().split("/");
  switch (page) {
    case "": return <Paper><Home /></Paper>;
    case "g": return <Paper><Category id={id} /></Paper>;
    case "t": return <Topic id={id} />;
    case "play": return <NeedsPlayer><Queue key={id} topicId={id} /></NeedsPlayer>;
    case "m": return <NeedsPlayer><Match key={id} id={id} /></NeedsPlayer>;
    case "c": return <Challenge key={id} id={id} />;
    case "ranks": return <Paper><Ranks board={id || "overall"} /></Paper>;
    case "me": return <NeedsPlayer><Paper><Profile /></Paper></NeedsPlayer>;
    case "privacy": return <Paper><Privacy /></Paper>;
    case "admin": return <Suspense><Admin page={id} /></Suspense>;
    default: return <Message title="There's nothing here" poster="couple"><Link to="/" className="button">Go to topics</Link></Message>;
  }
}

/** Opens the loading screen once its title has landed and the first pictures are in. A match in play isn't kept waiting. */
async function raiseCurtain() {
  const boot = document.getElementById("boot");
  if (!boot || boot.classList.contains("done")) return;
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  if (!location.pathname.startsWith("/m/")) {
    const pictures = [...document.querySelectorAll<HTMLImageElement>("main img")].slice(0, 6).map((img) => img.decode().catch(() => {}));
    const landed = Promise.all(boot.querySelector(".word")!.getAnimations().map((a) => a.finished));
    await Promise.race([Promise.all([landed.then(() => wait(250)), document.fonts.ready, ...pictures]), wait(1800)]);
    // Drawing the page for the first time can stall a slow phone. Let that pass before anything moves.
    // A hidden tab draws no frames at all, so never wait on one for long.
    const frame = () => Promise.race([new Promise((resolve) => requestAnimationFrame(resolve)), wait(250)]).then(() => performance.now());
    const giveUp = performance.now() + 700;
    for (let calm = 0, last = await frame(); calm < 4 && last < giveUp;) { const now = await frame(); calm = now - last < 28 ? calm + 1 : 0; last = now; }
  }
  boot.classList.add("go", "done");
  await wait(600);
  boot.remove();
}

function App() {
  const [shared, setShared] = useState<{ me: Me; topics: TopicInfo[] } | null>(null);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      const [me, topics] = await Promise.all([api<Me>("/me"), api<TopicInfo[]>("/topics")]);
      setShared({ me, topics });
      setError("");
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const ready = !!shared || !!error;
  useEffect(() => { if (ready) void raiseCurtain(); }, [ready]);

  if (error && !shared) {
    return <Message title="We'll be right back"><p>{error}</p><button className="button" onClick={refresh}>Try again</button></Message>;
  }
  if (!shared) return null; // The loading screen in index.html covers this.
  if (new URLSearchParams(location.search).has("signin")) {
    return <Message title="Sign-in didn't finish"><p>Nothing was changed. You can try again or keep playing as a guest.</p>
      <button className="button" onClick={() => { go("/me", true); setShared({ ...shared }); }}>Continue</button></Message>;
  }
  return <SharedProvider value={{ ...shared, refresh }}><Screen /></SharedProvider>;
}

listenForTaps();
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
