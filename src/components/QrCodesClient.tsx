"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Check, Copy, Download, ExternalLink, Printer } from "lucide-react";
import { DESK_IDS } from "@/lib/types";
import { getDeskNumber } from "@/lib/shuffle";
import { CommandPalette } from "./CommandPalette";
import { NavBar } from "./NavBar";

interface QrItem {
  key: string;
  code: string;
  title: string;
  subtitle: string;
  path: string;
  badge: string;
}

const QR_ITEMS: QrItem[] = [
  {
    key: "common",
    code: "ALL",
    title: "Entrance Master Board",
    subtitle: "Scan for all 5 desks & live leave availability",
    path: "/",
    badge: "Option B · Entrance",
  },
  ...DESK_IDS.map((deskId) => {
    const num = getDeskNumber(deskId);
    return {
      key: deskId,
      code: `0${num}`,
      title: deskId,
      subtitle: "Scan to view occupant or mark leave",
      path: `/desk/${num}`,
      badge: `Option A · Table ${num}`,
    };
  }),
];

export function QrCodesClient({
  defaultBaseUrl,
  mode,
  adminProtected,
}: {
  defaultBaseUrl: string;
  mode: "supabase" | "local";
  adminProtected?: boolean;
}) {
  const [baseUrl, setBaseUrl] = useState(defaultBaseUrl);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [qrDataUrls, setQrDataUrls] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function copyUrl(key: string, fullUrl: string) {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
    } catch {}
  }

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      (baseUrl === "http://localhost:3000" || !baseUrl)
    ) {
      setBaseUrl(window.location.origin);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const cleanBase = baseUrl.replace(/\/+$/, "") || "http://localhost:3000";

    async function generateAll() {
      const entries = await Promise.all(
        QR_ITEMS.map(async (item) => {
          const fullUrl = `${cleanBase}${item.path}`;
          const dataUrl = await QRCode.toDataURL(fullUrl, {
            width: 360,
            margin: 1,
            color: { dark: "#09090b", light: "#ffffff" },
          });
          return [item.key, dataUrl] as const;
        })
      );
      if (!cancelled) {
        setQrDataUrls(Object.fromEntries(entries));
      }
    }

    void generateAll();
    return () => {
      cancelled = true;
    };
  }, [baseUrl]);

  const cleanBase = baseUrl.replace(/\/+$/, "") || "http://localhost:3000";
  const isDark = theme === "dark";

  return (
    <div className="min-h-screen">
      <NavBar mode={mode} adminProtected={adminProtected} />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-9">
        <div className="no-print flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="font-mono-tech text-[11px] font-medium uppercase tracking-widest text-zinc-500">
              Print-Ready Desk Assets
            </div>
            <h1 className="mt-2 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-tight text-transparent sm:text-4xl">
              QR Sticker Studio
            </h1>
            <p className="mt-1.5 text-sm text-zinc-400">
              Static URLs never change even as desks auto-shuffle every morning.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex rounded-full border border-white/10 bg-white/[0.03] p-1">
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  isDark
                    ? "bg-white text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Obsidian
              </button>
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  !isDark
                    ? "bg-white text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Paper White
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 shadow-[0_0_24px_rgba(255,255,255,0.16)] transition hover:bg-zinc-200 sm:text-sm"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Sheet</span>
            </button>
          </div>
        </div>

        <div className="no-print glass-panel rounded-2xl p-4">
          <label className="block font-mono-tech text-[11px] uppercase tracking-wider text-zinc-400">
            Target Base URL (encoded inside QR codes)
          </label>
          <input
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://your-desk-app.vercel.app"
            className="mt-2 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 font-mono-tech text-sm text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
          />
        </div>

        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {QR_ITEMS.map((item) => {
            const fullUrl = `${cleanBase}${item.path}`;
            const dataUrl = qrDataUrls[item.key];
            return (
              <div
                key={item.key}
                className={`print-card relative flex flex-col items-center rounded-3xl p-6 text-center transition ${
                  isDark
                    ? "glass-panel text-white"
                    : "border border-zinc-200 bg-white text-zinc-950 shadow-xl"
                }`}
              >
                <span
                  className={`absolute left-3.5 top-3.5 font-mono-tech text-[10px] ${
                    isDark ? "text-zinc-700" : "text-zinc-300"
                  }`}
                >
                  +
                </span>
                <span
                  className={`absolute right-3.5 top-3.5 font-mono-tech text-[10px] ${
                    isDark ? "text-zinc-700" : "text-zinc-300"
                  }`}
                >
                  +
                </span>
                <span
                  className={`absolute bottom-3.5 left-3.5 font-mono-tech text-[10px] ${
                    isDark ? "text-zinc-700" : "text-zinc-300"
                  }`}
                >
                  +
                </span>
                <span
                  className={`absolute bottom-3.5 right-3.5 font-mono-tech text-[10px] ${
                    isDark ? "text-zinc-700" : "text-zinc-300"
                  }`}
                >
                  +
                </span>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-lg px-2 py-0.5 font-mono-tech text-[11px] font-bold ${
                      isDark
                        ? "bg-white/10 text-white"
                        : "bg-zinc-950 text-white"
                    }`}
                  >
                    {item.code}
                  </span>
                  <span
                    className={`font-mono-tech text-[10px] font-medium uppercase tracking-wider ${
                      isDark ? "text-zinc-400" : "text-zinc-500"
                    }`}
                  >
                    {item.badge}
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-semibold tracking-tight">
                  {item.title}
                </h2>
                <p
                  className={`mt-1 text-xs ${
                    isDark ? "text-zinc-400" : "text-zinc-500"
                  }`}
                >
                  {item.subtitle}
                </p>

                <div className="mt-4 rounded-2xl bg-white p-3 shadow-md ring-1 ring-black/5">
                  {dataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={dataUrl}
                      alt={`QR code for ${item.title}`}
                      className="h-44 w-44"
                    />
                  ) : (
                    <div className="flex h-44 w-44 items-center justify-center text-xs text-zinc-400">
                      Generating...
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void copyUrl(item.key, fullUrl)}
                  title="Copy URL"
                  className={`mt-3.5 inline-flex max-w-full items-center gap-1.5 truncate rounded-lg px-2.5 py-1 font-mono-tech text-[10px] transition ${
                    isDark
                      ? "bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                  }`}
                >
                  <span className="truncate">{fullUrl}</span>
                  {copiedKey === item.key ? (
                    <Check className="h-3 w-3 shrink-0 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3 shrink-0 opacity-60" />
                  )}
                </button>

                <div className="no-print mt-4 flex w-full items-center gap-2">
                  {dataUrl && (
                    <a
                      href={dataUrl}
                      download={`${item.key.toLowerCase()}-qr.png`}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        isDark
                          ? "border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]"
                          : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                      }`}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PNG</span>
                    </a>
                  )}
                  <Link
                    href={item.path}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      isDark
                        ? "bg-white text-zinc-950 hover:bg-zinc-200"
                        : "bg-zinc-950 text-white hover:bg-zinc-800"
                    }`}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </section>
      </main>
      <CommandPalette />
    </div>
  );
}
