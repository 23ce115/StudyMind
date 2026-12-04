import { useEffect, useMemo, useRef, useState } from "react";
import {
  FilePdf, MagnifyingGlass, UploadSimple, ChatCircle, Cards, CheckCircle, DotsThree,
  Trash, Question, FileText, Tag, CircleNotch, Graph, WarningCircle, SortAscending,
} from "@phosphor-icons/react";
import { api, SUBJECTS, usingBackend } from "../api";
import { bump } from "../lib/store";
import { relTime } from "../lib/dates";
import { Empty, Menu, Modal, toneFor, useAction } from "./ui";
import { useDocActions } from "./docActions";
import Select from "./Select";

const LABEL = { ready: "Ready", processing: "Processing", low_confidence: "Needs review", failed: "Failed" };

export function UploadDialog({ onClose }) {
  const [file, setFile] = useState(null);
  const [subject, setSubject] = useState("");
  const [drag, setDrag] = useState(false);
  const input = useRef(null);
  const [run, busy] = useAction();
  const pick = (f) => {
    if (!f) return;
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") return alertBad();
    setFile(f);
  };
  const alertBad = () => setFile({ bad: true });
  const submit = () =>
    run(async () => {
      await api.uploadDocument(file, subject);
      onClose();
    }, `Uploading ${file.name}. It will be ready in a moment.`);
  return (
    <Modal title="Upload notes" onClose={onClose}>
      <button
        className={`drop ${drag ? "on" : ""}`}
        onClick={() => input.current.click()}
        onDragOver={(e) => (e.preventDefault(), setDrag(true))}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          pick(e.dataTransfer.files[0]);
        }}
      >
        <UploadSimple size={28} />
        {file && !file.bad ? <b>{file.name}</b> : <b>Drop a PDF here or click to choose</b>}
        <small>{file?.bad ? "Only PDF files are supported." : "PDF, up to 50 MB"}</small>
      </button>
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => pick(e.target.files[0])} />
      <div className="lbl">
        Subject
        <Select
          ariaLabel="Subject"
          value={subject}
          onChange={setSubject}
          options={[{ value: "", label: "Detect from file name", tone: "gray" }, ...[...SUBJECTS, "Others"].map((s) => ({ value: s, label: s, tone: "subject" }))]}
        />
      </div>
      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn" disabled={!file || file.bad || busy} onClick={submit}>
          Upload
        </button>
      </div>
    </Modal>
  );
}

function SubjectDialog({ doc, onClose }) {
  const [subject, setSubject] = useState(doc.subject);
  return (
    <Modal title="Change subject" onClose={onClose} width={380}>
      <p className="muted">{doc.name}</p>
      <input className="input" list="subjects" value={subject} onChange={(e) => setSubject(e.target.value)} autoFocus />
      <datalist id="subjects">
        {SUBJECTS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn"
          disabled={!subject.trim()}
          onClick={() => api.updateDocument(doc.id, { subject: subject.trim() }).then(onClose)}
        >
          Save
        </button>
      </div>
    </Modal>
  );
}

export default function LibraryPanel({ documents = [], title = "Your library", limit }) {
  const act = useDocActions();
  const [subject, setSubject] = useState("All");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("recent");
  const [upload, setUpload] = useState(false);
  const [editing, setEditing] = useState(null);
  // With the backend, PDFs are processed in the background: refresh until they're ready.
  const processing = documents.some((d) => d.status === "processing");
  useEffect(() => {
    if (!usingBackend || !processing) return;
    const t = setInterval(bump, 2000);
    return () => clearInterval(t);
  }, [processing]);

  const subjects = ["All", ...new Set(documents.map((d) => d.subject ?? "Others"))];
  const shown = useMemo(() => {
    const list = documents.filter(
      (d) => (subject === "All" || (d.subject ?? "Others") === subject) && d.name.toLowerCase().includes(q.toLowerCase()),
    );
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "progress") list.sort((a, b) => b.read / b.pages - a.read / a.pages);
    else list.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    return limit ? list.slice(0, limit) : list;
  }, [documents, subject, q, sort, limit]);

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        <button className="btn dark" onClick={() => setUpload(true)}>
          <UploadSimple size={16} weight="bold" /> Upload
        </button>
      </div>
      <div className="chips">
        {subjects.map((s) => (
          <button key={s} className={`chip ${s === subject ? "on" : ""}`} onClick={() => setSubject(s)}>
            {s}
          </button>
        ))}
      </div>
      <div className="tools-row">
        <label className="field">
          <MagnifyingGlass size={16} />
          <input placeholder="Search documents..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search documents" />
        </label>
        <Select
          ariaLabel="Sort"
          value={sort}
          onChange={setSort}
          icon={<SortAscending size={16} />}
          options={[{ value: "recent", label: "Recently added" }, { value: "name", label: "Name" }, { value: "progress", label: "Progress" }]}
        />
      </div>
      {shown.length === 0 && (
        <Empty>{documents.length ? "No documents match. Try another subject." : "Your library is empty. Upload a PDF of your notes to start."}</Empty>
      )}
      {shown.map((d) => {
        const ready = d.status === "ready";
        return (
          <div className="doc" key={d.id}>
            <i className={`pdf ${toneFor(d.subject)}`}>
              <FilePdf size={20} weight="fill" />
            </i>
            <div className="doc-t">
              <b>{d.name}</b>
              <small>
                {d.subject} · Added {relTime(d.addedAt).toLowerCase()} · {d.size} MB · {d.pages} pages
                {d.read > 0 && ` · ${Math.round((d.read / d.pages) * 100)}% read`}
              </small>
            </div>
            <span className={`pill ${d.status}`} title={d.error ?? undefined}>
              {ready ? <CheckCircle size={14} weight="fill" /> : d.status === "failed" ? <WarningCircle size={14} weight="fill" /> : <CircleNotch size={14} className="spin" />}
              {LABEL[d.status]}
            </span>
            <button className="btn ghost sm" disabled={!ready || act.busy} onClick={() => act.chat(d)}>
              <ChatCircle size={16} /> Chat
            </button>
            <button className="btn ghost sm" disabled={!ready || act.busy} onClick={() => act.cards(d)}>
              <Cards size={16} /> Flashcards
            </button>
            <Menu
              icon={<DotsThree size={20} weight="bold" />}
              items={[
                ready && { label: "Summarize", icon: <FileText size={16} />, onClick: () => act.summarize(d) },
                ready && { label: "Make a quiz", icon: <Question size={16} />, onClick: () => act.quiz(d) },
                ready && { label: "Mind map", icon: <Graph size={16} />, onClick: () => act.mindMap(d) },
                { label: "Change subject", icon: <Tag size={16} />, onClick: () => setEditing(d) },
                {
                  label: "Delete",
                  icon: <Trash size={16} />,
                  danger: true,
                  onClick: () => confirm(`Delete ${d.name}? Its flashcards are deleted too.`) && api.deleteDocument(d.id),
                },
              ]}
            />
          </div>
        );
      })}
      {upload && <UploadDialog onClose={() => setUpload(false)} />}
      {editing && <SubjectDialog doc={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}
