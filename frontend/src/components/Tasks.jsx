import { useState } from "react";
import { Plus, Trash, Check } from "@phosphor-icons/react";
import { api, SUBJECTS } from "../api";
import { today } from "../lib/dates";
import { toneFor } from "./ui";
import Select from "./Select";

const KIND = { learn: "Learn", revise: "Revise", practice: "Practice", buffer: "Buffer day" };

export function TaskRow({ t }) {
  return (
    <div className={`task ${t.done ? "done" : ""}`}>
      <button
        className={`check ${t.done ? "on" : ""}`}
        aria-label={t.done ? "Mark not done" : "Mark done"}
        aria-pressed={t.done}
        onClick={() => api.updateTask(t.id, { done: !t.done })}
      >
        {t.done && <Check size={12} weight="bold" />}
      </button>
      <span className="task-t">
        {t.start && (
          <em className="task-time">
            {t.start}–{t.end}
          </em>
        )}
        {t.title}
        {t.detail && <small>{t.detail}</small>}
      </span>
      {t.kind && <span className={`kind k-${t.kind}`}>{KIND[t.kind] ?? t.kind}</span>}
      {t.subject && <span className={`tag ${toneFor(t.subject)}`}>{t.subject}</span>}
      <button className="icon-btn sm" aria-label="Delete task" onClick={() => api.deleteTask(t.id)}>
        <Trash size={14} />
      </button>
    </div>
  );
}

export function AddTask({ date, subjects = [], showDate = false }) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [day, setDay] = useState(date ?? today());
  const add = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    api.addTask({ title: title.trim(), subject: subject || null, date: date ?? day });
    setTitle("");
  };
  return (
    <form className="add-task" onSubmit={add}>
      <Plus size={14} />
      <input placeholder="Add a task" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="New task" />
      {showDate && <input type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label="Date" />}
      <Select
        size="sm"
        ariaLabel="Subject"
        value={subject}
        onChange={setSubject}
        options={[{ value: "", label: "No subject", tone: "gray" }, ...[...new Set([...subjects, ...SUBJECTS])].map((s) => ({ value: s, label: s, tone: "subject" }))]}
      />
      <button className="btn sm" disabled={!title.trim()}>
        Add
      </button>
    </form>
  );
}
