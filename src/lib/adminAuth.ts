import crypto from "node:crypto";
import type { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "deskpulse_admin";
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

export function isAdminPinConfigured(): boolean {
  return Boolean(process.env.ADMIN_PIN && process.env.ADMIN_PIN.trim().length > 0);
}

function getSigningSecret(): string {
  return (
    process.env.CRON_SECRET ||
    process.env.ADMIN_PIN ||
    "deskpulse-dev-signing-secret"
  );
}

export function verifyAdminPin(candidate: string): boolean {
  const expected = process.env.ADMIN_PIN?.trim();
  if (!expected) return true;
  const a = Buffer.from(candidate.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createAdminSessionToken(): string {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = String(expiresAt);
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expiresAt = Number(payload);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");

  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isAdminRequestAuthorized(request: NextRequest): boolean {
  if (!isAdminPinConfigured()) return true;
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}
