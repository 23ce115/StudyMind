import { api } from "../api";
import { useQuery } from "../lib/store";
import { fmtDay, parseDay } from "../lib/dates";
import { Empty } from "../components/ui";

/** Single-series column chart with hover tooltips and a recessive baseline grid. */
function Columns({ data, max, format = (v) => v, label, unit = "" }) {
  const top = max ?? Math.max(1, ...data.map((d) => d.value));
  const ticks = [top, Math.round(top / 2), 0];
  return (
    <div className="cols-wrap">
      <div className="cols-axis">
        {ticks.map((t) => (
          <span key={t}>{t}{unit}</span>
        ))}
      </div>
      <div className="cols" role="list">
        {ticks.map((t) => (
          <i key={t} className="grid" style={{ bottom: `${(t / top) * 100}%` }} />
        ))}
        {data.map((d) => (
          <div className="col" key={d.key} role="listitem" tabIndex={0} aria-label={`${d.tip}: ${format(d.value)}`}>
            <u style={{ height: `${(d.value / top) * 100}%` }} className={d.value ? "" : "zero"} />
            <span className="tip">
              <b>{format(d.value)}</b>
              {d.tip}
            </span>
            <small>{d.label}</small>
          </div>
        ))}
      </div>
      {label && <small className="cols-note">{label}</small>}
    </div>
  );
}

function Rows({ rows }) {
  return rows.map((r) => (
    <div className="hrow" key={r.label}>
      <span>{r.label}</span>
      <div className="bar thick">
        <i style={{ width: `${r.pct}%` }} />
      </div>
      <b>{r.value}</b>
    </div>
  ));
}

export default function Analytics() {
  const { data: a } = useQuery(() => api.analytics());
  if (!a) return null;
  const avg = a.scores.length ? Math.round(a.scores.reduce((s, x) => s + x.pct, 0) / a.scores.length) : null;
  const week = a.minutes.slice(7).reduce((s, d) => s + d.value, 0);
  const lastWeek = a.minutes.slice(0, 7).reduce((s, d) => s + d.value, 0);
  const diff = lastWeek ? Math.round(((week - lastWeek) / lastWeek) * 100) : null;
  const cards = a.boxes.reduce((s, b) => s + b.count, 0);
  const NAMES = ["New", "Learning", "Familiar", "Strong", "Mastered"];

  return (
    <>
      <h1>Analytics</h1>
      <p className="muted lead">How your studying is going over the last two weeks.</p>

      <div className="stat-grid" style={{ marginTop: 24 }}>
        <div className="stat plain">
          <small>Studied this week</small>
          <b>{(week / 60).toFixed(1)}h</b>
          <small>{diff === null ? "No data for last week" : `${diff >= 0 ? "+" : ""}${diff}% vs last week`}</small>
        </div>
        <div className="stat plain">
          <small>Current streak</small>
          <b>{a.streak.days} days</b>
          <small>{(a.totalMinutes / 60).toFixed(1)}h studied in total</small>
        </div>
        <div className="stat plain">
          <small>Average quiz score</small>
          <b>{avg == null ? "–" : `${avg}%`}</b>
          <small>{a.scores.length} attempts</small>
        </div>
        <div className="stat plain">
          <small>Cards mastered</small>
          <b>{a.boxes[4].count}</b>
          <small>of {cards} flashcards</small>
        </div>
        <div className="stat plain">
          <small>Tasks completed</small>
          <b>{a.tasksDone}</b>
          <small>of {a.tasksTotal} planned</small>
        </div>
      </div>

      <div className="an-grid">
        <section className="panel wide-2">
          <div className="panel-head">
            <h3>Minutes studied per day</h3>
            <small>Last 14 days</small>
          </div>
          <Columns
            data={a.minutes.map((d) => ({
              key: d.day,
              value: d.value,
              label: parseDay(d.day).toLocaleDateString(undefined, { weekday: "narrow" }),
              tip: fmtDay(d.day, { weekday: "short", day: "numeric", month: "short" }),
            }))}
            format={(v) => `${v} min`}
          />
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>Quiz scores</h3>
            <small>Each attempt, oldest first</small>
          </div>
          {a.scores.length ? (
            <Columns
              data={a.scores.map((s, i) => ({ key: i, value: s.pct, label: i + 1, tip: `${s.title} · ${new Date(s.at).toLocaleDateString()}` }))}
              max={100}
              unit="%"
              format={(v) => `${v}%`}
            />
          ) : (
            <Empty>Take a quiz to see your scores here.</Empty>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>Flashcard progress</h3>
            <small>Cards per stage</small>
          </div>
          <Rows rows={a.boxes.map((b, i) => ({ label: NAMES[i], value: b.count, pct: cards ? (b.count / cards) * 100 : 0 }))} />
        </section>

        <section className="panel wide-2">
          <div className="panel-head">
            <h3>Reading progress by subject</h3>
            <small>Pages read across each subject's documents</small>
          </div>
          {a.bySubject.length ? (
            <Rows rows={a.bySubject.map((s) => ({ label: s.subject, value: `${s.pct}%`, pct: s.pct }))} />
          ) : (
            <Empty>Upload notes to track reading progress.</Empty>
          )}
        </section>
      </div>
    </>
  );
}
