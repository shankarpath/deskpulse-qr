import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { isAdminPinConfigured } from "./adminAuth";
import {
  generateDailyAssignments,
  getAppTimezone,
  getDeskNumber,
  getTodayDateString,
} from "./shuffle";
import { createServerSupabaseClient, isSupabaseConfigured } from "./supabase";
import {
  DESK_IDS,
  type ActivityAction,
  type ActivityLog,
  type DailyAssignment,
  type DashboardSnapshot,
  type Desk,
  type Employee,
  type ShiftType,
} from "./types";

interface LocalDatabase {
  employees: Employee[];
  desks: Desk[];
  daily_assignments: DailyAssignment[];
  activity_logs: ActivityLog[];
}

function getBaseAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  );
}

export function getDefaultDesks(): Desk[] {
  const baseUrl = getBaseAppUrl();
  return DESK_IDS.map((desk_id) => ({
    desk_id,
    qr_url: `${baseUrl}/desk/${getDeskNumber(desk_id)}`,
  }));
}

export function getDefaultEmployees(): Employee[] {
  return [
    { emp_id: "EMP01", name: "Rahul", current_shift: "Morning", photo_url: null },
    { emp_id: "EMP02", name: "Priya", current_shift: "Morning", photo_url: null },
    { emp_id: "EMP03", name: "Arjun", current_shift: "General", photo_url: null },
    { emp_id: "EMP04", name: "Sneha", current_shift: "Afternoon", photo_url: null },
    { emp_id: "EMP05", name: "Vikram", current_shift: "Afternoon", photo_url: null },
    { emp_id: "EMP06", name: "Ananya", current_shift: "Night_WFH", photo_url: null },
    { emp_id: "EMP07", name: "Karthik", current_shift: "Night_WFH", photo_url: null },
  ];
}

function getLocalDbPath(): string {
  return path.join(process.cwd(), "data", "db.json");
}

let writeQueue: Promise<void> = Promise.resolve();

