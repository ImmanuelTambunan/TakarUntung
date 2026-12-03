"use client";

import { WifiOff } from "lucide-react";
import { useOffline } from "@/lib/pwa";

/** Penanda di bawah bilah atas: data yang tampil adalah salinan terakhir, perubahan belum bisa disimpan. */
export function OfflineBanner() {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <div
      role="status"
      className="sticky top-16 z-10 flex items-center justify-center gap-2 border-b border-emas/40 bg-emas/15 px-4 py-2 text-center text-xs font-medium text-laut backdrop-blur animate-fade-up sm:text-sm"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
      <span>Mode offline: menampilkan data terakhir yang tersimpan. Perubahan baru bisa disimpan setelah tersambung.</span>
    </div>
  );
}
