import { NextRequest, NextResponse } from "next/server";
import { shuffleDailyAssignments } from "@/lib/store";

export const dynamic = "force-dynamic";

function isAuthorizedCronRequest(request: NextRequest): boolean {
  const configuredSecret = process.env.CRON_SECRET;
  if (!configuredSecret) return true;

  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;
  const headerSecret = request.headers.get("x-cron-secret")?.trim();

  return bearerToken === configuredSecret || headerSecret === configuredSecret;
}

async function handleCronShuffle(request: NextRequest) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body =
      request.method === "POST"
        ? ((await request.json().catch(() => ({}))) as {
            date?: string;
            force?: boolean;
          })
        : {};

    const forceParam = request.nextUrl.searchParams.get("force");
    const dateParam = request.nextUrl.searchParams.get("date");

    const result = await shuffleDailyAssignments({
      date: body.date || dateParam || undefined,
      force:
        typeof body.force === "boolean" ? body.force : forceParam === "true",
    });

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Cron shuffle failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return handleCronShuffle(request);
}

export async function GET(request: NextRequest) {
  return handleCronShuffle(request);
}