function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function readLocalDb(): Promise<LocalDatabase> {
  const dbPath = getLocalDbPath();
  try {
    const raw = await fs.readFile(dbPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    return {
      employees:
        parsed.employees && parsed.employees.length > 0
          ? parsed.employees
          : getDefaultEmployees(),
      desks:
        parsed.desks && parsed.desks.length > 0
          ? parsed.desks
          : getDefaultDesks(),
      daily_assignments: Array.isArray(parsed.daily_assignments)
        ? parsed.daily_assignments
        : [],
      activity_logs: Array.isArray(parsed.activity_logs)
        ? parsed.activity_logs
        : [],
    };
  } catch {
    const initial: LocalDatabase = {
      employees: getDefaultEmployees(),
      desks: getDefaultDesks(),
      daily_assignments: [],
      activity_logs: [],
    };
    await writeLocalDb(initial);
    return initial;
  }
}

async function writeLocalDb(db: LocalDatabase): Promise<void> {
  const dbPath = getLocalDbPath();
  await fs.mkdir(path.dirname(dbPath), { recursive: true });
  await fs.writeFile(dbPath, JSON.stringify(db, null, 2), "utf8");
}

function hydrateAssignmentPhotos(
  assignments: DailyAssignment[],
  employees: Employee[]
): DailyAssignment[] {
  const byId = new Map(employees.map((e) => [e.emp_id, e]));
  const byName = new Map(employees.map((e) => [e.name.toLowerCase(), e]));

  return assignments.map((a) => {
    if (a.status !== "Occupied" || !a.assigned_to) {
      return { ...a, assigned_photo_url: null };
    }
    const matched =
      (a.assigned_emp_id && byId.get(a.assigned_emp_id)) ||
      byName.get(a.assigned_to.toLowerCase());
    return {
      ...a,
      assigned_photo_url: matched?.photo_url ?? a.assigned_photo_url ?? null,
    };
  });
}

async function appendSupabaseActivity(params: {
  date: string;
  action: ActivityAction;
  deskId?: string | null;
  actor: string;
  details: string;
}) {
  const supabase = createServerSupabaseClient();
  if (!supabase) return;
  try {
    await supabase.from("activity_logs").insert({
      date: params.date,
      action: params.action,
      desk_id: params.deskId ?? null,
      actor: params.actor,
      details: params.details,
    });
  } catch {
    // Non-fatal if activity_logs table hasn't been created yet
  }
}

function makeLocalActivity(params: {
  date: string;
  action: ActivityAction;
  deskId?: string | null;
  actor: string;
  details: string;
}): ActivityLog {
  return {
    id: crypto.randomUUID(),
    date: params.date,
    action: params.action,
    desk_id: params.deskId ?? null,
    actor: params.actor,
    details: params.details,
    created_at: new Date().toISOString(),
  };
}

async function ensureSupabaseDesks(): Promise<Desk[]> {
  const supabase = createServerSupabaseClient();
  if (!supabase) return getDefaultDesks();

  const { data: existing, error } = await supabase
    .from("desks")
    .select("desk_id, qr_url")
    .order("desk_id");

  if (error) {
    throw new Error(`Failed to fetch desks: ${error.message}`);
  }

  if (existing && existing.length >= DESK_IDS.length) {
    return existing as Desk[];
  }

  const defaults = getDefaultDesks();
  const { error: upsertErr } = await supabase
    .from("desks")
    .upsert(defaults, { onConflict: "desk_id" });

  if (upsertErr) {
    throw new Error(`Failed to seed desks: ${upsertErr.message}`);
  }
  return defaults;
}

export async function getDashboardSnapshot(
  dateInput?: string
): Promise<DashboardSnapshot> {
  const timezone = getAppTimezone();
  const date = dateInput || getTodayDateString(timezone);
  const adminProtected = isAdminPinConfigured();

  if (isSupabaseConfigured()) {
    const supabase = createServerSupabaseClient()!;
    const desks = await ensureSupabaseDesks();

    const [
      { data: empData, error: empErr },
      { data: assignData, error: assignErr },
      { data: activityData },
    ] = await Promise.all([
      supabase
        .from("employees")
        .select("emp_id, name, current_shift, photo_url")
        .order("emp_id"),
      supabase
        .from("daily_assignments")
        .select(
          "date, desk_id, assigned_to, assigned_emp_id, assigned_shift, assigned_photo_url, leave_note, status, updated_at"
        )
        .eq("date", date)
        .order("desk_id"),
      supabase
        .from("activity_logs")
        .select("id, date, action, desk_id, actor, details, created_at")
        .eq("date", date)
        .order("created_at", { ascending: false })
        .limit(15),
    ]);

    if (empErr) throw new Error(`Failed to load employees: ${empErr.message}`);
    if (assignErr)
      throw new Error(`Failed to load daily assignments: ${assignErr.message}`);

    const employees = (empData || []) as Employee[];
    let assignments = (assignData || []) as DailyAssignment[];

    if (assignments.length === 0 && employees.length > 0) {
      const generated = generateDailyAssignments({ date, desks, employees });
      const { data: inserted, error: insertErr } = await supabase
        .from("daily_assignments")
        .upsert(generated, { onConflict: "date,desk_id" })
        .select(
          "date, desk_id, assigned_to, assigned_emp_id, assigned_shift, assigned_photo_url, leave_note, status, updated_at"
        );
      if (insertErr) {
        throw new Error(`Failed to initialize daily assignments: ${insertErr.message}`);
      }
      assignments = (inserted || generated) as DailyAssignment[];
      await appendSupabaseActivity({
        date,
        action: "SHUFFLE",
        actor: "System",
        details: `Initialized ${assignments.length} desks for ${date}.`,
      });
    }

    assignments = hydrateAssignmentPhotos(assignments, employees);
    assignments.sort((a, b) => getDeskNumber(a.desk_id) - getDeskNumber(b.desk_id));

    return {
      date,
      timezone,
      mode: "supabase",
      adminProtected,
      desks,
      employees,
      assignments,
      activity: ((activityData || []) as ActivityLog[]).slice(0, 15),
    };
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    let assignments = db.daily_assignments.filter((a) => a.date === date);

    if (assignments.length === 0) {
      const generated = generateDailyAssignments({
        date,
        desks: db.desks,
        employees: db.employees,
      });
      db.daily_assignments.push(...generated);
      db.activity_logs.unshift(
        makeLocalActivity({
          date,
          action: "SHUFFLE",
          actor: "System",
          details: `Initialized ${generated.length} desks for ${date}.`,
        })
      );
      await writeLocalDb(db);
      assignments = generated;
    }

    assignments = hydrateAssignmentPhotos(assignments, db.employees);
    assignments.sort((a, b) => getDeskNumber(a.desk_id) - getDeskNumber(b.desk_id));

    const activity = db.activity_logs
      .filter((l) => l.date === date)
      .slice(0, 15);

    return {
      date,
      timezone,
      mode: "local",
      adminProtected,
      desks: db.desks,
      employees: db.employees,
      assignments,
      activity,
    };
  });
}

