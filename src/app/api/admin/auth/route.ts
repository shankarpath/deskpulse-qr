import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  isAdminPinConfigured,
  isAdminRequestAuthorized,
  verifyAdminPin,
} from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return NextResponse.json({
    protected: isAdminPinConfigured(),
    authenticated: isAdminRequestAuthorized(request),
  });
}

export async function POST(request: NextRequest) {
  if (!isAdminPinConfigured()) {
    return NextResponse.json({ protected: false, authenticated: true });
  }

  const body = (await request.json().catch(() => ({}))) as { pin?: string };
  if (!body.pin || !verifyAdminPin(body.pin)) {
    return NextResponse.json(
      { error: "Invalid Admin PIN." },
      { status: 401 }
    );
  }

  const token = createAdminSessionToken();
  const response = NextResponse.json({ protected: true, authenticated: true });
  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 12 * 60 * 60,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({
    protected: isAdminPinConfigured(),
    authenticated: !isAdminPinConfigured(),
  });
  response.cookies.delete(ADMIN_COOKIE_NAME);
  return response;
}
