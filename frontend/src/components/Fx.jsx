import { useEffect, useRef, useState } from "react";
import { Sparkle, Trophy } from "@phosphor-icons/react";
import { on, reducedMotion } from "../lib/events";

const COLORS = ["#7c5cff", "#c084fc", "#22d3ee", "#facc15", "#fb7185", "#34d399"];

/** Fullscreen confetti burst + banner, triggered by celebrate(). No dependencies. */
export function Celebrations() {
  const canvas = useRef(null);
  const [banner, setBanner] = useState(null);

  useEffect(
    () =>
      on("celebrate", ({ title, sub }) => {
        setBanner({ title, sub, id: Math.random() });
        setTimeout(() => setBanner((b) => (b?.title === title ? null : b)), 3200);
        if (!reducedMotion()) burst(canvas.current);
      }),
    [],
  );

  return (
    <>
      <canvas ref={canvas} className="confetti" aria-hidden="true" />
      {banner && (
        <div className="celebrate" key={banner.id} role="status">
          <Trophy size={28} weight="fill" />
          <div>
            <b>{banner.title}</b>
            <span>{banner.sub}</span>
          </div>
        </div>
      )}
    </>
  );
}

function burst(cv) {
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  cv.width = innerWidth * dpr;
  cv.height = innerHeight * dpr;
  ctx.scale(dpr, dpr);
  const parts = Array.from({ length: 160 }, (_, i) => {
    const fromLeft = i % 2 === 0;
    const a = (fromLeft ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.9;
    const v = 9 + Math.random() * 9;
    return {
      x: fromLeft ? 0 : innerWidth, y: innerHeight * 0.75, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      c: COLORS[i % COLORS.length], life: 0,
    };
  });
  let frame = 0;
  const tick = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    frame++;
    for (const p of parts) {
      p.vy += 0.28;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - frame / 150);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)));
      ctx.restore();
    }
    if (frame < 150) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, innerWidth, innerHeight);
  };
  requestAnimationFrame(tick);
}

/** Floating "+N XP" chips. */
export function XpPops() {
  const [pops, setPops] = useState([]);
  useEffect(
    () =>
      on("xp", ({ n, reason }) => {
        const id = Math.random();
        setPops((p) => [...p.slice(-3), { id, n, reason }]);
        setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 2200);
      }),
    [],
  );
  return (
    <div className="xp-pops" aria-live="polite">
      {pops.map((p) => (
        <div className="xp-pop" key={p.id}>
          <Sparkle size={14} weight="fill" /> +{p.n} XP <span>{p.reason}</span>
        </div>
      ))}
    </div>
  );
}

/** Animate a number from its previous value. */
export function CountUp({ value = 0, duration = 700, format = (v) => v }) {
  const [shown, setShown] = useState(reducedMotion() ? value : 0);
  const from = useRef(0);
  useEffect(() => {
    if (typeof value !== "number" || reducedMotion()) return setShown(value);
    const start = performance.now();
    const a = from.current;
    let raf;
    const step = (t) => {
      const k = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(a + (value - a) * e));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return format(shown);
}

/** Circular progress ring. */
export function Ring({ pct, size = 120, stroke = 10, children, tone = "url(#ringGrad)" }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [p, setP] = useState(reducedMotion() ? pct : 0);
  useEffect(() => {
    const t = requestAnimationFrame(() => setP(pct));
    return () => cancelAnimationFrame(t);
  }, [pct]);
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-2)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(100, p)) / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`} className="ring-arc"
        />
      </svg>
      <div className="ring-in">{children}</div>
    </div>
  );
}