export async function shuffleDailyAssignments(params: {
  date?: string;
  force?: boolean;
  actor?: string;
}): Promise<{
  shuffled: boolean;
  date: string;
  mode: "supabase" | "local";
  assignments: DailyAssignment[];
  message: string;
}> {
  const timezone = getAppTimezone();
  const date = params.date || getTodayDateString(timezone);
  const force = Boolean(params.force);
  const actor = params.actor || "Cron 6AM";

  if (isSupabaseConfigured()) {
    const supabase = createServerSupabaseClient()!;
    const desks = await ensureSupabaseDesks();

    if (!force) {
      const { data: existing, error: existErr } = await supabase
        .from("daily_assignments")
        .select(
          "date, desk_id, assigned_to, assigned_emp_id, assigned_shift, assigned_photo_url, leave_note, status, updated_at"
        )
        .eq("date", date);

      if (existErr) throw new Error(existErr.message);
      if (existing && existing.length >= desks.length) {
        const sorted = (existing as DailyAssignment[]).sort(
          (a, b) => getDeskNumber(a.desk_id) - getDeskNumber(b.desk_id)
        );
        return {
          shuffled: false,
          date,
          mode: "supabase",
          assignments: sorted,
          message: `Assignments for ${date} already exist (skipped).`,
        };
      }
    }

    const { data: empData, error: empErr } = await supabase
      .from("employees")
      .select("emp_id, name, current_shift, photo_url")
      .order("emp_id");
    if (empErr) throw new Error(empErr.message);

    const employees = (empData || []) as Employee[];
    const generated = generateDailyAssignments({ date, desks, employees });

    const { data: upserted, error: upsertErr } = await supabase
      .from("daily_assignments")
      .upsert(generated, { onConflict: "date,desk_id" })
      .select(
        "date, desk_id, assigned_to, assigned_emp_id, assigned_shift, assigned_photo_url, leave_note, status, updated_at"
      );

    if (upsertErr) throw new Error(upsertErr.message);

    await appendSupabaseActivity({
      date,
      action: "SHUFFLE",
      actor,
      details: `${force ? "Re-shuffled" : "Shuffled"} ${generated.length} desks for ${date}.`,
    });

    const sorted = hydrateAssignmentPhotos(
      (upserted || generated) as DailyAssignment[],
      employees
    ).sort((a, b) => getDeskNumber(a.desk_id) - getDeskNumber(b.desk_id));

    return {
      shuffled: true,
      date,
      mode: "supabase",
      assignments: sorted,
      message: `Shuffled ${sorted.length} desks for ${date}.`,
    };
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const existing = db.daily_assignments.filter((a) => a.date === date);

    if (!force && existing.length >= db.desks.length) {
      existing.sort((a, b) => getDeskNumber(a.desk_id) - getDeskNumber(b.desk_id));
      return {
        shuffled: false,
        date,
        mode: "local",
        assignments: existing,
        message: `Assignments for ${date} already exist (skipped).`,
      };
    }

    const generated = generateDailyAssignments({
      date,
      desks: db.desks,
      employees: db.employees,
    });
    db.daily_assignments = [
      ...db.daily_assignments.filter((a) => a.date !== date),
      ...generated,
    ];
    db.activity_logs.unshift(
      makeLocalActivity({
        date,
        action: "SHUFFLE",
        actor,
        details: `${force ? "Re-shuffled" : "Shuffled"} ${generated.length} desks for ${date}.`,
      })
    );
    await writeLocalDb(db);

    return {
      shuffled: true,
      date,
      mode: "local",
      assignments: generated,
      message: `Shuffled ${generated.length} desks for ${date}.`,
    };
  });
}

