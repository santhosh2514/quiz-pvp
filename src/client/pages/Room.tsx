import { useState } from "react";
import { Icon } from "../art";
import { Link, Print, useShared } from "../lib";
import { Rehearsal } from "../Rehearsal";
import { theme, topicPoster } from "../posters";
import { clock } from "../ui";
import { type LiveView, useSecondsLeft } from "./Match";

/** A ticket to hand to a friend. The match starts as soon as they open it. */
export function Room({ view }: { view: LiveView }) {
  const { topics } = useShared();
  const [copied, setCopied] = useState(false);
  const seconds = useSecondsLeft(view.deadline);
  const link = `${location.origin}/c/${view.id}`;
  const topic = topics.find((t) => t.id === view.topicId)?.name;
  const invite = `I challenge you to ${topic}. Join within 10 minutes!`;
  const poster = topicPoster(view.topicId);
  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2_000); }
    catch { document.querySelector<HTMLInputElement>(".link-field")?.select(); }
  }
  return (
    <main className="room" style={theme(poster)}>
      <Rehearsal poster={poster} topicId={view.topicId} />
      <div className="ticket">
        <Print name={poster} live><span className="stamp">{clock(seconds)}</span></Print>
        <div className="stub">
          <p className="eyebrow">{topic} challenge</p>
          <h1>Invite a friend</h1>
          <input className="link-field" readOnly value={link} aria-label="Challenge link" onFocus={(e) => e.target.select()} />
          <a className="button" href={`https://wa.me/?text=${encodeURIComponent(`${invite} ${link}`)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>
          <div className="pair-buttons">
            <button className="button plain" onClick={copy}><Icon name={copied ? "check" : "link"} />{copied ? "Copied" : "Copy link"}</button>
            {"share" in navigator && <button className="button plain" onClick={() => navigator.share({ text: invite, url: link }).catch(() => {})}><Icon name="share" />More</button>}
          </div>
          <p className="waiting"><i /><i /><i />Stay here. The match starts when they join.</p>
        </div>
      </div>
      <Link to={`/t/${view.topicId}`} className="text-link">Cancel challenge</Link>
    </main>
  );
}
