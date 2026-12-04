import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  HandWaving, ArrowRight, CaretRight, Fire, FileText, ChatCircle, Cards, Check, Question, Sparkle,
  Stack, CheckSquare, UploadSimple, Exam, BookOpen,
} from "@phosphor-icons/react";
import { api } from "../api";
import { useQuery } from "../lib/store";
import { relTime, parseDay } from "../lib/dates";
import LibraryPanel, { UploadDialog } from "../components/LibraryPanel";
import { ExamList } from "../components/Exams";
import { TaskRow } from "../components/Tasks";
import { Bar, Empty, Modal } from "../components/ui";
import { CountUp, Ring } from "../components/Fx";
import { useDocActions } from "../components/docActions";

const ACT_ICON = { chat: ChatCircle, doc: FileText, cards: Stack, quiz: Question };
const ACT_TONE = { chat: "gray", doc: "blue", cards: "orange", quiz: "green" };
const QUOTES = [
  "Discipline today, better results tomorrow.",
  "Small steps every day add up.",
  "Understand it once, and you won't need to cram it.",
  "Consistency beats intensity.",
];

function ProgressDialog({ doc, onClose }) {
  const [page, setPage] = useState(doc.read);
  return (
    <Modal title="Log reading progress" onClose={onClose} width={380}>
      <p className="muted">{doc.name}</p>
      <label className="lbl">
        I've read up to page
        <input className="input" type="number" min={0} max={doc.pages} value={page} onChange={(e) => setPage(Math.max(0, Math.min(doc.pages, +e.target.value)))} autoFocus />
      </label>
      <input type="range" min={0} max={doc.pages} value={page} onChange={(e) => setPage(+e.target.value)} style={{ width: "100%" }} aria-label="Page" />
      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn" onClick={() => api.updateDocument(doc.id, { read: page }).then(onClose)}>
          Save
        </button>
      </div>
    </Modal>
  );
}

