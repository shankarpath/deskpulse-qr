import { NextRequest, NextResponse } from "next/server";
import { normalizeDeskId } from "@/lib/shuffle";
import { markDeskLeave } from "@/lib/store";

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
      date?: string;
      reason?: string;
    };

    const updated = await markDeskLeave({
      deskId,
      date: body.date,
      reason: body.reason,
    });

    return NextResponse.json({ assignment: updated });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to mark desk leave";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
