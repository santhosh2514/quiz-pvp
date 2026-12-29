import "@fontsource-variable/rubik";
import "@fontsource/caprasimo/latin-400.css";
import { lazy, type ReactNode, StrictMode, Suspense, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Me, TopicInfo } from "../shared/protocol";
import { Backdrop } from "./art";
import { api, go, Link, Message, SharedProvider, usePath } from "./lib";
import { Challenge } from "./pages/Challenge";
import { Home, Topic } from "./pages/Home";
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
    case "t": return <Topic id={id} />;
    case "play": return <NeedsPlayer><Queue key={id} topicId={id} /></NeedsPlayer>;
    case "m": return <NeedsPlayer><Match key={id} id={id} /></NeedsPlayer>;
    case "c": return <Challenge key={id} id={id} />;
    case "ranks": return <Paper><Ranks board={id || "overall"} /></Paper>;
    case "me": return <NeedsPlayer><Paper><Profile /></Paper></NeedsPlayer>;
    case "privacy": return <Paper><Privacy /></Paper>;
    case "admin": return <Suspense><Admin /></Suspense>;
    default: return <Message title="There's nothing here" poster="couple"><Link to="/" className="button">Go to topics</Link></Message>;
  }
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

  if (error && !shared) {
    return <Message title="We'll be right back"><p>{error}</p><button className="button" onClick={refresh}>Try again</button></Message>;
  }
  if (!shared) return <div className="boot"><img src="/icon.svg" alt="Loading" /></div>;
  if (new URLSearchParams(location.search).has("signin")) {
    return <Message title="Sign-in didn't finish"><p>Nothing was changed. You can try again or keep playing as a guest.</p>
      <button className="button" onClick={() => { go("/me", true); setShared({ ...shared }); }}>Continue</button></Message>;
  }
  return <SharedProvider value={{ ...shared, refresh }}><Screen /></SharedProvider>;
}

listenForTaps();
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
