"use client";

import { useCallback, useEffect, useState } from "react";
import { sessionsApi } from "./api";
import type { Session } from "./types";

export function useSessionsData(enabled = true) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);

    try {
      const data = await sessionsApi.getMySessions();
      setSessions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sessions.");
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    sessionsApi
      .getMySessions()
      .then((data) => {
        if (!active) return;
        setError(null);
        setSessions(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load sessions."
        );
        setSessions([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [enabled]);

  return {
    sessions,
    setSessions,
    loading,
    error,
    refresh,
  };
}
