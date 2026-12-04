import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CheckCircle, XCircle, Sparkle, Trash, ArrowCounterClockwise } from "@phosphor-icons/react";
import { api } from "../api";
import { useQuery } from "../lib/store";
import { relTime } from "../lib/dates";
import { Empty, useAction } from "../components/ui";
import { Ring } from "../components/Fx";
import { celebrate } from "../lib/events";
import { useDocActions } from "../components/docActions";
import Select from "../components/Select";

function QuizList() {
  const { data: quizzes } = useQuery(() => api.quizzes());
  const { data: docs } = useQuery(() => api.documents());
  const [docId, setDocId] = useState("");
  const act = useDocActions();
  const ready = docs?.filter((d) => d.status === "ready") ?? [];
  return (
    <>
      <h1>Quizzes</h1>
      <p className="muted lead">Multiple-choice questions built from your notes, with the page each answer comes from.</p>

      <section className="panel new-quiz">
        <div>
          <h3>New quiz</h3>
          <small>Pick a document and StudyMind writes questions from it.</small>
        </div>
        <Select wide ariaLabel="Document" placeholder="Choose a document…" value={docId} onChange={setDocId} options={ready.map((d) => ({ value: d.id, label: d.name, tone: "subject", hint: d.subject }))} />
        <button className="btn" disabled={!docId || act.busy} onClick={() => act.quiz(ready.find((d) => d.id === docId))}>
          <Sparkle size={16} /> {act.busy ? "Writing questions…" : "Create quiz"}
        </button>
      </section>

      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head">
          <h2>Your quizzes</h2>
        </div>
        {quizzes?.length === 0 && <Empty>No quizzes yet. Create one above.</Empty>}
        {quizzes?.map((q) => (
          <div className="line" key={q.id}>
            <div>
              <Link to={`/quizzes/${q.id}`}>
                <b>{q.title}</b>
              </Link>
              <small>
                {q.questions.length} questions · created {relTime(q.createdAt).toLowerCase()}
                {q.attempts > 0 && ` · ${q.attempts} attempt${q.attempts > 1 ? "s" : ""}`}
              </small>
            </div>
            {q.best !== null && <span className={`pill ${q.best >= 0.7 ? "ready" : "soft"}`}>Best {Math.round(q.best * 100)}%</span>}
            <Link className="btn ghost sm" to={`/quizzes/${q.id}`}>
              {q.attempts ? "Retake" : "Start"}
            </Link>
            <button className="icon-btn" aria-label="Delete quiz" onClick={() => api.deleteQuiz(q.id)}>
              <Trash size={16} />
            </button>
          </div>
        ))}
      </section>
    </>
  );
}

function TakeQuiz({ id }) {
  const { data: quiz, error } = useQuery(() => api.quiz(id), [id]);
  if (error) return <Empty>Quiz not found. <Link className="link" to="/quizzes">All quizzes</Link></Empty>;
  if (!quiz) return null;
  return <QuizRun id={id} quiz={quiz} />;
}

