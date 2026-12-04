"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Wordmark } from "@/components/takar/logo";

/** Ditampilkan service worker saat halaman yang diminta belum pernah dibuka dan perangkat offline. */
export default function OfflinePage() {
  return (
    <main id="konten" className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-buih-soft px-6 text-center">
      <Wordmark />
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-dasar text-emas shadow-lift">
        <WifiOff className="h-8 w-8" aria-hidden />
      </span>
      <div>
        <h1 className="text-2xl font-bold">Sedang offline</h1>
        <p className="mx-auto mt-2 max-w-sm text-teks-2">
          Halaman ini belum tersimpan di perangkat. Halaman yang pernah dibuka tetap bisa dilihat; sambungkan internet untuk membuka
          halaman lain dan menyimpan perubahan.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => window.location.reload()}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Coba lagi
        </Button>
        {/* Tautan biasa (bukan navigasi klien) agar service worker menyajikan halaman tersimpan. */}
        <a href="/dashboard" className={buttonClass("secondary")}>
          Buka dashboard
        </a>
      </div>
    </main>
  );
}
