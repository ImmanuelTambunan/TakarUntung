"use client";

import { useState } from "react";
import { CheckCircle2, Download, Share, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useInstallApp } from "@/lib/pwa";

/** Kartu "Pasang aplikasi": memakai dialog bawaan peramban bila ada, atau petunjuk singkat bila tidak. */
export function InstallCard() {
  const { status, pasang } = useInstallApp();
  const [busy, setBusy] = useState(false);
  if (status === "memuat") return null;

  return (
    <div className="card flex flex-wrap items-center gap-3 p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-dasar text-emas" aria-hidden>
        <Smartphone className="h-5 w-5" />
      </span>
      <div className="min-w-[12rem] flex-1">
        <p className="font-display font-semibold text-laut">
          {status === "terpasang" ? "Aplikasi sudah terpasang" : "Pasang TakarUntung di ponsel"}
        </p>
        <p className="mt-0.5 text-sm text-teks-2">
          {status === "terpasang" && "Anda membuka TakarUntung sebagai aplikasi. Data terakhir tetap bisa dilihat saat sinyal hilang."}
          {status === "siap" && "Buka dari layar utama seperti aplikasi biasa, dan tetap bisa melihat data terakhir saat offline."}
          {status === "ios" && (
            <>
              Di Safari, ketuk <Share className="inline h-4 w-4 align-text-bottom" aria-label="Bagikan" /> lalu pilih{" "}
              <b>Tambahkan ke Layar Utama</b>.
            </>
          )}
          {status === "manual" && (
            <>
              Buka menu peramban (⋮) lalu pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.
            </>
          )}
        </p>
      </div>
      {status === "siap" && (
        <Button
          variant="gold"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            await pasang();
            setBusy(false);
          }}
        >
          <Download className="h-4 w-4" aria-hidden /> Pasang
        </Button>
      )}
      {status === "terpasang" && <CheckCircle2 className="h-6 w-6 text-sehat" aria-label="Terpasang" />}
    </div>
  );
}
