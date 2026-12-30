import { type FormEvent, useState } from "react";
import type { AdminQuestion, QuestionStatus } from "../../shared/protocol";
import { type ImportRow, MAX_OPTION, MAX_QUESTION } from "../../shared/questions";
import { api, Link, Message, Notice, SignIn, useLoad, useShared } from "../lib";
import { Admins } from "./Admins";
import "./admin.css";

const LEVELS = ["", "Easy", "Medium", "Hard"];
const TARGET = 30;

export default function Admin({ page }: { page: string }) {
  const { me } = useShared();
  if (!me.user || me.user.guest) return <Message title="Admin sign-in"><p>Use an account on the admin list.</p><SignIn next="/admin" /></Message>;
  if (!me.user.admin) return <Message title="Admins only"><p>This account isn't on the admin list.</p><Link to="/" className="button">Back to the game</Link></Message>;
  return (
    <div className="admin">
      <header>
        <h1>Admin</h1>
        <nav><Link to="/admin" aria-current={page !== "admins" ? "page" : undefined}>Questions</Link><Link to="/admin/admins" aria-current={page === "admins" ? "page" : undefined}>Admins</Link></nav>
        <Link to="/" className="back">Back to the game</Link>
      </header>
      {page === "admins" ? <Admins /> : <Questions />}
    </div>
  );
}

