const DAY = 86400000;
const pad = (n) => String(n).padStart(2, "0");

/** Local YYYY-MM-DD for a date (or now, shifted by offset days). */
export function dayKey(date = new Date(), offset = 0) {
  const d = new Date(date);
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const today = () => dayKey();
export function parseDay(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function daysUntil(key) {
  return Math.round((parseDay(key) - parseDay(today())) / DAY);
}
export function relTime(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  const d = Math.floor(s / 86400);
  if (d === 1) return "Yesterday";
  if (d < 30) return `${d} days ago`;
  return new Date(iso).toLocaleDateString();
}
export function fmtDay(key, opts = { day: "numeric", month: "short", year: "numeric" }) {
  return parseDay(key).toLocaleDateString(undefined, opts);
}
export function dayLabel(key) {
  const n = daysUntil(key);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return fmtDay(key, { weekday: "short", day: "numeric", month: "short" });
}
