import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle, WarningCircle, LockKey } from "@phosphor-icons/react";
import { api, auth } from "../api";
import { toast } from "../components/ui";
import { AuthShell } from "./Login";

/** Opened from the "Confirm your email" link. */
export function VerifyEmail() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [state, setState] = useState({ status: "working" });
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    auth
      .verifyEmail(params.get("token"))
      .then(() => setState({ status: "done" }))
      .catch((e) => setState({ status: "bad", message: e.message }));
  }, [params]);

  if (state.status === "working") return <AuthShell title="Confirming your email…" />;
  if (state.status === "bad")
    return (
      <AuthShell title="That link didn't work">
        <p className="auth-note bad">
          <WarningCircle size={18} /> {state.message}
        </p>
        <Link className="btn auth-submit" to="/login">
          Go to sign in
        </Link>
      </AuthShell>
    );
  return (
    <AuthShell title="Email confirmed">
      <p className="auth-note">
        <CheckCircle size={18} weight="fill" /> You're all set. Welcome to StudyMind!
      </p>
      <button
        className="btn auth-submit"
        onClick={async () => {
          const me = await api.profile();
          nav(me.onboarded ? "/" : "/onboarding", { replace: true });
        }}
      >
        Continue
      </button>
    </AuthShell>
  );
}

/** Opened from the "Reset your password" link. */
export function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [pw, setPw] = useState({ a: "", b: "" });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (pw.a !== pw.b) return toast("The two passwords don't match.", "bad");
    setBusy(true);
    try {
      await auth.resetPassword(params.get("token"), pw.a);
      toast("Password changed. You're signed in.");
      const me = await api.profile();
      nav(me.onboarded ? "/" : "/onboarding", { replace: true });
    } catch (err) {
      toast(err.message, "bad");
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={submit}>
        <label className="lbl">
          New password
          <input className="input" type="password" minLength={8} required autoComplete="new-password" placeholder="At least 8 characters"
            value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} autoFocus />
        </label>
        <label className="lbl">
          Type it again
          <input className="input" type="password" minLength={8} required autoComplete="new-password"
            value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} />
        </label>
        <button className="btn auth-submit" disabled={busy}>
          <LockKey size={16} /> {busy ? "One moment…" : "Save new password"}
        </button>
      </form>
    </AuthShell>
  );
}
