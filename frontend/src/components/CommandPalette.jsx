import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  MagnifyingGlass, Sparkle, FilePdf, ArrowRight, House, Books, ChatCircle, Cards, CheckSquare,
  CalendarCheck, CalendarBlank, ChartBar, GearSix, Plus, Play, Moon,
} from "@phosphor-icons/react";
import { api } from "../api";
import { useQuery } from "../lib/store";

const PAGES = [
  ["Home", "/", House], ["Library", "/library", Books], ["Chat", "/chat", ChatCircle], ["Flashcards", "/flashcards", Cards],
  ["Quizzes", "/quizzes", CheckSquare], ["Study plan", "/study-plan", CalendarCheck], ["Calendar", "/calendar", CalendarBlank],
  ["Analytics", "/analytics", ChartBar], ["Settings", "/settings", GearSix],
];

const GROUPS = ["Go to", "Actions", "Chats", "Documents"];

/** Subsequence fuzzy score: higher is better, -1 means no match. */
function score(q, text) {
  if (!q) return 0;
  const t = text.toLowerCase();
  const idx = t.indexOf(q);
  if (idx >= 0) return 100 - idx;
  let i = 0;
  for (const ch of t) if (ch === q[i]) i++;
  return i === q.length ? 10 : -1;
}

export default function CommandPalette({ open, onClose, toggleTheme }) {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef(null);
  const list = useRef(null);
  const { data: docs = [] } = useQuery(() => api.documents());
  const { data: chats = [] } = useQuery(() => api.chats());

  useEffect(() => {
    if (open) {
      setQ("");
      setSel(0);
      setTimeout(() => input.current?.focus(), 0);
    }
  }, [open]);

  const items = useMemo(() => {
    const k = q.trim().toLowerCase();
    const all = [
      ...PAGES.map(([label, to, Icon]) => ({ group: "Go to", label, Icon, run: () => nav(to) })),
      { group: "Actions", label: "New chat", Icon: Plus, run: () => nav("/chat/new") },
      { group: "Actions", label: "Review due flashcards", Icon: Play, run: () => nav("/flashcards?study=1") },
      { group: "Actions", label: "Plan my exams", Icon: CalendarCheck, run: () => nav("/study-plan") },
      { group: "Actions", label: "Toggle dark mode", Icon: Moon, run: toggleTheme },
      ...chats.map((c) => ({ group: "Chats", label: c.title, Icon: ChatCircle, run: () => nav(`/chat/${c.id}`) })),
      ...docs.map((d) => ({ group: "Documents", label: d.name, Icon: FilePdf, run: () => nav("/library") })),
    ];
    const hits = all
      .map((it) => ({ ...it, s: score(k, it.label) }))
      .filter((it) => it.s >= 0)
      .sort((a, b) => (k ? b.s - a.s : 0))
      .slice(0, k ? 8 : 20)
      .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))
    if (k) hits.unshift({ group: "Ask StudyMind", label: q.trim(), Icon: Sparkle, ask: true, run: () => nav("/chat/new", { state: { firstQuestion: q.trim() } }) });
    return hits;
  }, [q, docs, chats, nav, toggleTheme]);

  useEffect(() => {
    list.current?.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  if (!open) return null;
  const go = (it) => {
    onClose();
    it.run();
  };
  const onKey = (e) => {
    if (e.key === "ArrowDown") (e.preventDefault(), setSel((s) => Math.min(items.length - 1, s + 1)));
    else if (e.key === "ArrowUp") (e.preventDefault(), setSel((s) => Math.max(0, s - 1)));
    else if (e.key === "Enter" && items[sel]) go(items[sel]);
    else if (e.key === "Escape") onClose();
  };
  let last = "";
  return (
    <div className="overlay palette-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <label className="palette-in">
          <MagnifyingGlass size={20} />
          <input
            ref={input}
            value={q}
            onChange={(e) => (setQ(e.target.value), setSel(0))}
            onKeyDown={onKey}
            placeholder="Ask a question, jump to a page, find a document…"
            aria-label="Search or ask"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
          />
          <kbd>Esc</kbd>
        </label>
        <div className="palette-list" id="palette-list" role="listbox" ref={list}>
          {items.map((it, i) => {
            const head = it.group !== last ? (last = it.group) : null;
            return (
              <div key={it.group + it.label}>
                {head && <small className="palette-group">{head}</small>}
                <button
                  role="option"
                  aria-selected={i === sel}
                  className={`${i === sel ? "on" : ""} ${it.ask ? "ask" : ""}`}
                  onMouseMove={() => setSel(i)}
                  onClick={() => go(it)}
                >
                  <it.Icon size={18} weight={it.ask ? "fill" : "regular"} />
                  <span>{it.ask ? <>Ask: <b>{it.label}</b></> : it.label}</span>
                  {i === sel && <ArrowRight size={14} />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
          <span><kbd>Enter</kbd> open</span>
        </div>
      </div>
    </div>
  );
}
