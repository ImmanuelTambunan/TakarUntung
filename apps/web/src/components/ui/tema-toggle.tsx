"use client";

import { Moon, Sun } from "lucide-react";
import { setTema, titikDari, useTema } from "@/lib/tema";

/** Tombol ganti mode terang/gelap yang selalu terlihat di bilah atas. Ikon berputar saat berganti. */
export function TemaToggle({ className = "", onDark = false }: { className?: string; onDark?: boolean }) {
  const { gelap } = useTema();
  const label = gelap ? "Ganti ke mode terang" : "Ganti ke mode gelap";
  const ikon = "absolute inset-0 h-5 w-5 transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]";
  return (
    <button
      type="button"
      onClick={(e) => setTema(gelap ? "terang" : "gelap", titikDari(e.currentTarget))}
      aria-label={label}
      title={label}
      className={
        onDark
          ? `rounded-xl border border-white/20 bg-white/10 p-2 text-white transition-colors hover:bg-white/20 ${className}`
          : `rounded-xl border border-garis/70 bg-permukaan p-2 text-teks-2 shadow-sm transition-colors hover:border-arus/40 hover:text-laut ${className}`
      }
    >
      <span className="relative block h-5 w-5" aria-hidden>
        <Sun className={`${ikon} ${gelap ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"} text-emas`} />
        <Moon className={`${ikon} ${gelap ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"}`} />
      </span>
    </button>
  );
}
