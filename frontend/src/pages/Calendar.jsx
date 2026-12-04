import { useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { api } from "../api";
import { useQuery } from "../lib/store";
import { dayKey, dayLabel, today } from "../lib/dates";
import { AddTask, TaskRow } from "../components/Tasks";
import { AddExamButton } from "../components/Exams";
import { toneFor } from "../components/ui";

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function Calendar() {
  const now = new Date();
  const [month, setMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [sel, setSel] = useState(today());
  const { data: tasks = [] } = useQuery(() => api.tasks());
  const { data: exams = [] } = useQuery(() => api.exams());

  const first = new Date(month);
  first.setDate(1 - ((month.getDay() + 6) % 7)); // back to Monday
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(first);
    d.setDate(first.getDate() + i);
    return d;
  });
  const shift = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const selTasks = tasks.filter((t) => t.date === sel);
  const selExams = exams.filter((e) => e.date === sel);

  return (
    <div className="cal-page">
      <div>
        <div className="page-head">
          <h1>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h1>
          <div className="row">
            <button className="icon-btn boxed" aria-label="Previous month" onClick={() => shift(-1)}>
              <CaretLeft size={16} />
            </button>
            <button
              className="btn ghost sm"
              onClick={() => {
                setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                setSel(today());
              }}
            >
              Today
            </button>
            <button className="icon-btn boxed" aria-label="Next month" onClick={() => shift(1)}>
              <CaretRight size={16} />
            </button>
            <AddExamButton />
          </div>
        </div>
        <div className="cal" role="grid">
          {WD.map((w) => (
            <span className="cal-wd" key={w}>
              {w}
            </span>
          ))}
          {cells.map((d) => {
            const k = dayKey(d);
            const ts = tasks.filter((t) => t.date === k);
            const es = exams.filter((e) => e.date === k);
            return (
              <button
                key={k}
                className={`cal-cell ${d.getMonth() !== month.getMonth() ? "out" : ""} ${k === today() ? "now" : ""} ${k === sel ? "sel" : ""}`}
                onClick={() => setSel(k)}
                aria-label={`${dayLabel(k)}: ${es.length} exams, ${ts.length} tasks`}
              >
                <span className="cal-n">{d.getDate()}</span>
                {es.map((e) => (
                  <span key={e.id} className={`cal-exam ${toneFor(e.subject)}`}>
                    {e.name}
                  </span>
                ))}
                {ts.slice(0, 2).map((t) => (
                  <span key={t.id} className={`cal-task ${t.done ? "done" : ""}`}>
                    {t.title}
                  </span>
                ))}
                {ts.length > 2 && <small>+{ts.length - 2} more</small>}
              </button>
            );
          })}
        </div>
      </div>
      <aside className="panel cal-side">
        <div className="panel-head">
          <h3>{dayLabel(sel)}</h3>
        </div>
        {selExams.map((e) => (
          <p key={e.id} className="exam-flag">
            Exam: {e.name}
          </p>
        ))}
        {selTasks.length === 0 && !selExams.length && <p className="muted">Nothing planned.</p>}
        {selTasks.map((t) => (
          <TaskRow key={t.id} t={t} />
        ))}
        <AddTask key={sel} date={sel} subjects={exams.map((e) => e.subject)} />
      </aside>
    </div>
  );
}
