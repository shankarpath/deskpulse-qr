"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Home,
  QrCode,
  RefreshCw,
  Shuffle,
  Sparkles,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { getDeskNumber } from "@/lib/shuffle";
import { useRealtimeSnapshot } from "@/lib/useRealtimeSnapshot";
import {
  isDeskFree,
  type DailyAssignment,
  type DashboardSnapshot,
  type ShiftType,
} from "@/lib/types";
import { AdminPinModal } from "./AdminPinModal";
import { ClaimDeskModal } from "./ClaimDeskModal";
import { CommandPalette } from "./CommandPalette";
import { ConfirmActionModal } from "./ConfirmActionModal";
import { EmployeeAvatar } from "./EmployeeAvatar";
import { NavBar } from "./NavBar";
import { ShiftBadge } from "./ShiftBadge";
import { ShiftProgressBar } from "./ShiftProgressBar";
import { SpotlightCard } from "./SpotlightCard";
import { StudioClockBar } from "./StudioClockBar";
import { ToastStack, type ToastMessage } from "./ToastStack";

const SHIFT_GLOW: Record<ShiftType, string> = {
  Morning:
    "bg-[radial-gradient(ellipse_at_top_right,rgba(251,191,36,0.13),transparent_60%)]",
  General:
    "bg-[radial-gradient(ellipse_at_top_right,rgba(56,189,248,0.13),transparent_60%)]",
  Afternoon:
    "bg-[radial-gradient(ellipse_at_top_right,rgba(167,139,250,0.15),transparent_60%)]",
  Night_WFH: "",
};

