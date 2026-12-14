"use client";

import { useEffect, useState } from "react";
import { SHIFT_META, type ShiftType } from "@/lib/types";

const BAR_COLORS: Record<ShiftType, string> = {
  Morning: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.65)]",
  General: "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.65)]",
  Afternoon: "bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.65)]",
  Night_WFH: "bg-zinc-400",
};

function getNowMinutesInZone(timezone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]));
  return (map.hour ?? 0) * 60 + (map.minute ?? 0);
}

export function ShiftProgressBar({
  shift,
  timezone,
}: {
  shift: ShiftType;
  timezone: string;
}) {
  const [nowMin, setNowMin] = useState<number | null>(null);

  useEffect(() => {
    setNowMin(getNowMinutesInZone(timezone));
    const id = setInterval(() => setNowMin(getNowMinutesInZone(timezone)), 30000);
    return () => clearInterval(id);
  }, [timezone]);

  const meta = SHIFT_META[shift];
  let pct = 0;
  let statusText = meta.hours;

  if (nowMin !== null) {
    const adjustedNow =
      shift === "Night_WFH" && nowMin < 390 ? nowMin + 24 * 60 : nowMin;
    if (adjustedNow < meta.startMinute) {
      pct = 0;
      const minsLeft = meta.startMinute - adjustedNow;
      const h = Math.floor(minsLeft / 60);
      const m = minsLeft % 60;
      statusText = h > 0 ? `Starts in ${h}h ${m}m` : `Starts in ${m}m`;
    } else if (adjustedNow >= meta.endMinute) {
      pct = 100;
      statusText = "Shift ended";
    } else {
      pct = Math.round(
        ((adjustedNow - meta.startMinute) /
          (meta.endMinute - meta.startMinute)) *
          100
      );
      statusText = `In shift · ${pct}%`;
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between font-mono-tech text-[10px] text-zinc-500">
        <span>{meta.hours}</span>
        <span className={pct > 0 && pct < 100 ? "text-zinc-300" : ""}>
          {statusText}
        </span>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${BAR_COLORS[shift]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
