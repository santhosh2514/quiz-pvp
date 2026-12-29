import { type FormEvent, useState } from "react";
import type { AdminPerson } from "../../shared/protocol";
import { Avatar } from "../avatars";
import { api, Notice, useLoad } from "../lib";

export function Admins() {
  const { data, error, reload } = useLoad<AdminPerson[]>("/admin/admins");
  const [failed, setFailed] = useState("");
  const [added, setAdded] = useState("");
  const [removing, setRemoving] = useState<AdminPerson | null>(null);
  const [busy, setBusy] = useState(false);

  async function change(method: "POST" | "DELETE", email: string) {
    setBusy(true); setAdded(""); setFailed("");
    try { await api("/admin/admins", { method, body: { email } }); reload(); return true; }
    catch (e) { setFailed((e as Error).message); return false; }
    finally { setBusy(false); setRemoving(null); }
  }
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const email = String(new FormData(form).get("email")).trim();
    if (await change("POST", email)) { form.reset(); setAdded(email); }
  }
  return (
    <section className="admins">
      <form onSubmit={add}>
        <label htmlFor="new-admin">Add an admin by their Google email address</label>
        <div><input id="new-admin" name="email" type="email" placeholder="name@gmail.com" maxLength={254} autoComplete="off" required /><button className="primary" disabled={busy}>Add admin</button></div>
        <p>Admins can change questions, see this list, and add or remove admins.</p>
      </form>
      {(failed || error) && <Notice>{failed || error}</Notice>}
      {added && <p className="added" role="status">{added} is now an admin. They'll see "Admin panel" at the bottom of their profile once they sign in with that Google account.</p>}
      <ul>{data?.map((p) => (
        <li key={p.email}>
          {p.avatar === null ? <span className="nobody" aria-hidden>{p.email[0].toUpperCase()}</span> : <Avatar n={p.avatar} />}
          <span className="who"><b>{p.nickname ?? "Hasn't signed in yet"}{p.you && " (you)"}</b><small>{p.email}</small></span>
          {p.owner ? <span className="owner">Owner</span> : !p.you && <button aria-label={`Remove ${p.email}`} onClick={() => setRemoving(p)}>Remove</button>}
        </li>
      ))}</ul>
      {removing && (
        <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} onClose={() => setRemoving(null)}>
          <h2>Remove {removing.email}?</h2><p>They'll lose access to the admin panel straight away. They can still play the game.</p>
          <div className="actions"><button className="primary" disabled={busy} onClick={() => change("DELETE", removing.email)}>Remove admin</button><button onClick={() => setRemoving(null)}>Cancel</button></div>
        </dialog>
      )}
    </section>
  );
}
