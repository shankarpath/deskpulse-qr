import { RosterClient } from "@/components/RosterClient";
import { isAdminPinConfigured } from "@/lib/adminAuth";
import { listEmployees } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function RosterPage() {
  const employees = await listEmployees();
  const mode = isSupabaseConfigured() ? "supabase" : "local";
  const adminProtected = isAdminPinConfigured();
  return (
    <RosterClient
      initialEmployees={employees}
      mode={mode}
      adminProtected={adminProtected}
    />
  );
}
