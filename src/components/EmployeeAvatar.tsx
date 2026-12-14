"use client";

import { useEffect, useState } from "react";

const AVATAR_PALETTES = [
  "bg-gradient-to-br from-indigo-500/25 to-violet-500/25 text-indigo-100 ring-indigo-400/30",
  "bg-gradient-to-br from-emerald-500/25 to-teal-500/25 text-emerald-100 ring-emerald-400/30",
  "bg-gradient-to-br from-amber-500/25 to-orange-500/25 text-amber-100 ring-amber-400/30",
  "bg-gradient-to-br from-sky-500/25 to-cyan-500/25 text-sky-100 ring-sky-400/30",
  "bg-gradient-to-br from-rose-500/25 to-pink-500/25 text-rose-100 ring-rose-400/30",
  "bg-gradient-to-br from-zinc-600/40 to-zinc-700/40 text-zinc-100 ring-white/15",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getPalette(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

const SIZE_CLASSES = {
  xs: "h-6 w-6 text-[10px] rounded-lg",
  sm: "h-9 w-9 text-xs rounded-xl",
  md: "h-11 w-11 text-sm rounded-2xl",
  lg: "h-16 w-16 text-lg rounded-2xl",
  xl: "h-24 w-24 text-2xl rounded-3xl",
} as const;

export function EmployeeAvatar({
  name,
  photoUrl,
  size = "md",
  className = "",
}: {
  name: string;
  photoUrl?: string | null;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const sizeClass = SIZE_CLASSES[size];

  if (photoUrl && !imgFailed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 object-cover ring-1 ring-white/15 shadow-[0_8px_20px_rgba(0,0,0,0.45)] ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClass} ${getPalette(name)} inline-flex shrink-0 items-center justify-center font-semibold tracking-tight ring-1 ring-inset shadow-[0_6px_16px_rgba(0,0,0,0.3)] ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