export async function releaseDesk(params: {
  deskId: string;
  mode: "leave" | "wfh";
  date?: string;
  reason?: string;
}): Promise<DailyAssignment> {
  const timezone = getAppTimezone();
  const date = params.date || getTodayDateString(timezone);
  const nowIso = new Date().toISOString();
  const isWfh = params.mode === "wfh";
  const nextStatus = isWfh ? ("Free (WFH)" as const) : ("Free (Leave)" as const);
  const actionType = isWfh ? ("MARK_WFH" as const) : ("MARK_LEAVE" as const);

  if (isSupabaseConfigured()) {
    const supabase = createServerSupabaseClient()!;
    const { data: current, error: fetchErr } = await supabase
      .from("daily_assignments")
      .select(
        "date, desk_id, assigned_to, assigned_emp_id, assigned_shift, assigned_photo_url, leave_note, status, updated_at"
      )
      .eq("date", date)
      .eq("desk_id", params.deskId)
      .maybeSingle();

    if (fetchErr) throw new Error(fetchErr.message);

    const prevName = current?.assigned_to;
    const leaveNote =
      params.reason?.trim() ||
      (isWfh
        ? prevName
          ? `${prevName} is WFH today`
          : "Working from home today"
        : prevName
        ? `${prevName} marked leave`
        : "Marked leave");

    const updatedPayload = {
      date,
      desk_id: params.deskId,
      assigned_to: null,
      assigned_emp_id: null,
      assigned_shift: null,
      assigned_photo_url: null,
      leave_note: leaveNote,
      status: nextStatus,
      updated_at: nowIso,
    };

    const { data, error } = await supabase
      .from("daily_assignments")
      .upsert(updatedPayload, { onConflict: "date,desk_id" })
      .select(
        "date, desk_id, assigned_to, assigned_emp_id, assigned_shift, assigned_photo_url, leave_note, status, updated_at"
      )
      .single();

    if (error) throw new Error(error.message);

    await appendSupabaseActivity({
      date,
      action: actionType,
      deskId: params.deskId,
      actor: prevName || "Admin",
      details: isWfh
        ? `${params.deskId} freed (WFH)${prevName ? ` — ${prevName} working from home` : ""}.`
        : `${params.deskId} marked Free (Leave)${prevName ? ` — ${prevName} is away` : ""}.`,
    });

    return data as DailyAssignment;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const idx = db.daily_assignments.findIndex(
      (a) => a.date === date && a.desk_id === params.deskId
    );
    const prevName = idx >= 0 ? db.daily_assignments[idx].assigned_to : null;
    const updated: DailyAssignment = {
      date,
      desk_id: params.deskId,
      assigned_to: null,
      assigned_emp_id: null,
      assigned_shift: null,
      assigned_photo_url: null,
      leave_note:
        params.reason?.trim() ||
        (isWfh
          ? prevName
            ? `${prevName} is WFH today`
            : "Working from home today"
          : prevName
          ? `${prevName} marked leave`
          : "Marked leave"),
      status: nextStatus,
      updated_at: nowIso,
    };

    if (idx >= 0) {
      db.daily_assignments[idx] = updated;
    } else {
      db.daily_assignments.push(updated);
    }

    db.activity_logs.unshift(
      makeLocalActivity({
        date,
        action: actionType,
        deskId: params.deskId,
        actor: prevName || "Admin",
        details: isWfh
          ? `${params.deskId} freed (WFH)${prevName ? ` — ${prevName} working from home` : ""}.`
          : `${params.deskId} marked Free (Leave)${prevName ? ` — ${prevName} is away` : ""}.`,
      })
    );

    await writeLocalDb(db);
    return updated;
  });
}

