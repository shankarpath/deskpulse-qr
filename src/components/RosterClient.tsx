"use client";

import { useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { SHIFT_META, type Employee, type ShiftType } from "@/lib/types";
import { AdminPinModal } from "./AdminPinModal";
import { CommandPalette } from "./CommandPalette";
import { EmployeeAvatar } from "./EmployeeAvatar";
import { NavBar } from "./NavBar";
import { ShiftBadge } from "./ShiftBadge";
import { SpotlightCard } from "./SpotlightCard";

const SHIFT_OPTIONS: ShiftType[] = [
  "Morning",
  "General",
  "Afternoon",
  "Night_WFH",
];

const SHORT_SHIFT_LABEL: Record<ShiftType, string> = {
  Morning: "Morning",
  General: "General",
  Afternoon: "Afternoon",
  Night_WFH: "WFH",
};

async function compressAvatarFile(file: File): Promise<File> {
  if (typeof window === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const size = 320;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    const minDim = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - minDim) / 2;
    const sy = (bitmap.height - minDim) / 2;
    ctx.drawImage(bitmap, sx, sy, minDim, minDim, 0, 0, size, size);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.86)
    );
    if (!blob) return file;
    return new File([blob], "avatar.webp", { type: "image/webp" });
  } catch {
    return file;
  }
}

