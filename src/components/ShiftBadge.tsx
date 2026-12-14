import { SHIFT_META, type ShiftType } from "@/lib/types";

const SHIFT_STYLES: Record<
  ShiftType,
  { dot: string; pill: string }
> = {
  Morning: {
    dot: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]",
    pill: "bg-amber-400/10 text-amber-200 ring-amber-400/25",
  },
  General: {
    dot: "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.75)]",
    pill: "bg-sky-400/10 text-sky-200 ring-sky-400/25",
  },
  Afternoon: {
    dot: "bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.75)]",
    pill: "bg-violet-400/10 text-violet-200 ring-violet-400/25",
  },
  Night_WFH: {
    dot: "bg-zinc-400",
    pill: "bg-white/[0.06] text-zinc-300 ring-white/10",
  },
};

export function ShiftBadge({
  shift,
  showHours = false,
}: {
  shift: ShiftType;
  showHours?: boolean;
}) {
  const meta = SHIFT_META[shift];
  const style = SHIFT_STYLES[shift];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-tight ring-1 ring-inset ${style.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      <span>{meta.label}</span>
      {showHours && (
        <span className="font-mono-tech text-[10px] opacity-70">
          · {meta.hours}
        </span>
      )}
    </span>
  );
}