function QuizRun({ id, quiz }) {
  const nav = useNavigate();
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  const [run, busy] = useAction();
  const qs = quiz.questions;
  const q = qs[i];
  const chosen = answers[i];
  const locked = chosen !== undefined;

  const finish = () =>
    run(async () => {
      const r = await api.submitQuiz(id, answers);
      setResult(r);
      const pct = r.score / r.total;
      if (pct === 1) celebrate("Flawless!", `${r.score}/${r.total}. You nailed every question.`);
      else if (pct >= 0.8) celebrate("Great score", `${Math.round(pct * 100)}% on ${quiz.title}.`);
    });
  const choose = (n) => !locked && !result && setAnswers((a) => Object.assign([...a], { [i]: n }));
  useEffect(() => {
    if (result) return;
    const key = (e) => {
      if (e.target.closest("input, textarea, select")) return;
      const n = "1234abcd".indexOf(e.key.toLowerCase()) % 4;
      if (n >= 0 && "1234abcd".includes(e.key.toLowerCase()) && n < q.options.length) choose(n);
      else if (e.key === "Enter" && locked) (i < qs.length - 1 ? setI(i + 1) : finish());
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const restart = () => {
    setAnswers([]);
    setI(0);
    setResult(null);
  };

  if (result) {
    const pct = Math.round((result.score / result.total) * 100);
    return (
      <>
        <Link to="/quizzes" className="back">
          <ArrowLeft size={14} /> All quizzes
        </Link>
        <h1>{quiz.title}</h1>
        <section className="panel score">
          <Ring pct={pct} size={150} stroke={12}>
            <b>{pct}%</b>
            <small>+{result.score * 10} XP</small>
          </Ring>
          <div>
          <h2>{pct === 100 ? "Flawless." : pct >= 80 ? "Crushed it." : pct >= 50 ? "Solid effort." : "Keep going."}</h2>
          <p className="muted">
            {result.score} of {result.total} correct.{" "}
            {pct >= 80 ? "Great work." : pct >= 50 ? "Good, review the misses below." : "Worth another read of these pages."}
          </p>
          <div className="row">
            <button className="btn" onClick={restart}>
              <ArrowCounterClockwise size={16} /> Retake
            </button>
            <button className="btn ghost" onClick={() => nav("/quizzes")}>
              Done
            </button>
          </div>
          </div>
        </section>
        <section className="panel" style={{ marginTop: 20 }}>
          <h3>Review</h3>
          {qs.map((x, n) => {
            const ok = answers[n] === x.answer;
            return (
              <div className="line review" key={n}>
                {ok ? <CheckCircle size={22} weight="fill" className="ok" /> : <XCircle size={22} weight="fill" className="no" />}
                <div>
                  <b>{x.q}</b>
                  <small>
                    {ok ? "" : `You said “${x.options[answers[n]] ?? "nothing"}”. `}Answer: {x.options[x.answer]}. {x.why}
                  </small>
                </div>
              </div>
            );
          })}
        </section>
      </>
    );
  }

  return (
    <>
      <Link to="/quizzes" className="back">
        <ArrowLeft size={14} /> All quizzes
      </Link>
      <h1>{quiz.title}</h1>
      <div className="qdots" aria-label={`Question ${i + 1} of ${qs.length}`}>
        {qs.map((x, n) => (
          <button
            key={n}
            className={`${n === i ? "cur" : ""} ${answers[n] === undefined ? "" : answers[n] === x.answer ? "ok" : "no"}`}
            onClick={() => (answers[n] !== undefined || n <= answers.length) && setI(n)}
            aria-label={`Go to question ${n + 1}`}
          />
        ))}
        <span>
          {i + 1} / {qs.length}
        </span>
      </div>
      <section className="panel quiz-q" key={i}>
        <h2>{q.q}</h2>
        <div className="options">
          {q.options.map((o, n) => {
            const state = !locked ? "" : n === q.answer ? "right" : n === chosen ? "wrong" : "dim";
            return (
              <button
                key={n}
                className={`option ${state}`}
                disabled={locked}
                onClick={() => choose(n)}
              >
                <i>{"ABCD"[n]}</i>
                <span>{o}</span>
                <kbd>{n + 1}</kbd>
              </button>
            );
          })}
        </div>
        {locked && (
          <p className={`explain ${chosen === q.answer ? "ok" : "no"}`}>
            <b>{chosen === q.answer ? "Correct." : "Not quite."}</b> {q.why}
          </p>
        )}
        <div className="row end">
          {i > 0 && (
            <button className="btn ghost" onClick={() => setI(i - 1)}>
              <ArrowLeft size={14} /> Back
            </button>
          )}
          {i < qs.length - 1 ? (
            <button className="btn" disabled={!locked} onClick={() => setI(i + 1)}>
              Next <ArrowRight size={14} />
            </button>
          ) : (
            <button className="btn" disabled={!locked || busy} onClick={finish}>
              See score
            </button>
          )}
        </div>
      </section>
    </>
  );
}

export default function Quizzes() {
  const { quizId } = useParams();
  return quizId ? <TakeQuiz key={quizId} id={quizId} /> : <QuizList />;
}
