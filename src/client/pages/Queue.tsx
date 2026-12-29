import { useEffect, useState } from "react";
import { BOT_AFTER_MS } from "../../shared/rules";
import { Avatar, go, Link, Message, useShared, useSocket } from "../lib";

export function Queue({ topicId }: { topicId: string }) {
  const { me, topics } = useShared();
  const topic = topics.find((t) => t.id === topicId);
  const { ended } = useSocket(`/ws/queue/${topicId}`, (m) => { if (m.type === "matched") go(`/m/${m.matchId}`, true); });
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), BOT_AFTER_MS - 2_000);
    return () => clearTimeout(timer);
  }, []);

  if (!topic || ended) return <Message title="No match this time"><p>{ended ?? "We don't have that topic."}</p><Link to="/" className="button">Back to topics</Link></Message>;
  return (
    <main className={`searching topic-${topicId}`}>
      <p className="eyebrow">{topic.name}</p>
      <div className="radar"><i /><i /><i /><Avatar n={me.user!.avatar} /></div>
      <h1 aria-live="polite">{late ? "Nobody's free. Calling in a bot…" : "Finding an opponent…"}</h1>
      <button className="button outline" onClick={() => go(`/t/${topicId}`, true)}>Cancel</button>
    </main>
  );
}
