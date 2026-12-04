import { useEffect, useState } from "react";
import { Timer, Stop } from "@phosphor-icons/react";
import { api } from "../api";
import { toast } from "./ui";

const KEY = "studymind:focus";
const LEN = 25 * 60;

// A 25-minute focus timer. Survives reloads; logs studied minutes when stopped or done.
export default function FocusTimer() {
  const [start, setStart] = useState(() => Number(localStorage.getItem(KEY)) || 0);
  const [, tick] = useState(0);
  const elapsed = start ? Math.floor((Date.now() - start) / 1000) : 0;
  const left = Math.max(0, LEN - elapsed);

  useEffect(() => {
    if (!start) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [start]);

  const stop = (done) => {
    const mins = Math.round(Math.min(elapsed, LEN) / 60);
    localStorage.removeItem(KEY);
    setStart(0);
    if (mins > 0) {
      api.logStudy(mins);
      toast(done ? `Focus session done. ${mins} minutes logged.` : `${mins} minutes logged.`);
    } else toast("Timer stopped. Under a minute, so nothing was logged.");
  };
  useEffect(() => {
    if (start && left === 0) stop(true);
  }); // eslint-disable-line

  if (!start)
    return (
      <button
        className="btn ghost sm timer"
        onClick={() => {
          const now = Date.now();
          localStorage.setItem(KEY, String(now));
          setStart(now);
        }}
        title="Start a 25-minute focus session"
      >
        <Timer size={16} /> Focus
      </button>
    );
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <button className="btn sm timer on" onClick={() => stop(false)} title="Stop and log time">
      <Stop size={14} weight="fill" /> {mm}:{ss}
    </button>
  );
}
