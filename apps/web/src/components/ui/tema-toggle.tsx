"use client";

import { Moon, Sun } from "lucide-react";
import { setTema, useTema } from "@/lib/tema";

/** Tombol ganti mode terang/gelap yang selalu terlihat di bilah atas. */
export function TemaToggle({ className = "", onDark = false }: { className?: string; onDark?: boolean }) {
  const { gelap } = useTema();
  const label = gelap ? "Ganti ke mode terang" : "Ganti ke mode gelap";
  return (
    <button
      type="button"
      onClick={() => setTema(gelap ? "terang" : "gelap")}
      aria-label={label}
      title={label}
      className={
        onDark
          ? `rounded-xl border border-white/20 bg-white/10 p-2 text-white transition-colors hover:bg-white/20 ${className}`
          : `rounded-xl border border-garis/70 bg-permukaan p-2 text-teks-2 shadow-sm transition-colors hover:border-arus/40 hover:text-laut ${className}`
      }
    >
      {gelap ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}
    </button>
  );
}
