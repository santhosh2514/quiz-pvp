import "@fontsource-variable/rubik";
import { lazy, StrictMode, Suspense, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Me, TopicInfo } from "../shared/protocol";
import { api, go, Link, Message, SharedProvider, usePath } from "./lib";
import { Challenge } from "./pages/Challenge";
import { Home, Topic } from "./pages/Home";
import { Match } from "./pages/Match";
import { NeedsPlayer } from "./pages/NeedsPlayer";
import { Profile } from "./pages/Profile";
import { Queue } from "./pages/Queue";
import { Ranks } from "./pages/Ranks";
import "./styles.css";

const Admin = lazy(() => import("./admin/Admin"));

function Screen() {
  const [, page = "", id = ""] = usePath().split("/");
  switch (page) {
    case "": return <Home />;
    case "t": return <Topic id={id} />;
    case "play": return <NeedsPlayer><Queue key={id} topicId={id} /></NeedsPlayer>;
    case "m": return <NeedsPlayer><Match key={id} id={id} /></NeedsPlayer>;
    case "c": return <Challenge key={id} id={id} />;
    case "ranks": return <Ranks board={id || "overall"} />;
    case "me": return <NeedsPlayer><Profile /></NeedsPlayer>;
    case "admin": return <Suspense><Admin /></Suspense>;
    default: return <Message title="There's nothing here"><Link to="/" className="button">Go to topics</Link></Message>;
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
  if (!shared) return null;
  if (new URLSearchParams(location.search).has("signin")) {
    return <Message title="Sign-in didn't finish"><p>Nothing was changed. You can try again or keep playing as a guest.</p>
      <button className="button" onClick={() => { go("/me", true); setShared({ ...shared }); }}>Continue</button></Message>;
  }
  return <SharedProvider value={{ ...shared, refresh }}><Screen /></SharedProvider>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
