import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CaretDown, Check } from "@phosphor-icons/react";
import { toneFor } from "./ui";

/**
 * Styled dropdown that replaces the native <select>.
 * options: [{ value, label, hint?, icon?, tone? }]  (tone "subject" colours a dot by subject name)
 * Keyboard: ↑ ↓ Home End to move, Enter/Space to pick, Esc to close, type letters to jump.
 */
export default function Select({ value, onChange, options, placeholder = "Choose…", ariaLabel, icon, size, wide, className = "", disabled }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const list = useRef(null);
  const typed = useRef({ text: "", t: 0 });
  const id = useId();
  const current = options.find((o) => String(o.value) === String(value ?? ""));

  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const height = Math.min(320, options.length * 40 + 12);
    const below = window.innerHeight - r.bottom;
    const up = below < height + 16 && r.top > below;
    setPos({ left: r.left, width: Math.max(r.width, 200), top: up ? undefined : r.bottom + 6, bottom: up ? window.innerHeight - r.top + 6 : undefined, up });
  };

  const show = () => {
    if (disabled) return;
    place();
    setActive(Math.max(0, options.findIndex((o) => o === current)));
    setOpen(true);
  };
  const close = (focus = true) => {
    setOpen(false);
    if (focus) btn.current?.focus();
  };
  const pick = (o) => {
    if (o.disabled) return;
    onChange(o.value);
    close();
  };

  useLayoutEffect(() => {
    if (!open) return;
    const onMove = () => place();
    const onDown = (e) => !btn.current?.contains(e.target) && !list.current?.contains(e.target) && close(false);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]); // eslint-disable-line

  useEffect(() => {
    if (open) list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const move = (d) => {
    let i = active;
    for (let n = 0; n < options.length; n++) {
      i = (i + d + options.length) % options.length;
      if (!options[i].disabled) return setActive(i);
    }
  };

  const onKey = (e) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === "ArrowDown") move(1);
    else if (e.key === "ArrowUp") move(-1);
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(options.length - 1);
    else if (e.key === "Enter" || e.key === " ") options[active] && pick(options[active]);
    else if (e.key === "Escape" || e.key === "Tab") return e.key === "Escape" ? (e.preventDefault(), e.stopPropagation(), close()) : close(false);
    else if (e.key.length === 1) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.t > 700 ? "" : typed.current.text) + e.key.toLowerCase(), t: now };
      const i = options.findIndex((o) => String(o.label).toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
      return;
    } else return;
    e.preventDefault();
  };

  const dot = (o) =>
    o.icon ? <span className="sel-ico">{o.icon}</span> : o.tone ? <i className={`sel-dot ${o.tone === "subject" ? toneFor(o.label) : o.tone}`} /> : null;

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`sel ${size === "sm" ? "sm" : ""} ${wide ? "wide" : ""} ${open ? "open" : ""} ${className}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? close() : show())}
        onKeyDown={onKey}
      >
        {icon && <span className="sel-lead">{icon}</span>}
        {current && dot(current)}
        <span className={`sel-val ${current ? "" : "ph"}`}>{current ? current.label : placeholder}</span>
        <CaretDown size={14} weight="bold" className="sel-caret" />
      </button>
      {open &&
        pos &&
        createPortal(
          <ul
            ref={list}
            id={id}
            role="listbox"
            aria-label={ariaLabel}
            aria-activedescendant={`${id}-${active}`}
            className={`sel-list ${pos.up ? "up" : ""}`}
            style={{ left: pos.left, top: pos.top, bottom: pos.bottom, minWidth: pos.width }}
            onKeyDown={onKey}
          >
            {options.map((o, i) => {
              const on = o === current;
              return (
                <li
                  key={String(o.value)}
                  id={`${id}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={on}
                  aria-disabled={o.disabled || undefined}
                  className={`${i === active ? "active" : ""} ${on ? "on" : ""} ${o.disabled ? "dis" : ""}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(o)}
                  style={{ animationDelay: `${Math.min(i, 8) * 18}ms` }}
                >
                  {dot(o)}
                  <span className="sel-opt">
                    {o.label}
                    {o.hint && <small>{o.hint}</small>}
                  </span>
                  {on && <Check size={14} weight="bold" className="sel-check" />}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </>
  );
}