export async function markDeskLeave(params: {
  deskId: string;
  date?: string;
  reason?: string;
}): Promise<DailyAssignment> {
  return releaseDesk({ ...params, mode: "leave" });
}

export async function markDeskWfh(params: {
  deskId: string;
  date?: string;
  reason?: string;
}): Promise<DailyAssignment> {
  return releaseDesk({ ...params, mode: "wfh" });
}

export async function claimFreeDesk(params: {
  deskId: string;
  date?: string;
  occupantName: string;
  empId?: string | null;
  shift?: ShiftType | null;
}): Promise<
  | { ok: true; assignment: DailyAssignment }
  | { ok: false; error: string; statusCode: number }
> {
  const timezone = getAppTimezone();
  const date = params.date || getTodayDateString(timezone);
  const nowIso = new Date().toISOString();
  const cleanName = params.occupantName.trim();

  if (!cleanName) {
    return {
      ok: false,
      error: "Employee name is required to claim a desk.",
      statusCode: 400,
    };
  }

  if (isSupabaseConfigured()) {
    const supabase = createServerSupabaseClient()!;
    const { data: todayRows, error: fetchErr } = await supabase
      .from("daily_assignments")
      .select("desk_id, status, assigned_to, assigned_emp_id")
      .eq("date", date);

    if (fetchErr) throw new Error(fetchErr.message);

    const current = todayRows?.find((r) => r.desk_id === params.deskId);
    if (current && current.status === "Occupied") {
      return {
        ok: false,
        error: `${params.deskId} is already occupied by ${current.assigned_to}.`,
        statusCode: 409,
      };
    }

    // Prevent double-occupancy if employee already holds another desk today
    const existingSeat = todayRows?.find(
      (r) =>
        r.desk_id !== params.deskId &&
        r.status === "Occupied" &&
        ((params.empId && r.assigned_emp_id === params.empId) ||
          (r.assigned_to &&
            r.assigned_to.toLowerCase() === cleanName.toLowerCase()))
    );
    if (existingSeat) {
      return {
        ok: false,
        error: `${cleanName} is already occupying ${existingSeat.desk_id} today. Mark leave there first.`,
        statusCode: 409,
      };
    }

    let resolvedEmpId = params.empId || null;
    let resolvedShift = params.shift || null;
    let resolvedPhotoUrl: string | null = null;
    let resolvedName = cleanName;

    const { data: empMatch } = await supabase
      .from("employees")
      .select("emp_id, name, current_shift, photo_url")
      .or(
        resolvedEmpId
          ? `emp_id.eq.${resolvedEmpId},name.ilike.${cleanName}`
          : `name.ilike.${cleanName}`
      )
      .limit(1)
      .maybeSingle();

    if (empMatch) {
      resolvedEmpId = empMatch.emp_id;
      resolvedName = empMatch.name;
      resolvedShift = (resolvedShift || empMatch.current_shift) as ShiftType;
      resolvedPhotoUrl = empMatch.photo_url ?? null;
    }

    const { data, error } = await supabase
      .from("daily_assignments")
      .upsert(
        {
          date,
          desk_id: params.deskId,
          assigned_to: resolvedName,
          assigned_emp_id: resolvedEmpId,
          assigned_shift: resolvedShift,
          assigned_photo_url: resolvedPhotoUrl,
          leave_note: null,
          status: "Occupied",
          updated_at: nowIso,
        },
        { onConflict: "date,desk_id" }
      )
      .select(
        "date, desk_id, assigned_to, assigned_emp_id, assigned_shift, assigned_photo_url, leave_note, status, updated_at"
      )
      .single();

    if (error) throw new Error(error.message);

    await appendSupabaseActivity({
      date,
      action: "CLAIM_DESK",
      deskId: params.deskId,
      actor: resolvedName,
      details: `${resolvedName} occupied free ${params.deskId}.`,
    });

    return { ok: true, assignment: data as DailyAssignment };
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const idx = db.daily_assignments.findIndex(
      (a) => a.date === date && a.desk_id === params.deskId
    );
    const current = idx >= 0 ? db.daily_assignments[idx] : null;
    if (current && current.status === "Occupied") {
      return {
        ok: false,
        error: `${params.deskId} is already occupied by ${current.assigned_to}.`,
        statusCode: 409,
      };
    }

    const existingSeat = db.daily_assignments.find(
      (r) =>
        r.date === date &&
        r.desk_id !== params.deskId &&
        r.status === "Occupied" &&
        ((params.empId && r.assigned_emp_id === params.empId) ||
          (r.assigned_to &&
            r.assigned_to.toLowerCase() === cleanName.toLowerCase()))
    );
    if (existingSeat) {
      return {
        ok: false,
        error: `${cleanName} is already occupying ${existingSeat.desk_id} today. Mark leave there first.`,
        statusCode: 409,
      };
    }

    const matchedEmp = db.employees.find(
      (e) =>
        (params.empId && e.emp_id === params.empId) ||
        e.name.toLowerCase() === cleanName.toLowerCase()
    );

    const updated: DailyAssignment = {
      date,
      desk_id: params.deskId,
      assigned_to: matchedEmp ? matchedEmp.name : cleanName,
      assigned_emp_id: params.empId || matchedEmp?.emp_id || null,
      assigned_shift: params.shift || matchedEmp?.current_shift || null,
      assigned_photo_url: matchedEmp?.photo_url ?? null,
      leave_note: null,
      status: "Occupied",
      updated_at: nowIso,
    };

    if (idx >= 0) {
      db.daily_assignments[idx] = updated;
    } else {
      db.daily_assignments.push(updated);
    }

    db.activity_logs.unshift(
      makeLocalActivity({
        date,
        action: "CLAIM_DESK",
        deskId: params.deskId,
        actor: updated.assigned_to || cleanName,
        details: `${updated.assigned_to || cleanName} occupied free ${params.deskId}.`,
      })
    );

    await writeLocalDb(db);
    return { ok: true, assignment: updated };
  });
}

