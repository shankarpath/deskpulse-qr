import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequestAuthorized } from "@/lib/adminAuth";
import {
  createServerSupabaseClient,
  isSupabaseConfigured,
} from "@/lib/supabase";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: NextRequest) {
  if (!isAdminRequestAuthorized(request)) {
    return NextResponse.json(
      { error: "Admin PIN required to upload photos.", code: "ADMIN_REQUIRED" },
      { status: 401 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawEmpId = String(formData.get("emp_id") || "EMP");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Missing image file." },
        { status: 400 }
      );
    }

    const ext = MIME_TO_EXT[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only JPG, PNG, or WebP images are allowed." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be 2 MB or smaller." },
        { status: 400 }
      );
    }

    const safePrefix =
      rawEmpId
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, "") || "EMP";
    const filename = `${safePrefix}-${Date.now()}.${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    if (isSupabaseConfigured()) {
      const supabase = createServerSupabaseClient()!;
      const { error: uploadErr } = await supabase.storage
        .from("employee-photos")
        .upload(filename, bytes, {
          contentType: file.type,
          upsert: true,
        });

      if (uploadErr) {
        return NextResponse.json(
          {
            error: `Supabase Storage upload failed: ${uploadErr.message}. Run supabase/schema.sql to create the 'employee-photos' bucket.`,
          },
          { status: 500 }
        );
      }

      const { data: pubData } = supabase.storage
        .from("employee-photos")
        .getPublicUrl(filename);

      return NextResponse.json({ photo_url: pubData.publicUrl });
    }

    const uploadsDir = path.join(process.cwd(), "data", "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.writeFile(path.join(uploadsDir, filename), bytes);

    return NextResponse.json({
      photo_url: `/api/photos/${encodeURIComponent(filename)}`,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to upload photo";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
