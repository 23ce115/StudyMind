import { useSyncExternalStore } from "react";

// Theme preference: "light" | "dark" | "system". Shared by the profile menu,
// Settings and the command palette.
const KEY = "theme";
const subs = new Set();
const mq = window.matchMedia?.("(prefers-color-scheme: dark)");

function read() {
  try {
    return localStorage.getItem(KEY) || "system";
  } catch {
    return "system";
  }
}
let pref = read();

function apply() {
  const dark = pref === "dark" || (pref === "system" && mq?.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}
apply();
mq?.addEventListener?.("change", () => {
  if (pref === "system") apply(), subs.forEach((f) => f());
});

export function setTheme(next) {
  pref = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* private mode */
  }
  apply();
  subs.forEach((f) => f());
}
export const resolvedTheme = () => document.documentElement.dataset.theme;
export const toggleTheme = () => setTheme(resolvedTheme() === "dark" ? "light" : "dark");
export const useTheme = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => pref);
