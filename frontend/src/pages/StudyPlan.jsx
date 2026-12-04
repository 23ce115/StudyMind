import { useState } from "react";
import { Link } from "react-router-dom";
import { MagicWand, SlidersHorizontal } from "@phosphor-icons/react";
import { api, usingBackend } from "../api";
import { useQuery } from "../lib/store";
import { dayKey, dayLabel, today } from "../lib/dates";
import { AddTask, TaskRow } from "../components/Tasks";
import { AddExamButton, ExamList } from "../components/Exams";
import { Bar, toneFor, useAction } from "../components/ui";

export default function StudyPlan() {
  const { data: tasks = [] } = useQuery(() => api.tasks());
  const { data: exams } = useQuery(() => api.exams());
  const { data: dash } = useQuery(() => api.dashboard());
  const { data: insights } = useQuery(() => api.insights());
  const [run, busy] = useAction();
  const t = today();
  const week = Array.from({ length: 7 }, (_, i) => dayKey(new Date(), i));
  const overdue = tasks.filter((x) => x.date < t && !x.done);
  const later = tasks.filter((x) => x.date > week[6]);
  const subjects = [...(exams ?? []).map((e) => e.subject), "DBMS", "OS", "ML", "Cloud"];
  const todays = tasks.filter((x) => x.date === t);
  const doneToday = todays.filter((x) => x.done).length;

  return (
    <div className="plan">
      <div className="plan-main">
        <div className="page-head">
          <div>
            <h1>Study plan</h1>
            <p className="muted lead">Your next seven days. Tick things off as you go.</p>
          </div>
          <div className="row">
          <Link className="btn ghost" to="/onboarding" title="Change your timetable, exams or weakness ratings">
            <SlidersHorizontal size={16} /> Edit setup
          </Link>
          <button
            className="btn"
            disabled={busy || !exams?.some((e) => e.left > 0)}
            onClick={() => run(() => api.autoPlan(), (r) => (r.added ? `Added ${r.added} revision tasks before your exams.` : "Your plan already covers every exam."))}
            title="Spread revision tasks across the days before each exam"
          >
            <MagicWand size={16} /> {usingBackend ? "Rebuild plan" : "Plan for my exams"}
          </button>
          </div>
        </div>

        {overdue.length > 0 && (
          <section className="panel day overdue">
            <div className="panel-head">
              <h3>Overdue</h3>
              <small>{overdue.length} left</small>
            </div>
            {overdue.map((x) => (
              <TaskRow key={x.id} t={x} />
            ))}
          </section>
        )}
        {week.map((d) => {
          const list = tasks.filter((x) => x.date === d);
          const exam = exams?.filter((e) => e.date === d);
          return (
            <section className={`panel day ${d === t ? "is-today" : ""}`} key={d}>
              <div className="panel-head">
                <h3>{dayLabel(d)}</h3>
                <small>
                  {list.length ? `${list.filter((x) => x.done).length} of ${list.length} done` : "Nothing planned"}
                </small>
              </div>
              {exam?.map((e) => (
                <p key={e.id} className="exam-flag">
                  Exam: {e.name}
                </p>
              ))}
              {list.map((x) => (
                <TaskRow key={x.id} t={x} />
              ))}
              <AddTask date={d} subjects={subjects} />
            </section>
          );
        })}
        {later.length > 0 && (
          <section className="panel day">
            <div className="panel-head">
              <h3>Later</h3>
            </div>
            {[...new Set(later.map((x) => x.date))].map((d) => (
              <div key={d} className="later-day">
                <small className="muted">{dayLabel(d)}</small>
                {later.filter((x) => x.date === d).map((x) => (
                  <TaskRow key={x.id} t={x} />
                ))}
              </div>
            ))}
          </section>
        )}
      </div>
      <aside className="rail-col plan-side">
        {insights && <WhyPanel insights={insights} />}
        <section className="panel">
          <div className="panel-head">
            <h3>Today</h3>
          </div>
          <div className="meter">
            <div>
              <b>{doneToday}</b>
              <span className="muted">of {todays.length} tasks done</span>
            </div>
            <Bar pct={todays.length ? (doneToday / todays.length) * 100 : 0} />
          </div>
          {dash && (
            <div className="meter">
              <div>
                <b>{dash.today.minutes}</b>
                <span className="muted">of {dash.today.goalMinutes} min studied</span>
              </div>
              <Bar pct={(dash.today.minutes / dash.today.goalMinutes) * 100} />
            </div>
          )}
          <small style={{ marginTop: 14 }}>Use the Focus timer at the top to log study time.</small>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h3>Exams</h3>
            <AddExamButton />
          </div>
          <ExamList exams={exams} />
        </section>
      </aside>
    </div>
  );
}

const FACTOR = { weakness: "Weakness", examSoon: "Exam soon", syllabusLeft: "Syllabus left", quizScores: "Quiz scores", missedTasks: "Missed tasks" };

/** Explains the plan: each subject's priority score split into its factors. */
function WhyPanel({ insights }) {
  const [open, setOpen] = useState(null);
  if (!insights.priorities.length && !insights.warnings.length) return null;
  return (
    <section className="panel why">
      <div className="panel-head">
        <h3>Why this plan</h3>
        <small>Priority score</small>
      </div>
      {insights.priorities.map((p) => (
        <div className="why-row" key={p.subject}>
          <button className="why-head" onClick={() => setOpen(open === p.subject ? null : p.subject)} aria-expanded={open === p.subject}>
            <span className={`tag ${toneFor(p.subject)}`}>{p.subject}</span>
            <div className="why-bar">
              {Object.entries(p.factors).map(([k, v]) => v > 0 && <i key={k} className={`f-${k}`} style={{ width: `${v}%` }} title={`${FACTOR[k]}: ${v}`} />)}
            </div>
            <b>{p.score}</b>
          </button>
          {open === p.subject && (
            <ul className="why-detail">
              <li>Weakness {p.weakness}/5 · {p.unitsLeft} units left</li>
              <li>{p.daysLeft == null ? "No exam set" : `Exam in ${p.daysLeft} days`}</li>
              {p.quizAvg != null && <li>Recent quiz average {p.quizAvg}%</li>}
              {p.missed > 0 && <li>{p.missed} missed tasks</li>}
              {p.plannedMinutes > 0 && <li>{Math.round(p.plannedMinutes / 60)} h planned</li>}
            </ul>
          )}
        </div>
      ))}
      <div className="why-legend">
        {Object.entries(FACTOR).map(([k, label]) => (
          <span key={k}>
            <i className={`f-${k}`} /> {label}
          </span>
        ))}
      </div>
      {insights.warnings.map((w) => (
        <p className="why-warn" key={w}>{w}</p>
      ))}
    </section>
  );
}