export default function Home() {
  const nav = useNavigate();
  const act = useDocActions();
  const { data: d } = useQuery(() => api.dashboard());
  const { data: me } = useQuery(() => api.profile());
  const { data: documents } = useQuery(() => api.documents());
  const [upload, setUpload] = useState(false);
  const [progress, setProgress] = useState(false);
  if (!d) return null;

  const h = new Date().getHours();
  const hello = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const quote = QUOTES[new Date().getDate() % QUOTES.length];
  const r = d.resume;
  const pct = r ? Math.round((r.read / r.pages) * 100) : 0;
  const readyDoc = r?.status === "ready" ? r : documents?.find((x) => x.status === "ready");
  const stats = [
    { k: "documents", label: "Documents", Icon: FileText, tone: "blue", to: "/library", sub: `${d.stats.docsWeek} added this week` },
    { k: "conversations", label: "AI conversations", Icon: ChatCircle, tone: "purple", to: "/chat", sub: `${d.stats.chatsWeek} active this week` },
    { k: "flashcards", label: "Flashcards", Icon: Cards, tone: "red", to: "/flashcards", sub: `${d.stats.mastered} mastered · ${d.stats.due} due` },
    { k: "quizzes", label: "Quizzes taken", Icon: CheckSquare, tone: "green", to: "/quizzes", sub: d.stats.quizAvg == null ? "No attempts yet" : `${d.stats.quizAvg}% average` },
  ];
  const tools = [
    { title: "Summarize PDF", sub: "Get concise notes", tone: "blue", Icon: FileText, go: () => (readyDoc ? act.summarize(readyDoc) : setUpload(true)) },
    { title: "Generate flashcards", sub: "Turn notes into cards", tone: "orange", Icon: Stack, go: () => nav("/flashcards") },
    { title: "Create a quiz", sub: "Test your understanding", tone: "purple", Icon: Question, go: () => nav("/quizzes") },
    { title: "Ask AI", sub: "Chat with your documents", tone: "green", Icon: Sparkle, go: () => nav("/chat/new") },
  ];

  return (
    <div className="home">
      <div className="home-main">
        <div className="greet">
          <div>
            <h1>
              {hello}, {me?.name} <HandWaving size={40} weight="fill" style={{ color: "var(--yellow)" }} />
            </h1>
            <p className="muted lead">
              {d.stats.due ? `${d.stats.due} flashcard${d.stats.due === 1 ? " is" : "s are"} waiting for review.` : "Stay consistent. You're doing great."}
            </p>
          </div>
        </div>

        {d.onboarded === false && (
          <Link to="/onboarding" className="setup-banner">
            <b>Set up your study plan</b>
            <span>Add your free time, exams and how you feel about each subject. StudyMind builds a daily plan around them.</span>
            <i>Start →</i>
          </Link>
        )}

        {r ? (
          <section className="hero">
            <div className="hero-glow" aria-hidden="true" />
            <div className="hero-body">
              <small className="eyebrow">
                <i /> Continue learning
              </small>
              <h2>{r.name.replace(/\.pdf$/i, "").replace(/_/g, " ")}</h2>
              <p className="hero-meta">
                Last studied {relTime(r.lastAt).toLowerCase()} &nbsp;•&nbsp; Page {r.read} of {r.pages}
              </p>
              <div className="hero-progress">
                <div className="hero-progress-label">
                  <span>Reading progress</span>
                  <b>{pct}%</b>
                </div>
                <Bar pct={pct} />
              </div>
              <div className="hero-actions">
                <button className="btn light" disabled={r.status !== "ready"} onClick={() => act.chat(r)}>
                  Open chat <ArrowRight size={14} weight="bold" />
                </button>
                <button className="btn glass" disabled={r.status !== "ready" || act.busy} onClick={() => act.cards(r)}>
                  <Cards size={16} /> Generate flashcards
                </button>
                <button className="btn glass" onClick={() => setProgress(true)}>
                  <BookOpen size={16} /> Log progress
                </button>
              </div>
            </div>
            <div className="hero-side">
              <Ring pct={(d.today.minutes / d.today.goalMinutes) * 100} size={132} stroke={11} tone="#fff">
                <b>
                  <CountUp value={d.today.minutes} />
                </b>
                <small>of {d.today.goalMinutes} min</small>
              </Ring>
              <p>Today's goal</p>
            </div>
            <blockquote className="hero-quote">“{quote}”</blockquote>
          </section>
        ) : (
          <section className="hero">
            <h2>Start with your notes</h2>
            <p className="muted">Upload a PDF and StudyMind will answer questions about it, make flashcards and write quizzes.</p>
            <div className="hero-actions" style={{ marginTop: 16 }}>
              <button className="btn dark" onClick={() => setUpload(true)}>
                <UploadSimple size={16} /> Upload a PDF
              </button>
            </div>
          </section>
        )}

        <div className="stat-grid">
          {stats.map(({ k, label, Icon, tone, to, sub }) => (
            <Link className="stat" key={k} to={to}>
              <i className={`ico ${tone}`}>
                <Icon size={22} weight="duotone" />
              </i>
              <b>
                <CountUp value={d.stats[k] ?? 0} />
              </b>
              <span className="stat-label">{label}</span>
              <small>{sub}</small>
            </Link>
          ))}
        </div>

        <LibraryPanel documents={documents} limit={5} />
        {documents?.length > 5 && (
          <Link to="/library" className="link" style={{ alignSelf: "center" }}>
            See all {documents.length} documents
          </Link>
        )}
      </div>

      <aside className="rail">
        <div className="rail-col">
          <section className="panel">
            <div className="panel-head">
              <h3>Today</h3>
              <small>Resets at midnight</small>
            </div>
            <div className="meter">
              <div>
                <b>{d.usage.questionsToday}</b>
                <span className="muted">of {d.usage.questionsLimit} questions asked</span>
              </div>
              <Bar pct={(d.usage.questionsToday / d.usage.questionsLimit) * 100} />
            </div>
            {d.tasksToday.length > 0 && (
              <div className="today-tasks">
                {d.tasksToday.map((t) => (
                  <TaskRow key={t.id} t={t} />
                ))}
              </div>
            )}
          </section>
          <Link to="/analytics" className={`panel streak-link ${d.today.minutes ? "lit" : ""}`}>
            <div className="streak-top">
              <span className="flame">
                <Fire size={30} weight="fill" />
              </span>
              <div>
                <small className="muted">Study streak</small>
                <b>
                  <CountUp value={d.streak.days} /> day{d.streak.days === 1 ? "" : "s"}
                </b>
              </div>
              <CaretRight size={16} />
            </div>
            <p className="streak-hint">
              {d.today.minutes ? "Streak extended today. On fire!" : "Study a few minutes today to keep your streak alive."}
            </p>
            <div className="days">
              {d.streak.week.map((w) => (
                <span key={w.key}>
                  <i className={w.done ? "done" : ""}>{w.done ? <Check size={12} weight="bold" /> : null}</i>
                  {parseDay(w.key).toLocaleDateString(undefined, { weekday: "short" })}
                </span>
              ))}
            </div>
          </Link>

          <section className="panel">
            <div className="panel-head">
              <h3>Upcoming exams</h3>
              <Link to="/study-plan" className="link">
                Manage
              </Link>
            </div>
            {d.exams.length ? <ExamList exams={d.exams.slice(0, 4)} compact /> : <Empty><Exam size={16} /> No exams coming up.</Empty>}
          </section>
        </div>
        <div className="rail-col">
          <section className="panel">
            <div className="panel-head">
              <h3>Quick tools</h3>
            </div>
            <div className="tool-grid">
              {tools.map((t) => (
                <button className="tool" key={t.title} onClick={t.go}>
                  <i className={`ico ${t.tone}`}>
                    <t.Icon size={20} />
                  </i>
                  <span>
                    <b>{t.title}</b>
                    <small>{t.sub}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h3>Recent activity</h3>
              <Link to="/analytics" className="link">
                Analytics
              </Link>
            </div>
            {d.activity.length === 0 && <Empty>Nothing yet.</Empty>}
            {d.activity.map((a) => {
              const Icon = ACT_ICON[a.type] ?? ChatCircle;
              return (
                <div className="line" key={a.id}>
                  <i className={`ico ${ACT_TONE[a.type] ?? "gray"}`}>
                    <Icon size={20} />
                  </i>
                  <div>
                    <b>{a.title}</b>
                    <small>{a.sub}</small>
                  </div>
                  <small className="when">{relTime(a.at)}</small>
                </div>
              );
            })}
          </section>
        </div>
      </aside>
      {upload && <UploadDialog onClose={() => setUpload(false)} />}
      {progress && r && <ProgressDialog doc={r} onClose={() => setProgress(false)} />}
    </div>
  );
}
