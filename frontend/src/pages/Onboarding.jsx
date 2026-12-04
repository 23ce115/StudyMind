import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, CalendarPlus, Clock, MagicWand, Plus, Trash } from "@phosphor-icons/react";
import { api, SUBJECTS } from "../api";
import { dayKey } from "../lib/dates";
import { toast, toneFor } from "../components/ui";
import { celebrate } from "../lib/events";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEAK = ["", "Strong", "Fine", "Okay", "Weak", "Very weak"];
const STEPS = ["Free time", "Exams", "Subjects", "Build"];
const mins = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export default function Onboarding() {
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [slots, setSlots] = useState(null);
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.setup().then((s) => {
      setSlots(s.slots.map((x) => ({ day: x.day, start: x.start, end: x.end })));
      setExams(s.exams.map((e) => ({ id: e.id, name: e.name, subject: e.subject, date: e.date })));
      setSubjects(s.subjects.map((x) => ({ name: x.name, weakness: x.weakness, totalUnits: x.totalUnits, unitsDone: x.unitsDone, topics: (x.topics ?? []).join(", ") })));
    });
  }, []);

  // Every exam subject needs a weakness rating.
  useEffect(() => {
    const names = new Set(subjects.map((s) => s.name.toLowerCase()));
    const missing = [...new Set(exams.map((e) => e.subject.trim()).filter(Boolean))].filter((n) => !names.has(n.toLowerCase()));
    if (missing.length) setSubjects((s) => [...s, ...missing.map((name) => ({ name, weakness: 3, totalUnits: 5, unitsDone: 0, topics: "" }))]);
  }, [exams]); // eslint-disable-line

  const weekly = useMemo(() => (slots ?? []).reduce((a, s) => a + Math.max(0, mins(s.end) - mins(s.start)), 0), [slots]);
  if (!slots) return null;

  const valid = [weekly > 0, exams.length > 0 && exams.every((e) => e.name && e.subject && e.date), subjects.length > 0, true];

  const preset = (kind) => {
    const add = kind === "weekdays"
      ? [1, 2, 3, 4, 5].map((day) => ({ day, start: "18:00", end: "20:00" }))
      : [6, 7].flatMap((day) => [{ day, start: "10:00", end: "12:00" }, { day, start: "16:00", end: "18:00" }]);
    setSlots((s) => [...s.filter((x) => !add.some((a) => a.day === x.day)), ...add]);
  };

  const build = async () => {
    setBusy(true);
    try {
      const r = await api.saveSetup({
        slots,
        exams,
        subjects: subjects.map((s) => ({ ...s, topics: s.topics.split(/[,\n]/).map((t) => t.trim()).filter(Boolean) })),
      });
      celebrate("Your plan is ready", `${r.added} study blocks scheduled around your timetable.`);
      nav("/study-plan");
    } catch (e) {
      toast(e.message, "bad");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="onboard">
      <div className="page-head">
        <div>
          <h1>Set up your study plan</h1>
          <p className="muted lead">Tell StudyMind when you're free, when your exams are and how you feel about each subject.</p>
        </div>
      </div>

      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? "on" : i < step ? "done" : ""}>
            <button onClick={() => i <= step || valid.slice(0, i).every(Boolean) ? setStep(i) : null}>
              <i>{i + 1}</i> {s}
            </button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>When are you free to study?</h2>
              <small>Add the times in a normal week when you could study. The planner fits sessions into these slots.</small>
            </div>
            <span className="pill ready">
              <Clock size={14} /> {(weekly / 60).toFixed(1)} h / week
            </span>
          </div>
          <div className="row" style={{ flexWrap: "wrap", marginBottom: 14 }}>
            <button className="chip" onClick={() => preset("weekdays")}>+ Weekday evenings 6–8 PM</button>
            <button className="chip" onClick={() => preset("weekends")}>+ Weekend mornings and afternoons</button>
            {slots.length > 0 && <button className="chip" onClick={() => setSlots([])}>Clear all</button>}
          </div>
          <div className="week-grid">
            {DAYS.map((d, i) => {
              const day = i + 1;
              const list = slots.map((s, idx) => ({ ...s, idx })).filter((s) => s.day === day);
              return (
                <div className="week-day" key={d}>
                  <b>{d}</b>
                  {list.map((s) => (
                    <div className="slot" key={s.idx}>
                      <input type="time" value={s.start} aria-label={`${d} start`} onChange={(e) => setSlots(slots.map((x, j) => (j === s.idx ? { ...x, start: e.target.value } : x)))} />
                      <input type="time" value={s.end} className="slot-end" aria-label={`${d} end`} onChange={(e) => setSlots(slots.map((x, j) => (j === s.idx ? { ...x, end: e.target.value } : x)))} />
                      <button className="icon-btn sm" aria-label="Remove slot" onClick={() => setSlots(slots.filter((_, j) => j !== s.idx))}>
                        <Trash size={14} />
                      </button>
                    </div>
                  ))}
                  <button className="add-slot" onClick={() => setSlots([...slots, { day, start: "18:00", end: "19:00" }])}>
                    <Plus size={12} /> Add time
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Upcoming exams</h2>
              <small>The planner works backwards from these dates and keeps the day before each exam for revision.</small>
            </div>
          </div>
          {exams.map((e, i) => (
            <div className="exam-row" key={i}>
              <input className="input" placeholder="Exam name, e.g. Database Systems" value={e.name} onChange={(ev) => setExams(exams.map((x, j) => (j === i ? { ...x, name: ev.target.value } : x)))} />
              <input className="input" list="subject-list" placeholder="Subject" value={e.subject} onChange={(ev) => setExams(exams.map((x, j) => (j === i ? { ...x, subject: ev.target.value } : x)))} />
              <input className="input" type="date" min={dayKey()} value={e.date} onChange={(ev) => setExams(exams.map((x, j) => (j === i ? { ...x, date: ev.target.value } : x)))} />
              <button className="icon-btn" aria-label="Remove exam" onClick={() => setExams(exams.filter((_, j) => j !== i))}>
                <Trash size={16} />
              </button>
            </div>
          ))}
          <datalist id="subject-list">
            {SUBJECTS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <button className="btn ghost sm" style={{ marginTop: 12 }} onClick={() => setExams([...exams, { name: "", subject: "", date: dayKey(new Date(), 14) }])}>
            <CalendarPlus size={16} /> Add exam
          </button>
        </section>
      )}

      {step === 2 && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>How strong are you in each subject?</h2>
              <small>Weaker subjects get more time. Units are chapters or modules; add topic names to make tasks specific.</small>
            </div>
          </div>
          <div className="subject-cards">
            {subjects.map((s, i) => {
              const setS = (patch) => setSubjects(subjects.map((x, j) => (j === i ? { ...x, ...patch } : x)));
              return (
                <div className="subject-card" key={i}>
                  <div className="row">
                    <span className={`tag ${toneFor(s.name)}`}>{s.name}</span>
                    <span className="muted" style={{ marginLeft: "auto", fontSize: 13 }}>{WEAK[s.weakness]}</span>
                    <button className="icon-btn sm" aria-label={`Remove ${s.name}`} onClick={() => setSubjects(subjects.filter((_, j) => j !== i))}>
                      <Trash size={14} />
                    </button>
                  </div>
                  <div className="weak-scale" role="radiogroup" aria-label={`How weak are you in ${s.name}`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} role="radio" aria-checked={s.weakness === n} className={s.weakness >= n ? `on w${s.weakness}` : ""} onClick={() => setS({ weakness: n })} title={WEAK[n]}>
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="two">
                    <label className="lbl">
                      Units in syllabus
                      <input className="input" type="number" min={1} max={40} value={s.totalUnits} onChange={(e) => setS({ totalUnits: Math.max(1, +e.target.value) })} />
                    </label>
                    <label className="lbl">
                      Already done
                      <input className="input" type="number" min={0} max={s.totalUnits} value={s.unitsDone} onChange={(e) => setS({ unitsDone: Math.min(s.totalUnits, Math.max(0, +e.target.value)) })} />
                    </label>
                  </div>
                  <label className="lbl">
                    Topics <span className="muted">(optional, comma separated)</span>
                    <textarea className="input" rows={2} value={s.topics} placeholder="Normalization, Transactions, Indexing" onChange={(e) => setS({ topics: e.target.value })} />
                  </label>
                </div>
              );
            })}
          </div>
          <AddSubject onAdd={(name) => setSubjects([...subjects, { name, weakness: 3, totalUnits: 5, unitsDone: 0, topics: "" }])} />
        </section>
      )}

      {step === 3 && (
        <section className="panel build">
          <h2>Ready to build your plan</h2>
          <ul className="summary">
            <li><b>{(weekly / 60).toFixed(1)} hours</b> of free time a week across {new Set(slots.map((s) => s.day)).size} days</li>
            <li><b>{exams.length} exams</b>, the first on {[...exams].sort((a, b) => a.date.localeCompare(b.date))[0]?.date ?? "—"}</li>
            <li><b>{subjects.length} subjects</b>, weakest: {[...subjects].sort((a, b) => b.weakness - a.weakness)[0]?.name ?? "—"}</li>
          </ul>
          <p className="muted">
            The planner scores each subject by weakness (35%), how close the exam is (30%), syllabus left (20%), quiz scores (10%) and
            missed tasks (5%), then fills your free slots with study blocks, spaced revision and a buffer day before every exam. It
            rebalances every day.
          </p>
          <button className="btn" style={{ marginTop: 18 }} disabled={busy} onClick={build}>
            <MagicWand size={16} /> {busy ? "Building your plan…" : "Build my plan"}
          </button>
        </section>
      )}

      <div className="row end">
        {step > 0 && (
          <button className="btn ghost" onClick={() => setStep(step - 1)}>
            <ArrowLeft size={16} /> Back
          </button>
        )}
        {step < 3 && (
          <button className="btn" disabled={!valid[step]} onClick={() => setStep(step + 1)}>
            Next <ArrowRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

function AddSubject({ onAdd }) {
  const [name, setName] = useState("");
  return (
    <form
      className="add-task"
      style={{ marginTop: 14 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onAdd(name.trim());
        setName("");
      }}
    >
      <Plus size={14} />
      <input placeholder="Add a subject without an exam" value={name} onChange={(e) => setName(e.target.value)} aria-label="New subject" />
      <button className="btn sm" disabled={!name.trim()}>
        Add
      </button>
    </form>
  );
}
