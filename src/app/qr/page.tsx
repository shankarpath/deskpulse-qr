import { QrCodesClient } from "@/components/QrCodesClient";
import { isAdminPinConfigured } from "@/lib/adminAuth";
import { isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default function QrPage() {
  const defaultBaseUrl =
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const mode = isSupabaseConfigured() ? "supabase" : "local";
  const adminProtected = isAdminPinConfigured();

  return (
    <QrCodesClient
      defaultBaseUrl={defaultBaseUrl}
      mode={mode}
      adminProtected={adminProtected}
    />
  );
}
