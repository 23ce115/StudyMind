import { useState } from "react";
import { Plus, Trash, Exam } from "@phosphor-icons/react";
import { api, SUBJECTS } from "../api";
import { fmtDay, today } from "../lib/dates";
import { Empty, Modal, toneFor } from "./ui";

export function ExamList({ exams, compact }) {
  if (!exams?.length) return <Empty>No exams added.</Empty>;
  return exams.map((e) => (
    <div className={`line ${e.left < 0 ? "past" : ""}`} key={e.id}>
      <i className={`ico ${toneFor(e.subject)}`}>
        <Exam size={20} />
      </i>
      <div>
        <b>{e.name}</b>
        <small>{fmtDay(e.date)}</small>
      </div>
      <span className={`pill ${e.left <= 7 && e.left >= 0 ? "low_confidence" : "soft"}`}>
        {e.left < 0 ? "Done" : e.left === 0 ? "Today" : `${e.left} day${e.left === 1 ? "" : "s"}`}
      </span>
      {!compact && (
        <button className="icon-btn sm" aria-label={`Delete ${e.name}`} onClick={() => api.deleteExam(e.id)}>
          <Trash size={14} />
        </button>
      )}
    </div>
  ));
}

export function AddExamButton() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [date, setDate] = useState("");
  const save = () => {
    api.addExam({ name: name.trim(), subject, date });
    setOpen(false);
    setName("");
    setDate("");
  };
  return (
    <>
      <button className="btn ghost sm" onClick={() => setOpen(true)}>
        <Plus size={14} weight="bold" /> Add exam
      </button>
      {open && (
        <Modal title="Add exam" onClose={() => setOpen(false)} width={400}>
          <label className="lbl">
            Name
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Computer Networks" autoFocus />
          </label>
          <label className="lbl">
            Subject
            <input className="input" list="exam-subjects" value={subject} onChange={(e) => setSubject(e.target.value)} />
            <datalist id="exam-subjects">
              {SUBJECTS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <label className="lbl">
            Date
            <input className="input" type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <div className="modal-actions">
            <button className="btn ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="btn" disabled={!name.trim() || !date || !subject.trim()} onClick={save}>
              Add exam
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
