import { useEffect, useState, useSyncExternalStore } from "react";
import { seed } from "../data/seed";

// Local, browser-saved state. In sample mode this is the whole "backend".
// In backend mode only `version` is used, to refetch after a change.
const KEY = "studymind:data:v1";
let state = load();
let version = 0;
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  return seed();
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or private mode */
  }
}

export const getState = () => state;
export function update(fn) {
  const next = structuredClone(state);
  fn(next);
  state = next;
  save();
  bump();
}
export function bump() {
  version++;
  listeners.forEach((l) => l());
}
export function resetState() {
  state = seed();
  save();
  bump();
}
export function replaceState(next) {
  state = next;
  save();
  bump();
}

const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
export const useVersion = () => useSyncExternalStore(subscribe, () => version);

/** Run an async loader and re-run it whenever data changes anywhere. */
export function useQuery(loader, deps = []) {
  const v = useVersion();
  const [res, setRes] = useState({ data: undefined, loading: true, error: "" });
  useEffect(() => {
    let live = true;
    Promise.resolve()
      .then(loader)
      .then(
        (data) => live && setRes({ data, loading: false, error: "" }),
        (e) => live && setRes((p) => ({ ...p, loading: false, error: e.message || String(e) })),
      );
    return () => {
      live = false;
    };
  }, [v, ...deps]); // eslint-disable-line
  return res;
}

export const uid = () => Math.random().toString(36).slice(2, 10);
