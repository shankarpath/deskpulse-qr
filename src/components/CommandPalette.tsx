"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Compass,
  QrCode,
  Search,
  Shuffle,
  Users,
  X,
} from "lucide-react";
import { DESK_IDS } from "@/lib/types";
import { getDeskNumber } from "@/lib/shuffle";

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  icon: "nav" | "desk" | "shuffle";
  run: () => void;
}

export function CommandPalette({
  onTriggerShuffle,
}: {
  onTriggerShuffle?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    function onOpenEvent() {
      setOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("deskpulse:open-cmd", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("deskpulse:open-cmd", onOpenEvent);
    };
  }, []);

  if (!open) return null;

  const commands: CommandItem[] = [
    {
      id: "overview",
      label: "Go to Today's Seat Map",
      hint: "Overview",
      icon: "nav",
      run: () => {
        router.push("/");
        setOpen(false);
      },
    },
    {
      id: "qr",
      label: "Open QR Sticker Studio",
      hint: "Print / PNG",
      icon: "nav",
      run: () => {
        router.push("/qr");
        setOpen(false);
      },
    },
    {
      id: "roster",
      label: "Open Team Roster & Photos",
      hint: "Shifts",
      icon: "nav",
      run: () => {
        router.push("/roster");
        setOpen(false);
      },
    },
    ...(onTriggerShuffle
      ? [
          {
            id: "shuffle",
            label: "Shuffle 5 Office Desks Now",
            hint: "Action",
            icon: "shuffle" as const,
            run: () => {
              setOpen(false);
              onTriggerShuffle();
            },
          },
        ]
      : []),
    ...DESK_IDS.map((deskId) => {
      const num = getDeskNumber(deskId);
      return {
        id: deskId,
        label: `Open ${deskId} QR Pass`,
        hint: `/desk/${num}`,
        icon: "desk" as const,
        run: () => {
          router.push(`/desk/${num}`);
          setOpen(false);
        },
      };
    }),
  ];

  const q = query.trim().toLowerCase();
  const filtered = q
    ? commands.filter(
        (c) =>
          c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q)
      )
    : commands;

  return (
    <div
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-24 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-lg overflow-hidden rounded-3xl border border-white/15 bg-[#101116] shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to Desk 1–5, QR Studio, Roster, or Shuffle..."
            autoFocus
            className="flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="max-h-72 space-y-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <li className="px-4 py-6 text-center text-xs text-zinc-500">
              No matching commands.
            </li>
          ) : (
            filtered.map((cmd) => (
              <li key={cmd.id}>
                <button
                  type="button"
                  onClick={cmd.run}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-zinc-200 transition hover:bg-white/[0.07] hover:text-white"
                >
                  <span className="flex items-center gap-3">
                    {cmd.id === "qr" ? (
                      <QrCode className="h-4 w-4 text-zinc-400" />
                    ) : cmd.id === "roster" ? (
                      <Users className="h-4 w-4 text-zinc-400" />
                    ) : cmd.icon === "shuffle" ? (
                      <Shuffle className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Compass className="h-4 w-4 text-zinc-400" />
                    )}
                    <span className="font-medium">{cmd.label}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] text-zinc-500">
                    <span>{cmd.hint}</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
