import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Play, Trash, PencilSimple, ArrowCounterClockwise, Check, X, Sparkle, Funnel } from "@phosphor-icons/react";
import { api } from "../api";
import { useQuery } from "../lib/store";
import { Empty, Modal, toast, useAction } from "../components/ui";
import { Ring } from "../components/Fx";
import { celebrate } from "../lib/events";
import { Fire } from "@phosphor-icons/react";
import { useDocActions } from "../components/docActions";
import Select from "../components/Select";

const BOX = ["", "New", "Learning", "Familiar", "Strong", "Mastered"];

function Card({ c, doc, onEdit }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="fc-wrap">
      <button className={`fc ${open ? "is-open" : ""}`} onClick={() => setOpen(!open)} aria-pressed={open}>
        <span className="fc-inner">
          <span className="fc-face fc-front">
            <small>Question</small>
            {c.front}
          </span>
          <span className="fc-face fc-back">
            <small>Answer</small>
            {c.back}
          </span>
        </span>
      </button>
      <div className="fc-meta">
        <span className={`pill box${c.box}`}>{BOX[c.box]}</span>
        <small>{doc?.name ?? "Your own card"}</small>
        <button className="icon-btn sm" aria-label="Edit card" onClick={() => onEdit(c)}>
          <PencilSimple size={16} />
        </button>
        <button className="icon-btn sm" aria-label="Delete card" onClick={() => api.deleteFlashcard(c.id)}>
          <Trash size={16} />
        </button>
      </div>
    </div>
  );
}

function CardDialog({ card, docs, onClose }) {
  const [front, setFront] = useState(card?.front ?? "");
  const [back, setBack] = useState(card?.back ?? "");
  const [docId, setDocId] = useState(card?.docId ?? "");
  const save = async () => {
    if (card?.id) await api.updateFlashcard(card.id, { front, back, docId: docId || null });
    else await api.addFlashcard({ front, back, docId: docId || null });
    toast(card?.id ? "Card updated." : "Card added.");
    onClose();
  };
  return (
    <Modal title={card?.id ? "Edit card" : "New card"} onClose={onClose}>
      <label className="lbl">
        Question
        <textarea className="input" rows={2} value={front} onChange={(e) => setFront(e.target.value)} autoFocus />
      </label>
      <label className="lbl">
        Answer
        <textarea className="input" rows={3} value={back} onChange={(e) => setBack(e.target.value)} />
      </label>
      <div className="lbl">
        Document
        <Select ariaLabel="Document" value={docId} onChange={setDocId} options={[{ value: "", label: "None", tone: "gray" }, ...(docs ?? []).map((d) => ({ value: d.id, label: d.name, tone: "subject", hint: d.subject }))]} />
      </div>
      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn" disabled={!front.trim() || !back.trim()} onClick={save}>
          Save
        </button>
      </div>
    </Modal>
  );
}

