import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GraduationCap, Sparkle, SignIn, UserPlus, EnvelopeSimple, ArrowLeft } from "@phosphor-icons/react";
import { api, auth } from "../api";
import { toast } from "../components/ui";
import { renderGoogleButton } from "../lib/google";

const DEMO = { email: "demo@studymind.app", password: "demo1234" };

export function AuthShell({ title, lead, children }) {
  return (
    <div className="auth-page">
      <div className="auth-card panel">
        <Link to="/" className="brand auth-brand">
          <i className="logo" aria-hidden="true">
            <GraduationCap size={20} weight="fill" />
          </i>
          <span>
            Study<em>Mind</em>
          </span>
        </Link>
        <h1>{title}</h1>
        {lead && <p className="muted lead">{lead}</p>}
        {children}
      </div>
      <p className="auth-legal muted">
        <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link>
      </p>
    </div>
  );
}

export default function Login() {
  const nav = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", program: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [cfg, setCfg] = useState(null);
  const googleEl = useRef(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    auth.config().then(setCfg).catch(() => setCfg({ google: false, demo: false }));
  }, []);

  const finish = async () => {
    const me = await api.profile();
    nav(me.onboarded ? "/" : "/onboarding", { replace: true });
  };

  useEffect(() => {
    if (!cfg?.google || mode === "forgot" || !googleEl.current) return;
    renderGoogleButton(googleEl.current, cfg.googleClientId, async (credential) => {
      setBusy(true);
      try {
        await auth.google(credential);
        await finish();
      } catch (err) {
        toast(err.message, "bad");
      } finally {
        setBusy(false);
      }
    }).catch((err) => toast(err.message, "bad"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg, mode]);

  const submit = async (e, creds) => {
    e?.preventDefault();
    setBusy(true);
    try {
      if (mode === "forgot" && !creds) {
        await auth.forgotPassword(form.email);
        setSent(true);
        return;
      }
      if (mode === "register" && !creds) {
        await auth.register(form);
        toast("Account created. Check your inbox to confirm your email.");
      } else await auth.login(creds?.email ?? form.email, creds?.password ?? form.password);
      await finish();
    } catch (err) {
      toast(err.message, "bad");
    } finally {
      setBusy(false);
    }
  };

  if (mode === "forgot") {
    return (
      <AuthShell title="Reset your password" lead="We'll email you a link to choose a new password.">
        {sent ? (
          <p className="auth-note">
            <EnvelopeSimple size={18} /> If an account exists for <b>{form.email}</b>, a reset link is on its way. It works for 1 hour.
          </p>
        ) : (
          <form onSubmit={submit}>
            <label className="lbl">
              Email
              <input className="input" type="email" value={form.email} onChange={set("email")} required autoComplete="email" autoFocus />
            </label>
            <button className="btn auth-submit" disabled={busy}>
              <EnvelopeSimple size={16} /> {busy ? "One moment…" : "Send reset link"}
            </button>
          </form>
        )}
        <button className="btn ghost auth-back" onClick={() => (setMode("login"), setSent(false))}>
          <ArrowLeft size={16} /> Back to sign in
        </button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={mode === "login" ? "Welcome back" : "Create your account"}
      lead="Your AI study planner, built around your timetable and exams."
    >
      <div className="seg auth-seg" role="tablist">
        <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>
          Sign in
        </button>
        <button role="tab" aria-selected={mode === "register"} className={mode === "register" ? "on" : ""} onClick={() => setMode("register")}>
          Create account
        </button>
      </div>

      {cfg?.google && (
        <>
          <div className="auth-google" ref={googleEl} />
          <div className="auth-or">
            <span>or with email</span>
          </div>
        </>
      )}

      <form onSubmit={submit}>
        {mode === "register" && (
          <>
            <label className="lbl">
              Full name
              <input className="input" value={form.name} onChange={set("name")} required autoComplete="name" />
            </label>
            <label className="lbl">
              Course <span className="muted">(optional)</span>
              <input className="input" value={form.program} onChange={set("program")} placeholder="BTech CSE · SVIT" />
            </label>
          </>
        )}
        <label className="lbl">
          Email
          <input className="input" type="email" value={form.email} onChange={set("email")} required autoComplete="email" />
        </label>
        <label className="lbl">
          <span className="lbl-row">
            Password
            {mode === "login" && (
              <button type="button" className="link-btn" onClick={() => setMode("forgot")}>
                Forgot password?
              </button>
            )}
          </span>
          <input className="input" type="password" value={form.password} onChange={set("password")} required
            minLength={mode === "register" ? 8 : undefined}
            placeholder={mode === "register" ? "At least 8 characters" : undefined}
            autoComplete={mode === "login" ? "current-password" : "new-password"} />
        </label>
        <button className="btn auth-submit" disabled={busy}>
          {mode === "login" ? <SignIn size={16} /> : <UserPlus size={16} />}
          {busy ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}
        </button>
        {mode === "register" && (
          <p className="auth-fine muted">
            By creating an account you agree to the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.
          </p>
        )}
      </form>
      {cfg?.demo && (
        <div className="auth-demo">
          <button className="btn ghost" disabled={busy} onClick={(e) => submit(e, DEMO)}>
            <Sparkle size={16} /> Try the demo account
          </button>
          <small>
            {DEMO.email} · {DEMO.password}
          </small>
        </div>
      )}
    </AuthShell>
  );
}
