export type ShiftType = "Morning" | "General" | "Afternoon" | "Night_WFH";

export type AssignmentStatus = "Occupied" | "Free (Leave)" | "Free (WFH)";

export type ActivityAction =
  | "SHUFFLE"
  | "MARK_LEAVE"
  | "MARK_WFH"
  | "CLAIM_DESK"
  | "ROSTER_UPDATE";

export interface Employee {
  emp_id: string;
  name: string;
  current_shift: ShiftType;
  photo_url?: string | null;
}

export interface Desk {
  desk_id: string; // "Desk-1" .. "Desk-5"
  qr_url: string;
}

export interface DailyAssignment {
  date: string; // YYYY-MM-DD in APP_TIMEZONE (default Asia/Kolkata)
  desk_id: string; // "Desk-1" .. "Desk-5"
  assigned_to: string | null;
  assigned_emp_id: string | null;
  assigned_shift: ShiftType | null;
  assigned_photo_url?: string | null;
  leave_note?: string | null;
  status: AssignmentStatus;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  date: string;
  action: ActivityAction;
  desk_id: string | null;
  actor: string;
  details: string;
  created_at: string;
}

export interface DashboardSnapshot {
  date: string;
  timezone: string;
  mode: "supabase" | "local";
  adminProtected: boolean;
  desks: Desk[];
  employees: Employee[];
  assignments: DailyAssignment[];
  activity: ActivityLog[];
}

export const SHIFT_META: Record<
  ShiftType,
  {
    label: string;
    hours: string;
    startMinute: number; // minutes from 00:00
    endMinute: number; // minutes from 00:00 (may exceed 1440 for overnight)
    targetOfficeCount: number;
    excludedFromDeskPool: boolean;
  }
> = {
  Morning: {
    label: "Morning",
    hours: "6:30 AM – 3:30 PM",
    startMinute: 6 * 60 + 30,
    endMinute: 15 * 60 + 30,
    targetOfficeCount: 2,
    excludedFromDeskPool: false,
  },
  General: {
    label: "General",
    hours: "9:30 AM – 6:30 PM",
    startMinute: 9 * 60 + 30,
    endMinute: 18 * 60 + 30,
    targetOfficeCount: 1,
    excludedFromDeskPool: false,
  },
  Afternoon: {
    label: "Afternoon",
    hours: "12:30 PM – 9:30 PM",
    startMinute: 12 * 60 + 30,
    endMinute: 21 * 60 + 30,
    targetOfficeCount: 2,
    excludedFromDeskPool: false,
  },
  Night_WFH: {
    label: "Night (WFH)",
    hours: "9:30 PM – 6:30 AM",
    startMinute: 21 * 60 + 30,
    endMinute: 30 * 60 + 30,
    targetOfficeCount: 0,
    excludedFromDeskPool: true,
  },
};

export const DESK_IDS = ["Desk-1", "Desk-2", "Desk-3", "Desk-4", "Desk-5"] as const;

export function isDeskFree(status?: AssignmentStatus | null): boolean {
  return status !== "Occupied";
}