export function RosterClient({
  initialEmployees,
  mode,
  adminProtected,
}: {
  initialEmployees: Employee[];
  mode: "supabase" | "local";
  adminProtected: boolean;
}) {
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees);
  const [filter, setFilter] = useState<"ALL" | ShiftType>("ALL");
  const [editorOpen, setEditorOpen] = useState(false);
  const [empId, setEmpId] = useState("");
  const [name, setName] = useState("");
  const [shift, setShift] = useState<ShiftType>("Morning");
  const [photoUrl, setPhotoUrl] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showAdminPin, setShowAdminPin] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const counts: Record<ShiftType, number> = {
    Morning: employees.filter((e) => e.current_shift === "Morning").length,
    General: employees.filter((e) => e.current_shift === "General").length,
    Afternoon: employees.filter((e) => e.current_shift === "Afternoon").length,
    Night_WFH: employees.filter((e) => e.current_shift === "Night_WFH").length,
  };

  const officePoolCount = counts.Morning + counts.General + counts.Afternoon;
  const visibleEmployees =
    filter === "ALL"
      ? employees
      : employees.filter((e) => e.current_shift === filter);

  async function refreshList() {
    const res = await fetch("/api/employees", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { employees: Employee[] };
      setEmployees(data.employees);
    }
  }

  function resetForm() {
    setEmpId("");
    setName("");
    setShift("Morning");
    setPhotoUrl("");
    setEditingId(null);
    setEditorOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function openNew() {
    setEmpId("");
    setName("");
    setShift("Morning");
    setPhotoUrl("");
    setEditingId(null);
    setErrorMsg(null);
    setStatusMsg(null);
    setEditorOpen(true);
  }

  function startEdit(emp: Employee) {
    setEmpId(emp.emp_id);
    setName(emp.name);
    setShift(emp.current_shift);
    setPhotoUrl(emp.photo_url || "");
    setEditingId(emp.emp_id);
    setErrorMsg(null);
    setStatusMsg(null);
    setEditorOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handlePhotoFileSelected(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setUploadingPhoto(true);
    setErrorMsg(null);
    try {
      const compressed = await compressAvatarFile(rawFile);
      const formData = new FormData();
      formData.append("file", compressed);
      formData.append("emp_id", empId.trim() || "EMP");

      const res = await fetch("/api/employees/photo", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        photo_url?: string;
        error?: string;
        code?: string;
      };
      if (res.status === 401 && data.code === "ADMIN_REQUIRED") {
        setShowAdminPin(true);
        return;
      }
      if (!res.ok || !data.photo_url) {
        setErrorMsg(data.error || "Photo upload failed.");
        return;
      }
      setPhotoUrl(data.photo_url);
      setStatusMsg("Photo uploaded — click Save to apply.");
    } catch {
      setErrorMsg("Network error while uploading photo.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSaveEmployee(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!empId.trim() || !name.trim()) {
      setErrorMsg("Employee ID and Name are required.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emp_id: empId.trim().toUpperCase(),
          name: name.trim(),
          current_shift: shift,
          photo_url: photoUrl.trim() || null,
        }),
      });
      const data = (await res.json()) as { error?: string; code?: string };
      if (res.status === 401 && data.code === "ADMIN_REQUIRED") {
        setShowAdminPin(true);
        return;
      }
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to save employee.");
        return;
      }
      const wasEdit = Boolean(editingId);
      resetForm();
      await refreshList();
      setStatusMsg(
        wasEdit ? "Member profile updated." : "Member added to roster."
      );
    } catch {
      setErrorMsg("Network error while saving employee.");
    } finally {
      setSaving(false);
    }
  }

  async function handleShiftChange(emp: Employee, newShift: ShiftType) {
    if (emp.current_shift === newShift) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emp_id: emp.emp_id,
          name: emp.name,
          current_shift: newShift,
          photo_url: emp.photo_url || null,
        }),
      });
      const data = (await res.json()) as { error?: string; code?: string };
      if (res.status === 401 && data.code === "ADMIN_REQUIRED") {
        setShowAdminPin(true);
        return;
      }
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to update shift.");
        return;
      }
      await refreshList();
      setStatusMsg(`Updated ${emp.name} to ${SHIFT_META[newShift].label}.`);
    } catch {
      setErrorMsg("Network error updating shift.");
    }
  }

  async function handleDelete(targetId: string) {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `/api/employees?emp_id=${encodeURIComponent(targetId)}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as { error?: string; code?: string };
      if (res.status === 401 && data.code === "ADMIN_REQUIRED") {
        setShowAdminPin(true);
        return;
      }
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to remove employee.");
        return;
      }
      if (editingId === targetId) resetForm();
      await refreshList();
      setStatusMsg(`Removed ${targetId} from roster.`);
    } catch {
      setErrorMsg("Network error deleting employee.");
    }
  }

  return (
    <div className="min-h-screen">
      <NavBar mode={mode} adminProtected={adminProtected} />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-9">
        {/* Editorial Header */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="font-mono-tech text-[11px] font-medium uppercase tracking-widest text-zinc-500">
              Team Directory &amp; Photos
            </div>
            <h1 className="mt-2 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-tight text-transparent sm:text-4xl">
              Roster &amp; Shifts
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-zinc-400">
              <span className="inline-flex items-center gap-1.5 text-zinc-200">
                <CheckCircle2
                  className={`h-4 w-4 ${
                    officePoolCount === 5
                      ? "text-emerald-400"
                      : "text-amber-400"
                  }`}
                />
                <strong className="font-mono-tech text-white">
                  {officePoolCount}/5
                </strong>{" "}
                office pool seats
              </span>
              <span className="text-zinc-700">·</span>
              <span>Target: 2 Morning, 1 General, 2 Afternoon</span>
            </div>
          </div>

          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 self-start rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 shadow-[0_0_24px_rgba(255,255,255,0.16)] transition hover:bg-zinc-200 active:scale-[0.97] sm:self-auto sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Add Member</span>
          </button>
        </section>

        {/* Filter Bar + Quota Pills */}
        <section className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter("ALL")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              filter === "ALL"
                ? "bg-white text-zinc-950"
                : "border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white"
            }`}
          >
            All ({employees.length})
          </button>
          {SHIFT_OPTIONS.map((s) => {
            const active = filter === s;
            const meta = SHIFT_META[s];
            return (
              <button
                key={s}
                type="button"
                onClick={() => setFilter(s)}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-white text-zinc-950"
                    : "border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white"
                }`}
              >
                <span>{meta.label}</span>
                <span className="font-mono-tech text-[11px] opacity-70">
                  {counts[s]}
                  {s !== "Night_WFH" ? `/${meta.targetOfficeCount}` : ""}
                </span>
              </button>
            );
          })}
        </section>

        {statusMsg && (
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-200">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Collapsible Editor Drawer Card */}
        {editorOpen && (
          <form
            onSubmit={handleSaveEmployee}
            className="glass-panel animate-modal-in rounded-3xl p-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono-tech text-[10px] uppercase tracking-widest text-zinc-500">
                  {editingId ? "Edit Profile" : "New Member"}
                </div>
                <h2 className="mt-0.5 text-base font-semibold text-white">
                  {editingId
                    ? `${name || editingId} (${editingId})`
                    : "Add Team Member"}
                </h2>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start">
              {/* Portrait Dropzone */}
              <div className="flex items-center gap-4 sm:flex-col sm:items-center">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="group relative rounded-3xl focus:outline-none"
                  title="Upload headshot"
                >
                  <EmployeeAvatar
                    name={name || empId || "?"}
                    photoUrl={photoUrl || null}
                    size="xl"
                  />
                  <span className="absolute inset-0 flex items-center justify-center rounded-3xl bg-black/55 text-white opacity-0 transition group-hover:opacity-100">
                    <Camera className="h-6 w-6" />
                  </span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handlePhotoFileSelected(e)}
                  className="hidden"
                />

                <div className="flex flex-col gap-1.5 sm:items-center">
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10 disabled:opacity-50"
                  >
                    {uploadingPhoto ? (
                      <>
                        <Upload className="h-3.5 w-3.5 animate-pulse" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="h-3.5 w-3.5" />
                        <span>Upload Photo</span>
                      </>
                    )}
                  </button>
                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoUrl("")}
                      className="text-[11px] font-medium text-rose-300 hover:underline"
                    >
                      Remove photo
                    </button>
                  )}
                </div>
              </div>

              {/* Fields */}
              <div className="grid flex-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-zinc-400">
                    Employee ID
                  </label>
                  <input
                    type="text"
                    value={empId}
                    onChange={(e) => setEmpId(e.target.value)}
                    disabled={Boolean(editingId)}
                    placeholder="e.g. EMP08"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 font-mono-tech text-sm text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rahul"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-400">
                    Shift Assignment
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {SHIFT_OPTIONS.map((s) => {
                      const active = shift === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setShift(s)}
                          className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                            active
                              ? "border-white/40 bg-white text-zinc-950 font-semibold"
                              : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/20"
                          }`}
                        >
                          <div>{SHIFT_META[s].label}</div>
                          <div
                            className={`mt-0.5 font-mono-tech text-[10px] ${
                              active ? "text-zinc-600" : "text-zinc-500"
                            }`}
                          >
                            {SHIFT_META[s].hours}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-400">
                    Photo URL (auto-filled on upload, or paste external URL)
                  </label>
                  <input
                    type="text"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="https://... or upload photo on left"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 font-mono-tech text-xs text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1 sm:col-span-2">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.05]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploadingPhoto}
                    className="rounded-xl bg-white px-5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                      ? "Save Changes"
                      : "Save Member"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Member Cards Grid */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleEmployees.map((emp) => {
            const excluded =
              SHIFT_META[emp.current_shift].excludedFromDeskPool;
            return (
              <SpotlightCard
                key={emp.emp_id}
                className="glass-panel glass-panel-hover flex flex-col justify-between rounded-3xl p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <EmployeeAvatar
                        name={emp.name}
                        photoUrl={emp.photo_url}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <div className="font-mono-tech text-[11px] text-zinc-500">
                          {emp.emp_id}
                        </div>
                        <div className="truncate text-lg font-semibold tracking-tight text-white">
                          {emp.name}
                        </div>
                        <div className="mt-1.5">
                          <ShiftBadge shift={emp.current_shift} />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick Shift Pill Switcher */}
                  <div className="mt-5">
                    <div className="mb-1.5 flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                      <span>Quick Shift</span>
                      <span>
                        {excluded ? "Excluded (WFH)" : "In Desk Pool"}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/[0.07] bg-white/[0.02] p-1">
                      {SHIFT_OPTIONS.map((s) => {
                        const active = emp.current_shift === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => void handleShiftChange(emp, s)}
                            className={`rounded-lg py-1.5 text-[11px] font-medium transition ${
                              active
                                ? "bg-white text-zinc-950 shadow-xs"
                                : "text-zinc-400 hover:bg-white/[0.05] hover:text-white"
                            }`}
                          >
                            {SHORT_SHIFT_LABEL[s]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-3.5">
                  <button
                    type="button"
                    onClick={() => startEdit(emp)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.07]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit / Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(emp.emp_id)}
                    title={`Remove ${emp.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400 transition hover:border-rose-400/35 hover:bg-rose-500/10 hover:text-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </SpotlightCard>
            );
          })}
        </section>
      </main>

      <CommandPalette />

      {showAdminPin && (
        <AdminPinModal
          onClose={() => setShowAdminPin(false)}
          onUnlocked={() => refreshList()}
        />
      )}
    </div>
  );
}
