"use client";

import { useCallback, useEffect, useState } from "react";
import { createBrowserSupabaseClient } from "./supabase";
import type { DashboardSnapshot } from "./types";

export function useRealtimeSnapshot(initialSnapshot: DashboardSnapshot) {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot>(initialSnapshot);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setRefreshing(true);
      const res = await fetch(
        `/api/dashboard?date=${encodeURIComponent(snapshot.date)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const next = (await res.json()) as DashboardSnapshot;
        setSnapshot(next);
      }
    } finally {
      setRefreshing(false);
    }
  }, [snapshot.date]);

  useEffect(() => {
    if (snapshot.mode === "supabase") {
      const supabase = createBrowserSupabaseClient();
      if (!supabase) return;

      const channel = supabase
        .channel("desk-pulse-realtime")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "daily_assignments" },
          () => {
            void refresh();
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "employees" },
          () => {
            void refresh();
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "activity_logs" },
          () => {
            void refresh();
          }
        )
        .subscribe();

      return () => {
        void supabase.removeChannel(channel);
      };
    }

    // Local Demo Mode fallback: lightweight refresh every 6 seconds when tab is active
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }, 6000);

    return () => clearInterval(interval);
  }, [snapshot.mode, refresh]);

  return { snapshot, setSnapshot, refresh, refreshing };
}