function formatEventTime(iso: string, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function DashboardClient({
  initialSnapshot,
}: {
  initialSnapshot: DashboardSnapshot;
}) {
  const { snapshot, refresh, refreshing } = useRealtimeSnapshot(initialSnapshot);
  const [filter, setFilter] = useState<"ALL" | "OCCUPIED" | "FREE">("ALL");
  const [busyDeskId, setBusyDeskId] = useState<string | null>(null);
  const [shuffling, setShuffling] = useState(false);
  const [claimingDeskId, setClaimingDeskId] = useState<string | null>(null);
  const [releaseTarget, setReleaseTarget] = useState<{
    assignment: DailyAssignment;
    mode: "leave" | "wfh";
  } | null>(null);
  const [confirmShuffle, setConfirmShuffle] = useState(false);
  const [showAdminPinModal, setShowAdminPinModal] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: "success" | "error", text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const occupiedCount = snapshot.assignments.filter(
    (a) => !isDeskFree(a.status)
  ).length;
  const freeCount = snapshot.assignments.length - occupiedCount;
  const wfhShiftEmployees = snapshot.employees.filter(
    (e) => e.current_shift === "Night_WFH"
  );
  const dayWfhDesks = snapshot.assignments.filter(
    (a) => a.status === "Free (WFH)"
  );

  const visibleAssignments = snapshot.assignments.filter((a) => {
    if (filter === "OCCUPIED") return !isDeskFree(a.status);
    if (filter === "FREE") return isDeskFree(a.status);
    return true;
  });

  async function executeRelease(
    assignment: DailyAssignment,
    mode: "leave" | "wfh"
  ) {
    setBusyDeskId(assignment.desk_id);
    try {
      const endpoint = mode === "wfh" ? "wfh" : "leave";
      const res = await fetch(
        `/api/desks/${encodeURIComponent(assignment.desk_id)}/${endpoint}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date: snapshot.date }),
        }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        pushToast("error", data.error || "Failed to update desk.");
        return;
      }
      await refresh();
      pushToast(
        "success",
        mode === "wfh"
          ? `${assignment.desk_id} freed (WFH) — seat is open for anyone today.`
          : `${assignment.desk_id} marked Free (Leave) — seat is open today.`
      );
      setReleaseTarget(null);
    } catch {
      pushToast("error", "Network error while updating desk.");
    } finally {
      setBusyDeskId(null);
    }
  }

  async function executeShuffle() {
    setShuffling(true);
    try {
      const res = await fetch("/api/shuffle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: snapshot.date, force: true }),
      });
      const data = (await res.json()) as {
        message?: string;
        error?: string;
        code?: string;
      };
      if (res.status === 401 && data.code === "ADMIN_REQUIRED") {
        setConfirmShuffle(false);
        setShowAdminPinModal(true);
        return;
      }
      if (!res.ok) {
        pushToast("error", data.error || "Failed to shuffle desks.");
        return;
      }
      await refresh();
      setConfirmShuffle(false);
      pushToast("success", data.message || "Desks shuffled for today.");
    } catch {
      pushToast("error", "Network error during shuffle.");
    } finally {
      setShuffling(false);
    }
  }

  return (
    <div className="min-h-screen">
      <NavBar mode={snapshot.mode} adminProtected={snapshot.adminProtected} />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-9">
        {/* Editorial Hero */}
        <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 font-mono-tech text-[11px] font-medium uppercase tracking-widest text-zinc-500">
              <span>{snapshot.date}</span>
              <span>/</span>
              <span>{snapshot.timezone}</span>
            </div>
            <h1 className="mt-2 bg-gradient-to-b from-white via-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-tight text-transparent sm:text-4xl">
              Today&apos;s Seat Map
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-2 text-zinc-300">
                <span className="h-2 w-2 rounded-full bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.85)]" />
                <strong className="font-mono-tech font-semibold text-white">
                  {occupiedCount}/5
                </strong>{" "}
                occupied
              </span>
              <span className="text-zinc-700">·</span>
              <span className="inline-flex items-center gap-2 text-zinc-300">
                <span
                  className={`h-2 w-2 rounded-full ${
                    freeCount > 0
                      ? "animate-beacon bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.95)]"
                      : "bg-zinc-600"
                  }`}
                />
                <strong
                  className={`font-mono-tech font-semibold ${
                    freeCount > 0 ? "text-emerald-300" : "text-zinc-400"
                  }`}
                >
                  {freeCount}
                </strong>{" "}
                {freeCount === 1 ? "seat open" : "seats open"}
              </span>
              <span className="text-zinc-700">·</span>
              <span className="text-zinc-400">
                {wfhShiftEmployees.length + dayWfhDesks.length} WFH
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.08] active:scale-[0.97] disabled:opacity-50 sm:text-sm"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>Sync</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmShuffle(true)}
              disabled={shuffling}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 shadow-[0_0_26px_rgba(255,255,255,0.18)] transition hover:bg-zinc-200 active:scale-[0.97] disabled:opacity-50 sm:text-sm"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>{shuffling ? "Shuffling..." : "Shuffle Desks"}</span>
            </button>
          </div>
        </section>

        {/* Live IST Clock & Shift Spectrum */}
        <StudioClockBar timezone={snapshot.timezone} />

        {/* Architectural Bay Header + Quick Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.025] p-1">
            {[
              { key: "ALL" as const, label: `All (${snapshot.assignments.length})` },
              { key: "OCCUPIED" as const, label: `Occupied (${occupiedCount})` },
              { key: "FREE" as const, label: `Open (${freeCount})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  filter === tab.key
                    ? "bg-white text-zinc-950 shadow-xs"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="hidden font-mono-tech text-[11px] text-zinc-500 md:inline">
            Bay 01–03 Window · Bay 04–05 Studio
          </span>
        </div>

        {/* Unified 3x2 Spatial Bento Desk Grid */}
        <section className="grid gap-4 md:grid-cols-3">
          {visibleAssignments.map((assignment) => {
            const deskNum = getDeskNumber(assignment.desk_id);
            const isFree = isDeskFree(assignment.status);
            const isWfhFree = assignment.status === "Free (WFH)";
            const isBusy = busyDeskId === assignment.desk_id;
            const shiftGlow =
              !isFree && assignment.assigned_shift
                ? SHIFT_GLOW[assignment.assigned_shift]
                : "";
            const bayName = deskNum <= 3 ? "Window Bay" : "Studio Bay";

            return (
              <SpotlightCard
                key={assignment.desk_id}
                className={`flex min-h-[272px] flex-col justify-between overflow-hidden rounded-3xl p-5 ${
                  isWfhFree
                    ? "glass-panel-wfh"
                    : isFree
                    ? "glass-panel-free"
                    : `glass-panel glass-panel-hover ${shiftGlow}`
                }`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-2 -top-4 select-none font-mono-tech text-[88px] font-bold leading-none tracking-tighter text-white/[0.03]"
                >
                  0{deskNum}
                </span>

                {/* Card Header */}
                <div className="relative flex items-center justify-between">
                  <Link
                    href={`/desk/${deskNum}`}
                    className="group inline-flex items-center gap-2"
                  >
                    <span className="font-mono-tech text-xs font-semibold tracking-wider text-zinc-300 transition group-hover:text-white">
                      DESK 0{deskNum}
                    </span>
                    <span className="text-[11px] text-zinc-600">·</span>
                    <span className="text-[11px] text-zinc-500">{bayName}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-zinc-600 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
                  </Link>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                      isWfhFree
                        ? "bg-cyan-400/15 text-cyan-200 ring-cyan-400/30"
                        : isFree
                        ? "bg-emerald-400/15 text-emerald-200 ring-emerald-400/30"
                        : "bg-white/[0.05] text-zinc-300 ring-white/10"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isWfhFree
                          ? "animate-beacon bg-cyan-400"
                          : isFree
                          ? "animate-beacon bg-emerald-400"
                          : "bg-zinc-300"
                      }`}
                    />
                    <span>
                      {isWfhFree
                        ? "Free · WFH"
                        : isFree
                        ? "Free · Leave"
                        : "Occupied"}
                    </span>
                  </span>
                </div>

                {/* Centerpiece */}
                <div className="relative my-5">
                  {isFree ? (
                    <div className="flex items-center gap-4">
                      <div
                        className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-dashed ${
                          isWfhFree
                            ? "border-cyan-400/45 bg-cyan-400/10 text-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.2)]"
                            : "border-emerald-400/45 bg-emerald-400/10 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.2)]"
                        }`}
                      >
                        {isWfhFree ? (
                          <Home className="h-7 w-7" />
                        ) : (
                          <Sparkles className="h-7 w-7" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-lg font-semibold tracking-tight text-white">
                          {isWfhFree ? "Open · WFH Today" : "Open · On Leave"}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-zinc-300/80">
                          {assignment.leave_note ||
                            "Available for anyone in the office today."}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-4">
                        <EmployeeAvatar
                          name={assignment.assigned_to || "?"}
                          photoUrl={assignment.assigned_photo_url}
                          size="lg"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xl font-semibold tracking-tight text-white">
                            {assignment.assigned_to}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            {assignment.assigned_emp_id && (
                              <span className="font-mono-tech text-[11px] text-zinc-500">
                                {assignment.assigned_emp_id}
                              </span>
                            )}
                            {assignment.assigned_shift && (
                              <ShiftBadge shift={assignment.assigned_shift} />
                            )}
                          </div>
                        </div>
                      </div>

                      {assignment.assigned_shift && (
                        <div className="mt-4">
                          <ShiftProgressBar
                            shift={assignment.assigned_shift}
                            timezone={snapshot.timezone}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Row */}
                <div className="relative flex items-center gap-2 border-t border-white/[0.06] pt-3.5">
                  {isFree ? (
                    <button
                      type="button"
                      onClick={() => setClaimingDeskId(assignment.desk_id)}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-zinc-950 transition active:scale-[0.98] ${
                        isWfhFree
                          ? "bg-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.28)] hover:bg-cyan-300"
                          : "bg-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.28)] hover:bg-emerald-300"
                      }`}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Claim This Seat</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setReleaseTarget({ assignment, mode: "wfh" })
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-cyan-400/35 hover:bg-cyan-500/10 hover:text-cyan-200 active:scale-[0.98] disabled:opacity-50"
                      >
                        <Home className="h-3.5 w-3.5" />
                        <span>WFH</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setReleaseTarget({ assignment, mode: "leave" })
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-rose-400/35 hover:bg-rose-500/10 hover:text-rose-200 active:scale-[0.98] disabled:opacity-50"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        <span>Leave</span>
                      </button>
                    </>
                  )}

                  <Link
                    href={`/desk/${deskNum}`}
                    title={`Open Desk-0${deskNum} QR Pass`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400 transition hover:border-white/20 hover:text-white"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </SpotlightCard>
            );
          })}

          {/* QR Studio Bento Tile */}
          {filter === "ALL" && (
            <Link
              href="/qr"
              className="glass-panel glass-panel-hover group relative flex min-h-[272px] flex-col justify-between overflow-hidden rounded-3xl border-dashed border-white/15 p-5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-xs font-semibold tracking-wider text-zinc-500">
                  STATIC QR
                </span>
                <ArrowUpRight className="h-4 w-4 text-zinc-500 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
              </div>

              <div className="my-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-white transition group-hover:scale-105 group-hover:bg-white group-hover:text-zinc-950">
                  <QrCode className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-semibold tracking-tight text-white">
                  Print QR Stickers
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Download PNGs or print die-cut stickers for the entrance board
                  and individual tables.
                </p>
              </div>

              <div className="font-mono-tech text-[11px] text-zinc-500 transition group-hover:text-zinc-300">
                Open QR Studio →
              </div>
            </Link>
          )}
        </section>

        {/* Bottom Strip: Remote / WFH Today + Live Activity */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="glass-panel rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono-tech text-[10px] uppercase tracking-widest text-zinc-500">
                  Remote Today
                </div>
                <h2 className="mt-0.5 text-sm font-semibold text-white">
                  WFH Pool &amp; Night Shift
                </h2>
              </div>
              <Link
                href="/roster"
                className="text-xs font-medium text-zinc-400 transition hover:text-white"
              >
                Edit roster →
              </Link>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {wfhShiftEmployees.map((emp) => (
                <span
                  key={emp.emp_id}
                  className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] py-1 pl-1 pr-3 text-xs text-zinc-300"
                >
                  <EmployeeAvatar
                    name={emp.name}
                    photoUrl={emp.photo_url}
                    size="xs"
                  />
                  <span className="font-medium text-white">{emp.name}</span>
                  <span className="font-mono-tech text-[10px] text-zinc-500">
                    Night WFH
                  </span>
                </span>
              ))}

              {dayWfhDesks.map((d) => (
                <span
                  key={d.desk_id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-200"
                >
                  <Home className="h-3 w-3" />
                  <span>{d.leave_note || `${d.desk_id} WFH`}</span>
                </span>
              ))}

              {wfhShiftEmployees.length === 0 && dayWfhDesks.length === 0 && (
                <span className="text-xs text-zinc-500">
                  No WFH employees today.
                </span>
              )}
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-zinc-400" />
                <h2 className="text-sm font-semibold text-white">
                  Activity Stream
                </h2>
              </div>
              <span className="font-mono-tech text-[10px] uppercase tracking-widest text-zinc-500">
                Live
              </span>
            </div>

            {snapshot.activity.length === 0 ? (
              <p className="mt-3 text-xs text-zinc-500">
                No seat changes recorded yet today.
              </p>
            ) : (
              <ul className="mt-3 max-h-36 space-y-2 overflow-y-auto pr-1">
                {snapshot.activity.map((item) => {
                  const dotColor =
                    item.action === "MARK_LEAVE"
                      ? "bg-rose-400"
                      : item.action === "MARK_WFH"
                      ? "bg-cyan-400"
                      : item.action === "CLAIM_DESK"
                      ? "bg-emerald-400"
                      : "bg-indigo-400";
                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.025] px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`}
                        />
                        <span className="truncate text-zinc-300">
                          {item.details}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono-tech text-[11px] text-zinc-500">
                        {formatEventTime(item.created_at, snapshot.timezone)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </main>

      <CommandPalette onTriggerShuffle={() => setConfirmShuffle(true)} />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((t) => t.id !== id))
        }
      />

      {claimingDeskId && (
        <ClaimDeskModal
          deskId={claimingDeskId}
          date={snapshot.date}
          employees={snapshot.employees}
          onClose={() => setClaimingDeskId(null)}
          onSuccess={async () => {
            await refresh();
            pushToast("success", `${claimingDeskId} occupied for today.`);
          }}
        />
      )}

      {releaseTarget && (
        <ConfirmActionModal
          title={
            releaseTarget.mode === "wfh"
              ? `Mark ${releaseTarget.assignment.assigned_to || releaseTarget.assignment.desk_id} as WFH today?`
              : `Mark ${releaseTarget.assignment.desk_id} as Free (Leave)?`
          }
          description={
            releaseTarget.mode === "wfh"
              ? `${releaseTarget.assignment.assigned_to || "Current occupant"} will work from home today, freeing ${releaseTarget.assignment.desk_id} for anyone else in the office.`
              : `${releaseTarget.assignment.assigned_to || "Current occupant"} will be cleared from ${releaseTarget.assignment.desk_id} for ${snapshot.date}, making it immediately available.`
          }
          confirmLabel={
            releaseTarget.mode === "wfh" ? "Confirm WFH" : "Confirm Leave"
          }
          tone={releaseTarget.mode === "wfh" ? "primary" : "danger"}
          busy={busyDeskId === releaseTarget.assignment.desk_id}
          onConfirm={() =>
            void executeRelease(releaseTarget.assignment, releaseTarget.mode)
          }
          onClose={() => setReleaseTarget(null)}
        />
      )}

      {confirmShuffle && (
        <ConfirmActionModal
          title="Re-shuffle all 5 desks for today?"
          description="This will randomly reassign Desk-1 through Desk-5 across active Morning, General, and Afternoon employees, replacing today's current seat map."
          confirmLabel="Re-shuffle Today"
          tone="primary"
          busy={shuffling}
          onConfirm={() => void executeShuffle()}
          onClose={() => setConfirmShuffle(false)}
        />
      )}

      {showAdminPinModal && (
        <AdminPinModal
          onClose={() => setShowAdminPinModal(false)}
          onUnlocked={() => executeShuffle()}
        />
      )}
    </div>
  );
}
