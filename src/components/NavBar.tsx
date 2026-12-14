"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Command, Compass, QrCode, ShieldCheck, Users } from "lucide-react";

export function NavBar({
  mode,
  adminProtected,
}: {
  mode?: "supabase" | "local";
  adminProtected?: boolean;
}) {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Overview", icon: Compass },
    { href: "/qr", label: "QR Studio", icon: QrCode },
    { href: "/roster", label: "Team", icon: Users },
  ];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-white/[0.07] bg-[#07080b]/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-white text-zinc-950 shadow-[0_0_20px_rgba(255,255,255,0.2)] transition group-hover:scale-105">
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <circle cx="17.5" cy="17.5" r="3" />
            </svg>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold tracking-tight text-white sm:text-[15px]">
              DeskPulse
            </span>
            <span className="hidden font-mono-tech text-[10px] font-medium uppercase tracking-widest text-zinc-500 sm:inline">
              / 5-SEAT
            </span>
          </div>
        </Link>

        <nav className="flex items-center rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/desk/")
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:text-[13px] ${
                  active
                    ? "bg-white text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("deskpulse:open-cmd"))
            }
            title="Quick Command Palette (Ctrl+K)"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-zinc-400 transition hover:border-white/20 hover:text-white"
          >
            <Command className="h-3 w-3" />
            <span className="font-mono-tech">K</span>
          </button>

          {adminProtected && (
            <span
              title="Admin PIN protection active"
              className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-zinc-300"
            >
              <ShieldCheck className="h-3 w-3 text-indigo-400" />
              <span>PIN</span>
            </span>
          )}

          {mode && (
            <span
              title={
                mode === "supabase"
                  ? "Connected to Supabase Realtime"
                  : "Local JSON & Upload Storage"
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-zinc-300"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mode === "supabase"
                    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                    : "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]"
                }`}
              />
              <span>{mode === "supabase" ? "Realtime" : "Local"}</span>
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
