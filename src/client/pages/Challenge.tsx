import { useEffect, useState } from "react";
import type { ChallengeInfo } from "../../shared/protocol";
import { Icon } from "../art";
import { Avatar } from "../avatars";
import { api, go, Link, Message, useLoad, useShared } from "../lib";
import { topicPoster } from "../posters";
import { Match } from "./Match";
import { NeedsPlayer } from "./NeedsPlayer";

/** Creates a room and moves to its link. */
function Create({ topic }: { topic: string }) {
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    // The short wait stops React's development double-run from creating two rooms.
    const timer = setTimeout(() => {
      api<{ id: string }>("/challenges", { body: { topic } })
        .then(({ id }) => live && go(`/c/${id}`, true), (e: Error) => live && setError(e.message));
    });
    return () => { live = false; clearTimeout(timer); };
  }, [topic]);
  return error ? <Message title="Couldn't create the challenge"><p>{error}</p><Link to="/" className="button">Back to topics</Link></Message> : null;
}

export function Challenge({ id }: { id: string }) {
  if (id.startsWith("new-")) return <NeedsPlayer><Create topic={id.slice(4)} /></NeedsPlayer>;
  return <Invite id={id} />;
}

function Invite({ id }: { id: string }) {
  const { topics } = useShared();
  const { data: info, error } = useLoad<ChallengeInfo>(`/challenges/${id}`);
  const [accepted, setAccepted] = useState(false);
  if (error) return <Message title="This challenge is over" poster="couple"><p>{error}</p><Link to="/" className="button">Pick a topic</Link></Message>;
  if (!info) return null;
  if (info.yours || accepted) return <NeedsPlayer><Match id={id} /></NeedsPlayer>;

  const topic = topics.find((t) => t.id === info.topicId)?.name;
  if (info.status !== "open") {
    return (
      <Message title={info.status === "taken" ? "Someone got here first" : `You just missed ${info.hostNickname}`} poster={topicPoster(info.topicId)}>
        <p>{info.status === "taken" ? "This challenge already has two players." : "Challenges stay open for 10 minutes. Send one back while they're around."}</p>
        <button className="button" onClick={() => go(`/c/new-${info.topicId}`)}>Challenge back in {topic}</button>
        <Link to="/" className="text-link">Pick another topic</Link>
      </Message>
    );
  }
  const intro = <div className="host"><Avatar n={info.hostAvatar} mood="happy" /><p><b>{info.hostNickname}</b> challenges you to <b>{topic}</b></p></div>;
  return (
    <NeedsPlayer intro={intro}>
      <Message title="Ready to play?" poster={topicPoster(info.topicId)}>{intro}<button className="button big" onClick={() => setAccepted(true)}><Icon name="bolt" />Accept challenge</button></Message>
    </NeedsPlayer>
  );
}
