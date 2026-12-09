import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  EnvelopeSimple,
  House, Books, ChatCircle, Cards, CheckSquare, CalendarCheck, CalendarBlank, ChartBar,
  Bell, Graph, MagnifyingGlass, Lightning, GraduationCap, GearSix, SignOut,
  SlidersHorizontal, Keyboard,
} from "@phosphor-icons/react";
import { toggleTheme } from "../lib/theme";
import ThemePicker from "./ThemePicker";
import CommandPalette from "./CommandPalette";
import { Celebrations, CountUp, XpPops } from "./Fx";
import { levelInfo } from "../lib/levels";
import { api, auth, usingBackend } from "../api";
import { useQuery } from "../lib/store";
import FocusTimer from "./FocusTimer";
import { Toasts, toast } from "./ui";

const links = [
  { to: "/", label: "Home", Icon: House, end: true },
  { to: "/library", label: "Library", Icon: Books },
  { to: "/chat", label: "Chat", Icon: ChatCircle },
  { to: "/flashcards", label: "Flashcards", Icon: Cards },
  { to: "/quizzes", label: "Quizzes", Icon: CheckSquare },
  { to: "/mind-maps", label: "Mind maps", Icon: Graph },
  { to: "/study-plan", label: "Study Plan", Icon: CalendarCheck },
  { to: "/calendar", label: "Calendar", Icon: CalendarBlank },
  { to: "/analytics", label: "Analytics", Icon: ChartBar },
];
export const initials = (n = "") => n.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

function Notifications() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { data } = useQuery(() => api.dashboard());
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const items = [];
  if (data) {
    if (data.stats.due) items.push({ to: "/flashcards?study=1", text: `${data.stats.due} flashcards are due for review` });
    data.exams.filter((e) => e.left <= 14).forEach((e) =>
      items.push({ to: "/calendar", text: `${e.name} exam ${e.left === 0 ? "is today" : `in ${e.left} day${e.left === 1 ? "" : "s"}`}` }));
    const open = data.tasksToday.filter((t) => !t.done).length;
    if (open) items.push({ to: "/study-plan", text: `${open} study task${open === 1 ? "" : "s"} left today` });
  }
  return (
    <div className="menu-wrap" ref={ref}>
      <button className={`icon-btn ${items.length ? "dot" : ""}`} aria-label="Notifications" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Bell size={20} />
      </button>
      {open && (
        <div className="menu right notif">
          <b>Notifications</b>
          {items.length === 0 && <p className="muted">You're all caught up.</p>}
          {items.map((i) => (
            <Link key={i.text} to={i.to} onClick={() => setOpen(false)}>
              {i.text}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Logo() {
  return (
    <i className="logo" aria-hidden="true">
      <GraduationCap size={20} weight="fill" />
    </i>
  );
}

function LevelCard({ xp }) {
  const l = levelInfo(xp);
  return (
    <Link to="/analytics" className="level" title={`${l.into} / ${l.need} XP to level ${l.level + 1}`}>
      <div className="level-top">
        <span className="level-badge">
          <Lightning size={14} weight="fill" /> Lv {l.level}
        </span>
        <b>{l.title}</b>
      </div>
      <div className="xpbar">
        <i style={{ width: `${l.pct}%` }} />
      </div>
      <small>
        <CountUp value={xp} /> XP · {l.need - l.into} to next level
      </small>
    </Link>
  );
}

function VerifyBanner({ email }) {
  const [sent, setSent] = useState(false);
  const resend = async () => {
    try {
      await auth.resendVerification();
      setSent(true);
    } catch (e) {
      toast(e.message, "bad");
    }
  };
  return (
    <div className="verify-banner" role="status">
      <EnvelopeSimple size={18} />
      <span>
        Confirm your email: we sent a link to <b>{email}</b>.
      </span>
      <button className="btn ghost sm" onClick={resend} disabled={sent}>
        {sent ? "Sent. Check your inbox" : "Resend link"}
      </button>
    </div>
  );
}

function ProfileMenu({ me, xp, ini }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const l = levelInfo(xp ?? 0);
  return (
    <div className="menu-wrap" ref={ref}>
      <button className="avatar solid avatar-btn" aria-label="Account and settings" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {ini}
      </button>
      {open && (
        <div className="menu right profile-menu" role="menu">
          <div className="pm-head">
            <i className="avatar solid">{ini}</i>
            <div>
              <b>{me?.full}</b>
              <small>{me?.email || me?.program}</small>
            </div>
          </div>
          <div className="pm-level">
            <span className="level-badge">
              <Lightning size={12} weight="fill" /> Lv {l.level}
            </span>
            <span>{l.title}</span>
            <small>{xp ?? 0} XP</small>
          </div>
          <div className="pm-sep" />
          <small className="pm-label">Appearance</small>
          <ThemePicker />
          <div className="pm-sep" />
          <Link to="/settings" role="menuitem" onClick={() => setOpen(false)}>
            <GearSix size={17} /> Settings
          </Link>
          <Link to="/onboarding" role="menuitem" onClick={() => setOpen(false)}>
            <SlidersHorizontal size={17} /> Timetable, exams and subjects
          </Link>
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
            }}
          >
            <Keyboard size={17} /> Command palette <kbd>Ctrl K</kbd>
          </button>
          {usingBackend && (
            <>
              <div className="pm-sep" />
              <button role="menuitem" className="danger" onClick={auth.logout}>
                <SignOut size={17} /> Sign out
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function Layout({ children }) {
  const loc = useLocation();
  const [palette, setPalette] = useState(false);
  const { data: me } = useQuery(() => api.profile());
  const { data: dash } = useQuery(() => api.dashboard());
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const ini = initials(me?.full || me?.name);
  const section = loc.pathname.split("/")[1];
  const due = dash?.stats.due ?? 0;

  return (
    <div className="shell">
      <aside className="side">
        <Link to="/" className="brand">
          <Logo />
          <span>
            Study<em>Mind</em>
          </span>
        </Link>
        <nav className="nav">
          {links.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} title={label}>
              <Icon size={20} /> <span>{label}</span>
              {to === "/flashcards" && due > 0 && <em className="nav-count">{due}</em>}
            </NavLink>
          ))}
        </nav>
        {dash && <LevelCard xp={dash.xp ?? 0} />}
      </aside>
      <div className="body">
        <header className="top">
          <button className="search" onClick={() => setPalette(true)} aria-label="Search or ask (Ctrl K)">
            <MagnifyingGlass size={18} />
            <span>Ask anything or jump to…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <FocusTimer />
          <Notifications />
          <ProfileMenu me={me} xp={dash?.xp} ini={ini} />
        </header>
        <main className="main">
          {me && me.emailVerified === false && <VerifyBanner email={me.email} />}
          <div className="page" key={section}>
            {children}
          </div>
        </main>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} toggleTheme={toggleTheme} />
      <Toasts />
      <XpPops />
      <Celebrations />
    </div>
  );
}