function Questions() {
  const [view, setView] = useState<"list" | "import">("list");
  const [editing, setEditing] = useState<AdminQuestion | "new" | null>(null);
  const [filters, setFilters] = useState({ topic: "", status: "", difficulty: "", q: "", reported: "" });
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState("");
  const topics = useShared().topics;
  const summary = useLoad<{ topic_id: string; status: string; n: number }[]>("/admin/summary");
  const list = useLoad<{ questions: AdminQuestion[]; more: boolean }>(`/admin/questions?${new URLSearchParams({ ...filters, page: String(page) })}`);
  const reload = () => { summary.reload(); list.reload(); setSelected(new Set()); };
  const filter = (key: keyof typeof filters, value: string) => { setFilters({ ...filters, [key]: value }); setPage(0); setSelected(new Set()); };
  const count = (topic: string, status: string) => summary.data?.find((s) => s.topic_id === topic && s.status === status)?.n ?? 0;
  const questions = list.data?.questions ?? [];

  async function setStatus(ids: number[], status: QuestionStatus) {
    try { await api("/admin/status", { body: { ids, status } }); setError(""); reload(); } catch (e) { setError((e as Error).message); }
  }
  return (
    <>
      <div className="actions">
        <button className={view === "list" ? "on" : ""} onClick={() => setView("list")}>Review</button>
        <button className={view === "import" ? "on" : ""} onClick={() => setView("import")}>Import</button>
        <button className="primary" onClick={() => setEditing("new")}>Add question</button>
      </div>
      <AddTopic />
      <section className="counts">
        {topics.map((t) => (
          <button key={t.id} className={`topic-${t.category}`} onClick={() => { setView("list"); setFilters({ ...filters, topic: t.id, status: "draft" }); setPage(0); }}>
            <b>{t.name}</b><span>{count(t.id, "approved")} of {TARGET} approved</span>
            <span className="meter"><i style={{ width: `${Math.min(100, (count(t.id, "approved") / TARGET) * 100)}%` }} /></span>
            <span>{count(t.id, "draft")} drafts to review</span>
          </button>
        ))}
      </section>
      {error && <Notice>{error}</Notice>}
      {view === "import" ? <Import topics={topics} saved={() => { setFilters({ topic: "", status: "draft", difficulty: "", q: "", reported: "" }); setPage(0); reload(); setView("list"); }} /> : (
        <>
          <div className="filters">
            <input type="search" placeholder="Search questions and answers" aria-label="Search" value={filters.q} onChange={(e) => filter("q", e.target.value)} />
            <select aria-label="Topic" value={filters.topic} onChange={(e) => filter("topic", e.target.value)}><option value="">All topics</option>{topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
            <select aria-label="Status" value={filters.status} onChange={(e) => filter("status", e.target.value)}><option value="">Any status</option><option value="draft">Draft</option><option value="approved">Approved</option><option value="disabled">Disabled</option></select>
            <select aria-label="Difficulty" value={filters.difficulty} onChange={(e) => filter("difficulty", e.target.value)}><option value="">Any difficulty</option>{[1, 2, 3].map((d) => <option key={d} value={d}>{LEVELS[d]}</option>)}</select>
            <label><input type="checkbox" checked={!!filters.reported} onChange={(e) => filter("reported", e.target.checked ? "1" : "")} /> Reported only</label>
          </div>
          <div className="bulk">
            <label><input type="checkbox" checked={!!questions.length && selected.size === questions.length} onChange={(e) => setSelected(new Set(e.target.checked ? questions.map((q) => q.id) : []))} /> {selected.size ? `${selected.size} selected` : "Select page"}</label>
            <button disabled={!selected.size} onClick={() => setStatus([...selected], "approved")}>Approve</button>
            <button disabled={!selected.size} onClick={() => setStatus([...selected], "disabled")}>Disable</button>
          </div>
          {list.error && <Notice>{list.error}</Notice>}
          {list.data && !questions.length && <p className="empty">No questions match. Clear the filters, or import some.</p>}
          <ul className="questions">{questions.map((q) => (
            <li key={q.id} className={`topic-${topics.find((t) => t.id === q.topic_id)?.category ?? "movies"}`}>
              <input type="checkbox" aria-label={`Select: ${q.text}`} checked={selected.has(q.id)} onChange={() => { const next = new Set(selected); if (!next.delete(q.id)) next.add(q.id); setSelected(next); }} />
              <div>
                <h2>{q.text}</h2>
                <ol>{q.options.map((o, i) => <li key={i} className={i === q.correct ? "right" : ""}>{o}{i === q.correct && " ✓"}</li>)}</ol>
                <p>
                  <span className={`tag ${q.status}`}>{q.status}</span> {topics.find((t) => t.id === q.topic_id)?.name}, {LEVELS[q.difficulty].toLowerCase()}{q.bonus ? ", bonus" : ""}.{" "}
                  {q.played ? `Answered ${q.played} times, ${Math.round((q.answered_right / q.played) * 100)}% right.` : "Not played yet."}
                </p>
                {q.reports > 0 && <Reports id={q.id} count={q.reports} cleared={reload} />}
              </div>
              <div className="actions">
                {q.status !== "approved" && <button onClick={() => setStatus([q.id], "approved")}>Approve</button>}
                {q.status !== "disabled" && <button onClick={() => setStatus([q.id], "disabled")}>Disable</button>}
                <button onClick={() => setEditing(q)}>Edit</button>
              </div>
            </li>
          ))}</ul>
          <div className="pager"><button disabled={!page} onClick={() => { setPage(page - 1); setSelected(new Set()); }}>Newer</button><button disabled={!list.data?.more} onClick={() => { setPage(page + 1); setSelected(new Set()); }}>Older</button></div>
        </>
      )}
      {editing && <Editor key={editing === "new" ? "new" : editing.id} question={editing === "new" ? null : editing} topics={topics} close={() => setEditing(null)} saved={() => { setEditing(null); reload(); }} />}
    </>
  );
}

function Reports({ id, count, cleared }: { id: number; count: number; cleared: () => void }) {
  const { data } = useLoad<{ reason: string }[]>(`/admin/questions/${id}/reports`);
  const reasons = ["wrong", "unclear", "offensive"].map((r) => [r, data?.filter((d) => d.reason === r).length ?? 0] as const).filter(([, n]) => n);
  return <p className="reported">Reported {count} {count === 1 ? "time" : "times"}{reasons.length > 0 && `: ${reasons.map(([r, n]) => `${n} ${r}`).join(", ")}`}. <button onClick={async () => { await api(`/admin/questions/${id}/reports`, { method: "DELETE" }); cleared(); }}>Clear reports</button></p>;
}

type Topics = { id: string; name: string }[];

function Editor({ question, topics, close, saved }: { question: AdminQuestion | null; topics: Topics; close: () => void; saved: () => void }) {
  const [error, setError] = useState("");
  const [duplicate, setDuplicate] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = {
      topicId: form.get("topic"), text: form.get("text"), options: form.getAll("option"),
      correct: Number(form.get("correct")), difficulty: form.get("difficulty"), bonus: form.get("bonus") === "on",
    };
    try {
      const result = await api<{ duplicate?: boolean }>(question ? `/admin/questions/${question.id}` : "/admin/questions", { method: question ? "PUT" : "POST", body });
      if (result.duplicate) setDuplicate(true); else saved();
    } catch (err) { setError((err as Error).message); }
  }
  return (
    <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} onClose={close}>
      {duplicate ? <><h2>Saved, but check for a duplicate</h2><p>A very similar question already exists. The new one is a draft, so it won't be played until you approve it.</p><button className="primary" onClick={saved}>Got it</button></> : (
        <form onSubmit={submit}>
          <h2>{question ? "Edit question" : "Add question"}</h2>
          <label>Question<textarea name="text" rows={3} maxLength={MAX_QUESTION} defaultValue={question?.text} required autoFocus /></label>
          <fieldset><legend>Options. Select the correct one.</legend>
            {[0, 1, 2, 3].map((i) => <div key={i}><input type="radio" name="correct" value={i} aria-label={`Option ${i + 1} is correct`} defaultChecked={i === (question?.correct ?? 0)} /><input name="option" aria-label={`Option ${i + 1}`} maxLength={MAX_OPTION} defaultValue={question?.options[i]} required /></div>)}
          </fieldset>
          <div className="pair">
            <label>Topic<select name="topic" defaultValue={question?.topic_id}>{topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
            <label>Difficulty<select name="difficulty" defaultValue={question?.difficulty ?? 2}>{[1, 2, 3].map((d) => <option key={d} value={d}>{LEVELS[d]}</option>)}</select></label>
          </div>
          <label><input type="checkbox" name="bonus" defaultChecked={!!question?.bonus} /> Bonus question (used for the last, double-points round)</label>
          {error && <Notice>{error}</Notice>}
          <div className="actions"><button className="primary">{question ? "Save changes" : "Save as draft"}</button><button type="button" onClick={close}>Cancel</button></div>
        </form>
      )}
    </dialog>
  );
}

