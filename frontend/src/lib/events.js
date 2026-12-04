// Tiny event bus for UI feedback (XP gains, celebrations) that isn't data.
const subs = new Map();
export function on(type, fn) {
  if (!subs.has(type)) subs.set(type, new Set());
  subs.get(type).add(fn);
  return () => subs.get(type).delete(fn);
}
export function emit(type, payload) {
  subs.get(type)?.forEach((fn) => fn(payload));
}
/** Fire confetti plus a banner. */
export const celebrate = (title, sub) => emit("celebrate", { title, sub });

export const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