function Study({ cards, all, onDone }) {
  // Snapshot the queue so cards don't vanish mid-session as they're rescheduled.
  const [queue] = useState(() => cards.map((c) => c.id));
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const [right, setRight] = useState(0);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const byId = Object.fromEntries(all.map((c) => [c.id, c]));
  const c = byId[queue[i]];
  const finished = i >= queue.length || !c;
  const grade = (knew) => {
    api.reviewFlashcard(c.id, knew);
    if (knew) setRight((r) => r + 1);
    const next = knew ? combo + 1 : 0;
    setCombo(next);
    setBest((b) => Math.max(b, next));
    setOpen(false);
    setI(i + 1);
    if (i + 1 >= queue.length && right + (knew ? 1 : 0) === queue.length && queue.length >= 3)
      setTimeout(() => celebrate("Perfect session", `All ${queue.length} cards recalled.`), 200);
  };
  useEffect(() => {
    if (finished) return;
    const key = (e) => {
      if (e.target.closest("input, textarea, select")) return;
      if (e.key === " " || e.key === "Enter") (e.preventDefault(), setOpen((o) => !o));
      else if (open && e.key === "1") grade(false);
      else if (open && e.key === "2") grade(true);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  if (finished)
    return (
      <div className="panel study-done">
        <Ring pct={(right / queue.length) * 100} size={140}>
          <b>
            {right}/{queue.length}
          </b>
          <small>recalled</small>
        </Ring>
        <div>
          <h2>Session done</h2>
          <p className="muted">
            Best streak this session: {best} in a row. Cards you missed come back first next time.
          </p>
          <button className="btn" onClick={onDone} style={{ marginTop: 16 }}>
            Back to deck
          </button>
        </div>
      </div>
    );
  return (
    <div className="study">
      <div className="progress">
        <div className="bar">
          <i style={{ width: `${(i / queue.length) * 100}%` }} />
        </div>
        <span>
          {i + 1} / {queue.length}
        </span>
      </div>
      <button key={c.id} className={`fc big ${open ? "is-open" : ""}`} onClick={() => setOpen(!open)} aria-pressed={open}>
        <span className="fc-inner">
          <span className="fc-face fc-front">
            <small>Question · tap to reveal</small>
            {c.front}
          </span>
          <span className="fc-face fc-back">
            <small>Answer</small>
            {c.back}
          </span>
        </span>
      </button>
      {combo >= 2 && (
        <div className="combo" key={combo}>
          <Fire size={16} weight="fill" /> {combo} in a row
        </div>
      )}
      <div className="study-actions">
        {open ? (
          <>
            <button className="btn ghost" onClick={() => grade(false)}>
              <X size={16} weight="bold" /> Again <kbd>1</kbd>
            </button>
            <button className="btn good" onClick={() => grade(true)}>
              <Check size={16} weight="bold" /> I knew it <kbd>2</kbd>
            </button>
          </>
        ) : (
          <button className="btn" onClick={() => setOpen(true)}>
            Show answer <kbd>Space</kbd>
          </button>
        )}
        <button className="btn ghost" onClick={onDone}>
          End session
        </button>
      </div>
    </div>
  );
}

export default function Flashcards() {
  const [params, setParams] = useSearchParams();
  const studying = params.get("study") === "1";
  const { data: loaded } = useQuery(() => api.flashcards());
  const cards = useMemo(() => loaded ?? [], [loaded]);
  const { data: docs } = useQuery(() => api.documents());
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [gen, setGen] = useState("");
  const act = useDocActions();
  const [run] = useAction();

  const shown = useMemo(() => cards.filter((c) => filter === "all" || (c.docId ?? "none") === filter), [cards, filter]);
  const due = useMemo(
    () => shown.filter((c) => new Date(c.due) <= new Date()).sort((a, b) => a.box - b.box),
    [shown],
  );
  const docOf = (id) => docs?.find((d) => d.id === id);

  if (studying && !loaded) return null;
  if (studying)
    return (
      <>
        <h1>Study session</h1>
        <p className="muted lead">Be honest. Cards you miss come back sooner.</p>
        <Study cards={due.length ? due : shown} all={cards} onDone={() => setParams({})} />
      </>
    );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Flashcards</h1>
          <p className="muted lead">
            {cards.length} cards · {due.length} due now. Select a card to flip it.
          </p>
        </div>
        <div className="row">
          <button className="btn ghost" onClick={() => setEditing({})}>
            <Plus size={16} weight="bold" /> New card
          </button>
          <button className="btn" disabled={!shown.length} onClick={() => setParams({ study: "1" })}>
            <Play size={16} weight="fill" /> {due.length ? `Review ${due.length} due` : "Practice all"}
          </button>
        </div>
      </div>

      <div className="tools-row" style={{ marginTop: 24 }}>
        <Select
          wide
          ariaLabel="Filter by document"
          value={filter}
          onChange={setFilter}
          icon={<Funnel size={16} />}
          options={[{ value: "all", label: "All documents" }, ...(docs ?? []).map((d) => ({ value: d.id, label: d.name, tone: "subject", hint: d.subject })), { value: "none", label: "Your own cards", tone: "gray" }]}
        />
        <Select
          wide
          ariaLabel="Generate from document"
          placeholder="Generate cards from…"
          value={gen}
          onChange={setGen}
          options={(docs ?? []).filter((d) => d.status === "ready").map((d) => ({ value: d.id, label: d.name, tone: "subject", hint: d.subject }))}
        />
        <button className="btn ghost" disabled={!gen || act.busy} onClick={() => run(() => act.cards(docOf(gen)))}>
          <Sparkle size={16} /> Generate
        </button>
      </div>

      {shown.length === 0 ? (
        <Empty>No cards yet. Generate some from a document, or save an answer from a chat.</Empty>
      ) : (
        <div className="deck">
          {shown.map((c) => (
            <Card key={c.id} c={c} doc={docOf(c.docId)} onEdit={setEditing} />
          ))}
        </div>
      )}
      {cards.some((c) => c.box > 1) && (
        <button
          className="link reset-link"
          onClick={() => Promise.all(cards.map((c) => api.updateFlashcard(c.id, { box: 1, due: new Date().toISOString() }))).then(() => toast("Progress reset."))}
        >
          <ArrowCounterClockwise size={12} /> Reset review progress
        </button>
      )}
      {editing && <CardDialog card={editing} docs={docs} onClose={() => setEditing(null)} />}
    </>
  );
}
