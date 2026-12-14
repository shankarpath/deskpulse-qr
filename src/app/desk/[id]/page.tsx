import Link from "next/link";
import { DeskDetailClient } from "@/components/DeskDetailClient";
import { NavBar } from "@/components/NavBar";
import { normalizeDeskId } from "@/lib/shuffle";
import { getDashboardSnapshot } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function DeskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const deskId = normalizeDeskId(id);

  if (!deskId) {
    return (
      <div className="min-h-screen">
        <NavBar />
        <main className="mx-auto max-w-md px-4 py-16 text-center">
          <div className="glass-panel rounded-3xl p-8">
            <div className="font-mono-tech text-xs uppercase tracking-widest text-zinc-500">
              404 / Desk Not Found
            </div>
            <h1 className="mt-2 text-xl font-semibold text-white">
              Invalid Desk QR
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Only Desk 1 through Desk 5 exist in this studio setup.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
            >
              Back to Overview
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const snapshot = await getDashboardSnapshot();
  return <DeskDetailClient deskId={deskId} initialSnapshot={snapshot} />;
}