const promptFor = (topic: string, name: string) => `Write 50 multiple-choice quiz questions about ${name} for a fast two-player quiz game.

Rules:
- Each question must be readable in 3 seconds: at most 100 characters.
- Exactly 4 short options, at most 40 characters each, with only one correct answer.
- Wrong options must be believable and of the same kind as the right one.
- Only use facts you are certain of. Avoid anything that can change, such as "current" records. State the year where it matters.
- Mix the difficulty: about 20 easy, 20 medium and 10 hard. Don't repeat questions.

Reply with only a JSON list in this format, where "answer" exactly matches one option:
[{"topic": "${topic}", "question": "...", "options": ["...", "...", "...", "..."], "answer": "...", "difficulty": "easy", "bonus": false}]

Keep about 5 of the 50 as bonus questions, with "bonus": true. Those are saved for the last, double-points round.`;

function AddTopic() {
  const { refresh } = useShared();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  return (
    <form className="add-topic" onSubmit={async (e) => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      try {
        await api("/admin/topics", { body: { id: form.get("id"), name: form.get("name"), category: form.get("category"), blurb: form.get("blurb") } });
        await refresh();
        setError(""); setSaved("Pack added. It opens once it has 7 approved questions.");
        e.currentTarget.reset();
      } catch (err) { setSaved(""); setError((err as Error).message); }
    }}>
      <b>Add a pack</b>
      <input name="id" placeholder="vada-chennai" aria-label="Topic id" required />
      <input name="name" placeholder="Vada Chennai" aria-label="Topic name" required />
      <select name="category" aria-label="Category" defaultValue="movies"><option value="movies">Movies</option><option value="music">Music</option><option value="cricket">Cricket</option></select>
      <input name="blurb" placeholder="Short line shown on the pack" aria-label="Blurb" />
      <button className="primary">Add pack</button>
      {error && <Notice>{error}</Notice>}
      {saved && <p>{saved}</p>}
    </form>
  );
}

function Import({ topics, saved }: { topics: Topics; saved: () => void }) {
  const [topic, setTopic] = useState(topics[0].id);
  const [text, setText] = useState("");
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [skip, setSkip] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const usable = rows?.filter((r) => r.question && !(skip && r.duplicate)).length ?? 0;

  async function send(commit: boolean) {
    try {
      const result = await api<{ rows: ImportRow[] }>("/admin/import", { body: { text, topic, commit, skipDuplicates: skip } });
      setError("");
      if (commit) saved(); else setRows(result.rows);
    } catch (e) { setError((e as Error).message); setRows(null); }
  }
  return (
    <section className="import">
      <label>Topic for rows that don't name one<select value={topic} onChange={(e) => { setTopic(e.target.value); setRows(null); setCopied(false); }}>{topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <p>Paste this prompt into any AI tool to get questions in the right format, then paste its reply below. <button onClick={async () => { await navigator.clipboard.writeText(promptFor(topic, topics.find((t) => t.id === topic)!.name)); setCopied(true); }}>{copied ? "Copied" : "Copy prompt"}</button></p>
      <label>JSON or CSV<textarea rows={12} spellCheck={false} value={text} onChange={(e) => { setText(e.target.value); setRows(null); }} placeholder="question,option_a,option_b,option_c,option_d,answer,difficulty,topic,bonus" /></label>
      <div className="actions">
        <input type="file" accept=".json,.csv,.tsv,.txt" aria-label="Upload a file" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { setText(await file.text()); setRows(null); } }} />
        <button className="primary" disabled={!text.trim()} onClick={() => send(false)}>Check questions</button>
      </div>
      {error && <Notice>{error}</Notice>}
      {rows && <>
        <div className="actions">
          <button className="primary" disabled={!usable} onClick={() => send(true)}>Save {usable} as drafts</button>
          <label><input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} /> Skip likely duplicates ({rows.filter((r) => r.duplicate).length})</label>
          <span>{rows.filter((r) => r.errors.length).length} rows have errors and won't be saved</span>
        </div>
        <table><thead><tr><th>Row</th><th>Question</th><th>Correct answer</th><th>Check</th></tr></thead><tbody>
          {rows.map((r) => <tr key={r.row} className={r.errors.length ? "bad" : r.duplicate ? "dupe" : ""}><td>{r.row}</td><td>{r.text || "Empty"}</td><td>{r.question?.options[r.question.correct]}</td><td>{r.errors.length ? r.errors.join(". ") : r.duplicate ? "Likely duplicate" : "OK"}</td></tr>)}
        </tbody></table>
      </>}
    </section>
  );
}
