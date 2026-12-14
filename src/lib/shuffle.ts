import {
  DESK_IDS,
  type DailyAssignment,
  type Desk,
  type Employee,
  type ShiftType,
  SHIFT_META,
} from "./types";

export function getAppTimezone(): string {
  return process.env.APP_TIMEZONE || "Asia/Kolkata";
}

/**
 * Returns YYYY-MM-DD in the configured office timezone (defaults to Asia/Kolkata for 6:00 AM IST).
 */
export function getTodayDateString(
  timezone: string = getAppTimezone(),
  now: Date = new Date()
): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

/**
 * Normalizes "1", "desk-1", "Desk-1" -> "Desk-1". Returns null if not Desk-1..Desk-5.
 */
export function normalizeDeskId(input: string): string | null {
  const trimmed = decodeURIComponent(input).trim();
  const match = /^(?:desk[-_\s]?)?([1-5])$/i.exec(trimmed);
  if (!match) return null;
  const normalized = `Desk-${match[1]}`;
  return (DESK_IDS as readonly string[]).includes(normalized) ? normalized : null;
}

export function getDeskNumber(deskId: string): number {
  const match = /(\d+)/.exec(deskId);
  return match ? Number(match[1]) : 0;
}

export function fisherYatesShuffle<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Selects up to `deskCount` office employees, excluding Night_WFH.
 * Respects daily shift quotas (2 Morning, 1 General, 2 Afternoon) first,
 * then fills any remaining desk capacity from other eligible office shifts.
 */
export function selectOfficeEmployees(
  employees: readonly Employee[],
  deskCount: number = DESK_IDS.length,
  rng: () => number = Math.random
): Employee[] {
  const eligible = employees.filter(
    (emp) => !SHIFT_META[emp.current_shift].excludedFromDeskPool
  );

  const shifts: ShiftType[] = ["Morning", "General", "Afternoon"];
  const selected: Employee[] = [];
  const selectedIds = new Set<string>();

  for (const shift of shifts) {
    const pool = fisherYatesShuffle(
      eligible.filter((e) => e.current_shift === shift),
      rng
    );
    const take = Math.min(SHIFT_META[shift].targetOfficeCount, pool.length);
    for (let i = 0; i < take; i++) {
      selected.push(pool[i]);
      selectedIds.add(pool[i].emp_id);
    }
  }

  if (selected.length < deskCount) {
    const leftovers = fisherYatesShuffle(
      eligible.filter((e) => !selectedIds.has(e.emp_id)),
      rng
    );
    for (const emp of leftovers) {
      if (selected.length >= deskCount) break;
      selected.push(emp);
      selectedIds.add(emp.emp_id);
    }
  }

  return selected.slice(0, deskCount);
}

export function generateDailyAssignments(params: {
  date: string;
  desks: readonly Desk[];
  employees: readonly Employee[];
  rng?: () => number;
}): DailyAssignment[] {
  const { date, desks, employees, rng = Math.random } = params;
  const sortedDesks = [...desks].sort(
    (a, b) => getDeskNumber(a.desk_id) - getDeskNumber(b.desk_id)
  );
  const chosen = selectOfficeEmployees(employees, sortedDesks.length, rng);

  // Pad with null if fewer than 5 office employees exist so all desks get a status
  const slots: Array<Employee | null> = [...chosen];
  while (slots.length < sortedDesks.length) {
    slots.push(null);
  }

  const shuffledSlots = fisherYatesShuffle(slots, rng);
  const nowIso = new Date().toISOString();

  return sortedDesks.map((desk, idx) => {
    const emp = shuffledSlots[idx] ?? null;
    return {
      date,
      desk_id: desk.desk_id,
      assigned_to: emp ? emp.name : null,
      assigned_emp_id: emp ? emp.emp_id : null,
      assigned_shift: emp ? emp.current_shift : null,
      assigned_photo_url: emp ? emp.photo_url ?? null : null,
      leave_note: emp ? null : "Unassigned",
      status: emp ? "Occupied" : "Free (Leave)",
      updated_at: nowIso,
    };
  });
}
