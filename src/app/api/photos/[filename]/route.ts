import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";

const SAFE_FILENAME_RE = /^[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/;
const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!SAFE_FILENAME_RE.test(filename)) {
    return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
  }

  const filePath = path.join(process.cwd(), "data", "uploads", filename);
  try {
    const buffer = await fs.readFile(filePath);
    const ext = filename.split(".").pop()?.toLowerCase() || "jpg";
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": EXT_TO_MIME[ext] || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }
}
