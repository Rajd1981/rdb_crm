import { useEffect, useRef, useState } from "react";

export default function useLiveDashboard({
  fetchDashboard,
  initialData = null,
  intervalMs = 5000,
}) {
  const [data, setData] = useState(initialData);
  const [status, setStatus] = useState(fetchDashboard ? "connecting" : "static");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState(null);

  const lastJson = useRef(initialData ? JSON.stringify(initialData) : "");
  const fetcherRef = useRef(fetchDashboard);
  fetcherRef.current = fetchDashboard;

  useEffect(() => {
    if (!initialData) return;
    const json = JSON.stringify(initialData);
    if (json !== lastJson.current) {
      lastJson.current = json;
      setData(initialData);
    }
  }, [initialData]);

  const enabled = Boolean(fetchDashboard);

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    let timer;
    const controller = new AbortController();

    const schedule = () => {
      if (!cancelled) timer = setTimeout(tick, intervalMs);
    };

    async function tick() {
      if (cancelled) return;

      if (typeof document !== "undefined" && document.hidden) {
        setStatus("paused");
        schedule();
        return;
      }

      try {
        const next = await fetcherRef.current(controller.signal);
        if (cancelled) return;

        const json = JSON.stringify(next);
        if (json !== lastJson.current) {
          lastJson.current = json;
          setData(next);
        }
        setLastUpdated(new Date());
        setStatus("live");
        setError(null);
      } catch (err) {
        if (err?.name !== "AbortError" && !cancelled) {
          setStatus("error");
          setError(err);
        }
      } finally {
        schedule();
      }
    }

    tick();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, intervalMs]);

  return { data, status, lastUpdated, error };
}