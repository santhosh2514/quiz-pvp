import { type FormEvent, type ReactNode, useState } from "react";
import { APP_NAME } from "../../shared/rules";
import { Backdrop, Icon } from "../art";
import { api, Link, Notice, SignIn, useShared } from "../lib";
import { sfx } from "../sound";
import { AvatarPicker, randomAvatar } from "../ui";

/** Shows its children once there is a player, asking who they are first if needed. */
export function NeedsPlayer({ children, intro }: { children: ReactNode; intro?: ReactNode }) {
  const { me, refresh } = useShared();
  const [avatar, setAvatar] = useState(randomAvatar);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (me.user) return children;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/guest", { body: { nickname: new FormData(e.currentTarget).get("nickname"), avatar } });
      await refresh();
      sfx.level();
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <>
      <Backdrop />
      <main className="casting">
        {intro ?? <strong className="logo">{APP_NAME}</strong>}
        <form className="sheet" onSubmit={submit}>
          <h1>Who's playing?</h1>
          <AvatarPicker value={avatar} onChange={setAvatar} />
          <input name="nickname" aria-label="Nickname" placeholder="Your nickname" minLength={2} maxLength={16} required autoComplete="nickname" />
          <button className="button big" disabled={busy}><Icon name="bolt" />Start playing</button>
          {error && <Notice>{error}</Notice>}
        </form>
        <details><summary>I already have an account</summary><SignIn next={location.pathname} /></details>
        <Link to="/privacy" className="text-link">Privacy</Link>
      </main>
    </>
  );
}
