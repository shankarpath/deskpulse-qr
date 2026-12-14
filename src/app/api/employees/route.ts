import { NextRequest, NextResponse } from "next/server";
import { isAdminRequestAuthorized } from "@/lib/adminAuth";
import { deleteEmployee, listEmployees, upsertEmployee } from "@/lib/store";
import type { ShiftType } from "@/lib/types";

const VALID_SHIFTS: readonly ShiftType[] = [
  "Morning",
  "General",
  "Afternoon",
  "Night_WFH",
];

export const dynamic = "force-dynamic";

function isValidPhotoUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith("/api/photos/") || url.startsWith("/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const employees = await listEmployees();
    return NextResponse.json({ employees });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load employees";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminRequestAuthorized(request)) {
    return NextResponse.json(
      { error: "Admin PIN required to modify roster.", code: "ADMIN_REQUIRED" },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      emp_id?: string;
      name?: string;
      current_shift?: ShiftType;
      photo_url?: string | null;
    };

    const emp_id = body.emp_id?.trim();
    const name = body.name?.trim();
    const current_shift = body.current_shift;
    const photo_url = body.photo_url?.trim() || null;

    if (
      !emp_id ||
      !name ||
      !current_shift ||
      !VALID_SHIFTS.includes(current_shift)
    ) {
      return NextResponse.json(
        {
          error:
            "Provide emp_id, name, and current_shift (Morning, General, Afternoon, or Night_WFH).",
        },
        { status: 400 }
      );
    }

    if (photo_url && !isValidPhotoUrl(photo_url)) {
      return NextResponse.json(
        { error: "Photo URL must be a valid http(s) URL or uploaded photo path." },
        { status: 400 }
      );
    }

    const employee = await upsertEmployee({
      emp_id,
      name,
      current_shift,
      photo_url,
    });
    return NextResponse.json({ employee });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save employee";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isAdminRequestAuthorized(request)) {
    return NextResponse.json(
      { error: "Admin PIN required to remove employees.", code: "ADMIN_REQUIRED" },
      { status: 401 }
    );
  }

  try {
    const empId = request.nextUrl.searchParams.get("emp_id")?.trim();
    if (!empId) {
      return NextResponse.json(
        { error: "Missing emp_id query parameter." },
        { status: 400 }
      );
    }
    await deleteEmployee(empId);
    return NextResponse.json({ deleted: empId.toUpperCase() });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete employee";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
