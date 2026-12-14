"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Home,
  Sparkles,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { getDeskNumber } from "@/lib/shuffle";
import { useRealtimeSnapshot } from "@/lib/useRealtimeSnapshot";
import {
  DESK_IDS,
  isDeskFree,
  type DashboardSnapshot,
} from "@/lib/types";
import { ClaimDeskModal } from "./ClaimDeskModal";
import { CommandPalette } from "./CommandPalette";
import { ConfirmActionModal } from "./ConfirmActionModal";
import { EmployeeAvatar } from "./EmployeeAvatar";
import { NavBar } from "./NavBar";
import { ShiftBadge } from "./ShiftBadge";
import { ShiftProgressBar } from "./ShiftProgressBar";
import { SpotlightCard } from "./SpotlightCard";
import { ToastStack, type ToastMessage } from "./ToastStack";

export function DeskDetailClient({
  deskId,
  initialSnapshot,
}: {
  deskId: string;
  initialSnapshot: DashboardSnapshot;
}) {
  const { snapshot, refresh } = useRealtimeSnapshot(initialSnapshot);
  const [busy, setBusy] = useState(false);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [releaseMode, setReleaseMode] = useState<"leave" | "wfh" | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: "success" | "error", text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const assignment = snapshot.assignments.find((a) => a.desk_id === deskId);
  const deskNum = getDeskNumber(deskId);
  const isFree = !assignment || isDeskFree(assignment.status);
  const isWfhFree = assignment?.status === "Free (WFH)";

  async function executeRelease(mode: "leave" | "wfh") {
    setBusy(true);
    try {
      const endpoint = mode === "wfh" ? "wfh" : "leave";
      const res = await fetch(
        `/api/desks/${encodeURIComponent(deskId)}/${endpoint}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date: snapshot.date }),
        }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        pushToast("error", data.error || "Could not update desk status.");
        return;
      }
      await refresh();
      setReleaseMode(null);
      pushToast(
        "success",
        mode === "wfh"
          ? `${deskId} freed (WFH). Anyone else can occupy it today.`
          : `${deskId} marked Free (Leave). Anyone else can occupy it today.`
      );
    } catch {
      pushToast("error", "Network error while updating desk.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen">
      <NavBar mode={snapshot.mode} adminProtected={snapshot.adminProtected} />

      <main className="mx-auto max-w-md px-4 py-6 sm:px-6 sm:py-10">
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.08] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Overview</span>
          </Link>

          <span className="font-mono-tech text-xs text-zinc-500">
            {snapshot.date}
          </span>
        </div>

        {/* Desk Switcher Dock */}
        <div className="mb-5 grid grid-cols-5 gap-1.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-1.5">
          {DESK_IDS.map((id) => {
            const num = getDeskNumber(id);
            const active = id === deskId;
            return (
              <Link
                key={id}
                href={`/desk/${num}`}
                className={`rounded-xl py-2 text-center font-mono-tech text-xs font-semibold transition ${
                  active
                    ? "bg-white text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                0{num}
              </Link>
            );
          })}
        </div>

        {/* Titanium Wallet Desk Pass */}
        <SpotlightCard
          className={`overflow-hidden rounded-[28px] p-6 sm:p-8 ${
            isWfhFree
              ? "glass-panel-wfh"
              : isFree
              ? "glass-panel-free"
              : "glass-panel"
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-3 -top-6 select-none font-mono-tech text-[120px] font-bold leading-none tracking-tighter text-white/[0.035]"
          >
            0{deskNum}
          </span>

          <div className="relative flex items-center justify-between">
            <div>
              <div className="font-mono-tech text-[10px] font-medium uppercase tracking-widest text-zinc-500">
                {deskNum <= 3 ? "Window Bay" : "Studio Bay"} · QR Pass
              </div>
              <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-white">
                {deskId}
              </h1>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
                isWfhFree
                  ? "bg-cyan-400/15 text-cyan-200 ring-cyan-400/30"
                  : isFree
                  ? "bg-emerald-400/15 text-emerald-200 ring-emerald-400/30"
                  : "bg-white/[0.06] text-zinc-200 ring-white/15"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isWfhFree
                    ? "animate-beacon bg-cyan-400"
                    : isFree
                    ? "animate-beacon bg-emerald-400"
                    : "bg-white"
                }`}
              />
              <span>
                {isWfhFree
                  ? "Free (WFH)"
                  : isFree
                  ? "Free (Leave)"
                  : "Occupied"}
              </span>
            </span>
          </div>

          <div className="relative my-8 flex flex-col items-center text-center">
            {isFree ? (
              <>
                <div
                  className={`flex h-24 w-24 items-center justify-center rounded-3xl border border-dashed ${
                    isWfhFree
                      ? "border-cyan-400/45 bg-cyan-400/10 text-cyan-300 shadow-[0_0_40px_rgba(34,211,238,0.22)]"
                      : "border-emerald-400/45 bg-emerald-400/10 text-emerald-300 shadow-[0_0_40px_rgba(16,185,129,0.22)]"
                  }`}
                >
                  {isWfhFree ? (
                    <Home className="h-10 w-10" />
                  ) : (
                    <Sparkles className="h-10 w-10" />
                  )}
                </div>
                <div
                  className={`mt-5 font-mono-tech text-[11px] uppercase tracking-widest ${
                    isWfhFree ? "text-cyan-300" : "text-emerald-300"
                  }`}
                >
                  {isWfhFree ? "WFH Today · Seat Open" : "Available Today"}
                </div>
                <div className="mt-1 text-2xl font-semibold tracking-tight text-white">
                  Open Seat
                </div>
                <p className="mt-2 max-w-xs text-xs leading-relaxed text-zinc-300/80">
                  {assignment?.leave_note ||
                    "No one is seated here right now. Tap below to occupy for today."}
                </p>
              </>
            ) : (
              <>
                <EmployeeAvatar
                  name={assignment.assigned_to || "?"}
                  photoUrl={assignment.assigned_photo_url}
                  size="xl"
                />
                <div className="mt-5 font-mono-tech text-[10px] uppercase tracking-widest text-zinc-500">
                  Seated Today
                </div>
                <div className="mt-1 text-3xl font-semibold tracking-tight text-white">
                  {assignment.assigned_to}
                </div>
                {assignment.assigned_emp_id && (
                  <div className="mt-1 font-mono-tech text-xs text-zinc-400">
                    {assignment.assigned_emp_id}
                  </div>
                )}
                {assignment.assigned_shift && (
                  <div className="mt-4 w-full max-w-xs space-y-3">
                    <div className="flex justify-center">
                      <ShiftBadge shift={assignment.assigned_shift} />
                    </div>
                    <ShiftProgressBar
                      shift={assignment.assigned_shift}
                      timezone={snapshot.timezone}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <div className="relative space-y-2.5 border-t border-white/[0.07] pt-5">
            {isFree ? (
              <button
                type="button"
                onClick={() => setShowClaimModal(true)}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold text-zinc-950 transition active:scale-[0.98] ${
                  isWfhFree
                    ? "bg-cyan-400 shadow-[0_0_28px_rgba(34,211,238,0.3)] hover:bg-cyan-300"
                    : "bg-emerald-400 shadow-[0_0_28px_rgba(52,211,153,0.3)] hover:bg-emerald-300"
                }`}
              >
                <UserPlus className="h-4 w-4" />
                <span>Claim This Desk for Today</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setReleaseMode("wfh")}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-cyan-400/25 bg-cyan-500/10 px-4 py-3.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 active:scale-[0.98] disabled:opacity-50 sm:text-sm"
                >
                  <Home className="h-4 w-4" />
                  <span>WFH Today</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setReleaseMode("leave")}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 active:scale-[0.98] disabled:opacity-50 sm:text-sm"
                >
                  <UserMinus className="h-4 w-4" />
                  <span>Mark Leave</span>
                </button>
              </div>
            )}

            <Link
              href="/"
              className="inline-flex w-full items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] px-5 py-3 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.06] hover:text-white"
            >
              See All 5 Desks
            </Link>
          </div>
        </SpotlightCard>
      </main>

      <CommandPalette />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((t) => t.id !== id))
        }
      />

      {showClaimModal && (
        <ClaimDeskModal
          deskId={deskId}
          date={snapshot.date}
          employees={snapshot.employees}
          onClose={() => setShowClaimModal(false)}
          onSuccess={async () => {
            await refresh();
            pushToast("success", `${deskId} occupied for today.`);
          }}
        />
      )}

      {releaseMode && assignment && (
        <ConfirmActionModal
          title={
            releaseMode === "wfh"
              ? `Mark ${assignment.assigned_to || deskId} as WFH today?`
              : `Mark ${deskId} as Free (Leave)?`
          }
          description={
            releaseMode === "wfh"
              ? `${assignment.assigned_to || "Current occupant"} will work from home today, freeing ${deskId} for anyone else in the office.`
              : `${assignment.assigned_to || "Current occupant"} will be cleared from ${deskId} for ${snapshot.date}, allowing someone else to occupy it.`
          }
          confirmLabel={
            releaseMode === "wfh" ? "Confirm WFH" : "Confirm Leave"
          }
          tone={releaseMode === "wfh" ? "primary" : "danger"}
          busy={busy}
          onConfirm={() => void executeRelease(releaseMode)}
          onClose={() => setReleaseMode(null)}
        />
      )}
    </div>
  );
}
