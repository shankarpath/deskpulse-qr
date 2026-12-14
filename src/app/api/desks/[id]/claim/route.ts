import { NextRequest, NextResponse } from "next/server";
import { normalizeDeskId } from "@/lib/shuffle";
import { claimFreeDesk } from "@/lib/store";
import type { ShiftType } from "@/lib/types";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const deskId = normalizeDeskId(id);
    if (!deskId) {
      return NextResponse.json(
        { error: "Invalid desk ID. Use Desk-1 through Desk-5." },
        { status: 400 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      occupantName?: string;
      empId?: string | null;
      shift?: ShiftType | null;
      date?: string;
    };

    const result = await claimFreeDesk({
      deskId,
      date: body.date,
      occupantName: body.occupantName || "",
      empId: body.empId,
      shift: body.shift,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.statusCode }
      );
    }

    return NextResponse.json({ assignment: result.assignment });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to claim desk";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
