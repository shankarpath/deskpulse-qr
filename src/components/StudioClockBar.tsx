"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

function getIstTimeParts(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const map = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]));
  return {
    h: map.hour ?? 0,
    m: map.minute ?? 0,
    s: map.second ?? 0,
  };
}

function formatCountdownTo6AM(h: number, m: number, s: number): string {
  const currentSec = h * 3600 + m * 60 + s;
  const target6Am = 6 * 3600;
  const diff =
    currentSec < target6Am
      ? target6Am - currentSec
      : 24 * 3600 - currentSec + target6Am;
  const hrs = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  const secs = diff % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function StudioClockBar({ timezone }: { timezone: string }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) {
    return (
      <div className="glass-panel h-[58px] rounded-2xl opacity-50" />
    );
  }

  const { h, m, s } = getIstTimeParts(now, timezone);
  const timeStr = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  const countdown = formatCountdownTo6AM(h, m, s);

  const totalMin = h * 60 + m;
  const clampedPercent = Math.max(
    0,
    Math.min(100, ((totalMin - 360) / 960) * 100)
  );

  const activeWindows = [
    totalMin >= 390 && totalMin < 930 ? "Morning" : null,
    totalMin >= 570 && totalMin < 1110 ? "General" : null,
    totalMin >= 750 && totalMin < 1290 ? "Afternoon" : null,
  ].filter(Boolean);

  return (
    <div className="glass-panel flex flex-col gap-3 rounded-2xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex items-center gap-3">
        <span className="font-mono-tech text-sm font-semibold tracking-tight text-white">
          {timeStr}
        </span>
        <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono-tech text-[10px] text-zinc-400">
          {timezone === "Asia/Kolkata" ? "IST" : timezone}
        </span>
        <span className="hidden h-3 w-px bg-white/10 sm:inline-block" />
        <span className="text-xs text-zinc-400">
          {activeWindows.length > 0
            ? `Active: ${activeWindows.join(" + ")}`
            : "Night WFH window"}
        </span>
      </div>

      {/* 06:00 - 22:00 Shift Spectrum */}
      <div className="hidden flex-1 px-6 lg:block">
        <div className="relative h-1.5 rounded-full bg-white/[0.07]">
          <div
            className="absolute top-0 h-1.5 rounded-full bg-amber-400/60"
            style={{ left: "3.1%", width: "56.2%" }}
            title="Morning 06:30–15:30"
          />
          <div
            className="absolute top-0 h-1.5 rounded-full bg-sky-400/60"
            style={{ left: "21.9%", width: "56.2%" }}
            title="General 09:30–18:30"
          />
          <div
            className="absolute top-0 h-1.5 rounded-full bg-violet-400/60"
            style={{ left: "40.6%", width: "56.2%" }}
            title="Afternoon 12:30–21:30"
          />
          <div
            className="absolute -top-1 h-3.5 w-1 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]"
            style={{ left: `${clampedPercent}%` }}
          />
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs">
        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
        <span className="text-zinc-400">06:00 Shuffle in</span>
        <span className="font-mono-tech font-semibold text-white">
          {countdown}
        </span>
      </div>
    </div>
  );
}
