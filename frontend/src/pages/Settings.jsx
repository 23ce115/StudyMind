import { useEffect, useState } from "react";
import { DownloadSimple, UploadSimple, ArrowCounterClockwise, SignOut, SlidersHorizontal, Trash } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { api, auth, BASE, usingBackend } from "../api";
import { getState, replaceState, resetState, useQuery } from "../lib/store";
import { toast } from "../components/ui";
import ThemePicker from "../components/ThemePicker";

export default function Settings() {
  const { data: me } = useQuery(() => api.profile());
  const { data: settings } = useQuery(() => api.settings());
  const { data: ai } = useQuery(() => api.aiStatus());
  const { data: usage } = useQuery(() => api.usage());
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (me && settings && !form) setForm({ ...me, ...settings });
  }, [me, settings, form]);
  if (!form) return null;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "number" ? +e.target.value : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    await api.updateProfile({ name: form.name, full: form.full, program: form.program });
    await api.updateSettings({ goalMinutes: Math.max(5, form.goalMinutes), dailyQuestions: Math.max(1, form.dailyQuestions) });
    toast("Settings saved.");
  };
  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(getState(), null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "studymind-data.json" }).click();
    URL.revokeObjectURL(url);
  };
  const importData = (file) =>
    file
      ?.text()
      .then((t) => {
        const data = JSON.parse(t);
        if (!data.documents || !data.flashcards) throw new Error();
        replaceState(data);
        setForm(null);
        toast("Data imported.");
      })
      .catch(() => toast("That file isn't a StudyMind export.", "bad"));

  return (
    <>
      <h1>Settings</h1>
      <p className="muted lead">Signed in as {me.full}</p>
      <div className="settings">
        <section className="panel appearance">
          <h2>Appearance</h2>
          <p className="muted" style={{ marginTop: 4 }}>Auto follows your device's light or dark setting.</p>
          <ThemePicker big />
        </section>
        <form className="panel" onSubmit={save}>
          <h2>Profile and goals</h2>
          <label className="lbl">
            First name
            <input className="input" value={form.name} onChange={set("name")} required />
          </label>
          <label className="lbl">
            Full name
            <input className="input" value={form.full} onChange={set("full")} required />
          </label>
          <label className="lbl">
            Course
            <input className="input" value={form.program} onChange={set("program")} />
          </label>
          <div className="two">
            <label className="lbl">
              Daily study goal (minutes)
              <input className="input" type="number" min={5} step={5} value={form.goalMinutes} onChange={set("goalMinutes")} />
            </label>
            <label className="lbl">
              Questions per day
              <input className="input" type="number" min={1} value={form.dailyQuestions} onChange={set("dailyQuestions")} />
            </label>
          </div>
          <div className="modal-actions">
            <button className="btn">Save changes</button>
          </div>
        </form>

        <section className="panel">
          <h2>Backend connection</h2>
          <p className="muted" style={{ marginTop: 8 }}>
            {usingBackend ? (
              <>
                Connected to <code>{BASE}</code>.
                <br />
                AI: {ai ? (ai.enabled ? <>
                  <b>{ai.model}</b>{ai.embeddings ? " with semantic search" : " with keyword search"}
                </> : <>offline mode (set <code>AI_API_KEY</code> on the backend for AI answers)</>) : "…"}
                {ai?.lastError && <small className="muted">Last AI error: {ai.lastError}</small>}
              </>
            ) : (
              <>
                Running on sample data saved in this browser. Set <code>VITE_API_URL</code> in your <code>.env</code> file to use
                the Java API.
              </>
            )}
          </p>
          <div className="row" style={{ marginTop: 16, flexWrap: "wrap" }}>
            <Link className="btn ghost sm" to="/onboarding">
              <SlidersHorizontal size={16} /> Edit timetable, exams and subjects
            </Link>
            {usingBackend && (
              <button className="btn ghost sm danger" onClick={auth.logout}>
                <SignOut size={16} /> Sign out
              </button>
            )}
          </div>
          {usingBackend && usage && (
            <>
              <h3 style={{ marginTop: 24 }}>Today's usage</h3>
              <p className="muted" style={{ marginTop: 8 }}>
                AI actions: <b>{usage.ai.used}</b>
                {usage.ai.limit > 0 ? ` of ${usage.ai.limit}` : ""} · Uploads: <b>{usage.upload.used}</b>
                {usage.upload.limit > 0 ? ` of ${usage.upload.limit}` : ""}. Limits reset at midnight.
              </p>
            </>
          )}
          {usingBackend && (
            <>
              <h3 style={{ marginTop: 24 }}>Your account</h3>
              <p className="muted" style={{ marginTop: 8 }}>
                Read the <Link to="/privacy">Privacy Policy</Link> and <Link to="/terms">Terms</Link>. Deleting your account removes your
                notes, files and study data for good.
              </p>
              <div className="row" style={{ marginTop: 12 }}>
                <button
                  className="btn ghost sm danger"
                  onClick={async () => {
                    if (prompt(`This permanently deletes your account and all your notes. Type DELETE to confirm.`) !== "DELETE") return;
                    try {
                      await api.deleteAccount();
                      localStorage.removeItem("token");
                      location.assign("/login");
                    } catch (e) {
                      toast(e.message, "bad");
                    }
                  }}
                >
                  <Trash size={16} /> Delete account
                </button>
              </div>
            </>
          )}
          {!usingBackend && (
            <>
              <h3 style={{ marginTop: 24 }}>Your data</h3>
              <div className="row" style={{ marginTop: 12, flexWrap: "wrap" }}>
                <button className="btn ghost sm" onClick={exportData}>
                  <DownloadSimple size={16} /> Export
                </button>
                <label className="btn ghost sm">
                  <UploadSimple size={16} /> Import
                  <input type="file" accept="application/json" hidden onChange={(e) => importData(e.target.files[0])} />
                </label>
                <button
                  className="btn ghost sm danger"
                  onClick={() => {
                    if (!confirm("Reset everything to the sample data? Your changes will be lost.")) return;
                    resetState();
                    setForm(null);
                    toast("Sample data restored.");
                  }}
                >
                  <ArrowCounterClockwise size={16} /> Reset to sample data
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}