export async function listEmployees(): Promise<Employee[]> {
  if (isSupabaseConfigured()) {
    const supabase = createServerSupabaseClient()!;
    const { data, error } = await supabase
      .from("employees")
      .select("emp_id, name, current_shift, photo_url")
      .order("emp_id");
    if (error) throw new Error(error.message);
    return (data || []) as Employee[];
  }

  const db = await readLocalDb();
  return [...db.employees].sort((a, b) => a.emp_id.localeCompare(b.emp_id));
}

export async function upsertEmployee(employee: Employee): Promise<Employee> {
  const clean: Employee = {
    emp_id: employee.emp_id.trim().toUpperCase(),
    name: employee.name.trim(),
    current_shift: employee.current_shift,
    photo_url: employee.photo_url?.trim() || null,
  };

  if (isSupabaseConfigured()) {
    const supabase = createServerSupabaseClient()!;
    const { data, error } = await supabase
      .from("employees")
      .upsert(clean, { onConflict: "emp_id" })
      .select("emp_id, name, current_shift, photo_url")
      .single();
    if (error) throw new Error(error.message);
    return data as Employee;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const idx = db.employees.findIndex((e) => e.emp_id === clean.emp_id);
    if (idx >= 0) {
      db.employees[idx] = clean;
    } else {
      db.employees.push(clean);
    }
    await writeLocalDb(db);
    return clean;
  });
}

export async function deleteEmployee(empId: string): Promise<void> {
  const cleanId = empId.trim().toUpperCase();
  if (isSupabaseConfigured()) {
    const supabase = createServerSupabaseClient()!;
    const { error } = await supabase
      .from("employees")
      .delete()
      .eq("emp_id", cleanId);
    if (error) throw new Error(error.message);
    return;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    db.employees = db.employees.filter((e) => e.emp_id !== cleanId);
    await writeLocalDb(db);
  });
}
