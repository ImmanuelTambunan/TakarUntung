"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Waves } from "lucide-react";
import { api, qs } from "@/lib/api";
import type { Dampak, Paged } from "@/lib/types";
import { persen, rupiah, tanggalLalu, tanggalWaktu } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { ButtonLink } from "@/components/ui/button";
import { ImpactCard } from "@/components/takar/impact-card";

type Periode = "7" | "30" | "semua";

export default function DampakPage() {
  const { usaha } = useAuth();
  const [periode, setPeriode] = useState<Periode>("30");
  const q = useQuery({
    queryKey: ["dampak", periode],
    queryFn: () =>
      api.get<Paged<Dampak>>(`/dampak${qs({ dari: periode === "semua" ? undefined : tanggalLalu(Number(periode)), per_page: 50 })}`),
  });
  const list = q.data?.data ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Efek Domino Harga"
        title="Dampak harga"
        description="Efek Domino Harga: setiap kali harga bahan dicatat, semua produk yang memakainya dihitung ulang. Produk yang berubah menjadi rugi tampil paling atas."
      />
      <div className="mb-5">
        <Tabs
          label="Periode"
          value={periode}
          onChange={setPeriode}
          tabs={[
            { value: "7", label: "7 hari" },
            { value: "30", label: "30 hari" },
            { value: "semua", label: "Semua" },
          ]}
        />
      </div>
      {q.isLoading ? (
        <ListSkeleton />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          art={<Waves className="h-12 w-12 text-arus" aria-hidden />}
          title="Belum ada perubahan harga pada periode ini"
          description="Catat harga beli baru di halaman bahan. Dampaknya pada setiap produk akan tercatat di sini."
          action={<ButtonLink href="/bahan">Buka daftar bahan</ButtonLink>}
        />
      ) : (
        <ol className="relative flex flex-col gap-8 border-l-2 border-arus/20 pl-5 sm:pl-8">
          {list.map((ev) => {
            const naik = (ev.bahan.perubahan_persen ?? 0) > 0;
            return (
              <li key={ev.id} className="relative">
                <span className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-buih sm:-left-[39px] ${naik ? "bg-rugi" : "bg-sehat"}`} aria-hidden />
                <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="text-lg font-semibold">{ev.bahan.nama}</h2>
                  <p className="text-sm tabular text-teks-2">
                    {rupiah(ev.bahan.harga_lama, { detail: true })} → <strong className="text-laut">{rupiah(ev.bahan.harga_baru, { detail: true })}</strong> per{" "}
                    {ev.bahan.satuan_dasar}
                    {ev.bahan.perubahan_persen !== null && (
                      <span className={naik ? "text-rugi" : "text-sehat"}> ({persen(ev.bahan.perubahan_persen, 2, true)})</span>
                    )}
                  </p>
                  <p className="text-xs text-teks-2">{tanggalWaktu(ev.created_at)}</p>
                </div>
                {ev.produk_terdampak.length === 0 ? (
                  <p className="text-sm text-teks-2">Harga disimpan. Belum dipakai resep mana pun.</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {ev.produk_terdampak.map((it) => (
                      <ImpactCard key={it.produk_id} item={it} target={usaha?.target_margin} />
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
