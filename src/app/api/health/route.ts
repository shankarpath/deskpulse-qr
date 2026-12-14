import { NextResponse } from "next/server";
import { getAppTimezone, getTodayDateString } from "@/lib/shuffle";
import {
  createServerSupabaseClient,
  isSupabaseConfigured,
} from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const timezone = getAppTimezone();
  const date = getTodayDateString(timezone);

  if (isSupabaseConfigured()) {
    try {
      const supabase = createServerSupabaseClient()!;
      const { error } = await supabase
        .from("desks")
        .select("desk_id")
        .limit(1);
      if (error) {
        return NextResponse.json(
          { ok: false, mode: "supabase", date, timezone, error: error.message },
          { status: 503 }
        );
      }
      return NextResponse.json({ ok: true, mode: "supabase", date, timezone });
    } catch (error) {
      return NextResponse.json(
        {
          ok: false,
          mode: "supabase",
          date,
          timezone,
          error: error instanceof Error ? error.message : "Health check failed",
        },
        { status: 503 }
      );
    }
  }

  return NextResponse.json({ ok: true, mode: "local", date, timezone });
}
