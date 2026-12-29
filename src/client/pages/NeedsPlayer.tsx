import { type FormEvent, type ReactNode, useState } from "react";
import { api, Notice, SignIn, useShared } from "../lib";

/** Shows its children once there is a player, asking for a nickname first if needed. */
export function NeedsPlayer({ children, intro }: { children: ReactNode; intro?: ReactNode }) {
  const { me, refresh } = useShared();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (me.user) return children;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/guest", { body: { nickname: new FormData(e.currentTarget).get("nickname") } });
      await refresh();
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <main className="message">
      {intro}
      <h1>What should we call you?</h1>
      <form className="stack" onSubmit={submit}>
        <input name="nickname" aria-label="Nickname" placeholder="Nickname" minLength={2} maxLength={16} required autoFocus autoComplete="nickname" />
        <button className="button" disabled={busy}>Start playing</button>
        {error && <Notice>{error}</Notice>}
      </form>
      <details><summary>I already have an account</summary><SignIn next={location.pathname} /></details>
    </main>
  );
}
