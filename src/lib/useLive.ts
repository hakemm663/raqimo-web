import { useCallback, useEffect, useRef, useState } from "react";
import { onLive, related, trackReads } from "./live";

/** Calls `refresh` when one of these topics (or a related one) changes. No topics: on any change. */
export function useLive(topics: string[], refresh: () => void) {
  const fn = useRef(refresh);
  fn.current = refresh;
  const key = topics.join();
  useEffect(() => {
    const read = new Set(key ? key.split(",") : []);
    return onLive((changed) => { if (related(read, changed)) fn.current(); });
  }, [key]);
}

/**
 * Loads data and keeps it current. The first load shows `loading`; later refreshes are quiet
 * (`refreshing`): the page keeps its content, and nothing redraws when the answer is the same.
 */
export function useLiveLoad<T>(fn: () => Promise<T>, deps: React.DependencyList, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const topics = useRef(new Set<string>());
  const last = useRef<T | null>(null);
  const load = useCallback(async (mode: "first" | "ask" | "live") => {
    if (!enabled) return;
    const n = ++seq.current;
    if (mode === "first" || last.current == null) setLoading(true); else setRefreshing(true);
    if (mode !== "live") setError(null);
    try {
      const { result, topics: read } = trackReads(fn);
      topics.current = read;
      const v = await result;
      if (n !== seq.current) return;
      setError(null);
      if (JSON.stringify(v) !== JSON.stringify(last.current)) { last.current = v; setData(v); }
    } catch (e) {
      // A quiet refresh that fails keeps what is on screen.
      if (n === seq.current && (mode !== "live" || last.current == null)) setError(e instanceof Error ? e.message : "Could not load data.");
    } finally {
      if (n === seq.current) { setLoading(false); setRefreshing(false); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);
  useEffect(() => { void load("first"); }, [load]);
  useEffect(() => onLive((changed) => { if (related(topics.current, changed)) void load("live"); }), [load]);
  const reload = useCallback(() => load("ask"), [load]);
  /** Local edits (an optimistic change) become the new "last known" value. */
  const set = useCallback((v: React.SetStateAction<T | null>) => setData((prev) => (last.current = typeof v === "function" ? (v as (p: T | null) => T | null)(prev) : v)), []);
  return { data, setData: set, loading, refreshing, error, reload };
}
