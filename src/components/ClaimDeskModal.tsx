"use client";

import { useState } from "react";
import { UserCheck, X } from "lucide-react";
import type { Employee } from "@/lib/types";
import { EmployeeAvatar } from "./EmployeeAvatar";

interface ClaimDeskModalProps {
  deskId: string;
  date: string;
  employees: Employee[];
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

export function ClaimDeskModal({
  deskId,
  date,
  employees,
  onClose,
  onSuccess,
}: ClaimDeskModalProps) {
  const [selectedEmpId, setSelectedEmpId] = useState<string>("");
  const [customName, setCustomName] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedEmployee = employees.find((e) => e.emp_id === selectedEmpId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const occupantName = selectedEmployee
      ? selectedEmployee.name
      : customName.trim();

    if (!occupantName) {
      setError("Pick a team member or type your name below.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/desks/${encodeURIComponent(deskId)}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          occupantName,
          empId: selectedEmployee?.emp_id || null,
          shift: selectedEmployee?.current_shift || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not claim desk.");
        return;
      }
      await onSuccess();
      onClose();
    } catch {
      setError("Network error while claiming desk.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="animate-modal-in w-full max-w-md rounded-3xl border border-white/10 bg-[#111217] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/25">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                Claim {deskId}
              </h3>
              <p className="font-mono-tech text-[11px] text-zinc-400">
                {date} · Free for today
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400">
              Quick pick from team
            </label>
            <div className="mt-2 grid max-h-44 grid-cols-2 gap-2 overflow-y-auto pr-1">
              {employees.map((emp) => {
                const active = selectedEmpId === emp.emp_id;
                return (
                  <button
                    key={emp.emp_id}
                    type="button"
                    onClick={() => {
                      setSelectedEmpId(active ? "" : emp.emp_id);
                      if (!active) setCustomName("");
                    }}
                    className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition ${
                      active
                        ? "border-emerald-400/50 bg-emerald-400/10 text-white"
                        : "border-white/[0.07] bg-white/[0.02] text-zinc-300 hover:border-white/15 hover:bg-white/[0.05]"
                    }`}
                  >
                    <EmployeeAvatar
                      name={emp.name}
                      photoUrl={emp.photo_url}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">
                        {emp.name}
                      </div>
                      <div className="truncate font-mono-tech text-[10px] text-zinc-500">
                        {emp.current_shift}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {!selectedEmpId && (
            <div>
              <label className="block text-xs font-medium text-zinc-400">
                Or enter visiting member name
              </label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g., Meera (QA)"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-400/60 focus:outline-none"
                autoFocus
              />
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.05]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300 disabled:opacity-50"
            >
              {submitting ? "Claiming..." : "Occupy Desk"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
