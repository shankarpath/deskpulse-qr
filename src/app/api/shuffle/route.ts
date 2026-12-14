import { NextRequest, NextResponse } from "next/server";
import { isAdminRequestAuthorized } from "@/lib/adminAuth";
import { shuffleDailyAssignments } from "@/lib/store";

export async function POST(request: NextRequest) {
  if (!isAdminRequestAuthorized(request)) {
    return NextResponse.json(
      { error: "Admin PIN required to shuffle desks.", code: "ADMIN_REQUIRED" },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      date?: string;
      force?: boolean;
    };

    const result = await shuffleDailyAssignments({
      date: body.date,
      force: body.force ?? true,
      actor: "Admin",
    });

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to shuffle desks";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
