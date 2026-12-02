"use client";

import Link from "next/link";
import { ArrowRight, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DampakItem } from "@/lib/types";
import { persen, rupiah } from "@/lib/format";
import { api, ApiError } from "@/lib/api";
import { StatusBadge } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { MarginDepth } from "./margin-depth";
import { useToast } from "@/components/ui/toast";

/**
 * Kartu Dampak (Bab VI): satu produk terdampak perubahan harga bahan.
 * Menampilkan HPP lama ke baru, margin lama ke baru, status, dan harga saran.
 */
export function ImpactCard({ item, target, compact = false }: { item: DampakItem; target?: number; compact?: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const naik = (item.hpp_baru ?? 0) - (item.hpp_lama ?? 0);
  const jadiRugi = item.status_baru === "rugi" && item.status_lama !== "rugi";
  const terapkan = useMutation({
    mutationFn: () => api.put(`/produk/${item.produk_id}`, { harga_jual: item.harga_saran }),
    onSuccess: () => {
      toast(`Harga ${item.nama} diubah ke ${rupiah(item.harga_saran)}.`);
      qc.invalidateQueries();
    },
    onError: (e) => toast(e instanceof ApiError ? e.message : "Gagal menerapkan harga.", "error"),
  });
  const sudahDiterapkan = item.harga_saran !== null && item.harga_jual >= item.harga_saran;

  return (
    <article
      className={`card relative overflow-hidden p-4 ${jadiRugi ? "border-rugi/40" : ""}`}
      aria-label={`Dampak pada ${item.nama}`}
    >
      {jadiRugi && <span className="absolute inset-y-0 left-0 w-1 bg-rugi" aria-hidden />}
      <div className="flex items-start gap-4">
        <MarginDepth margin={item.margin_baru} target={target ?? 30} status={item.status_baru} size="sm" showLabel={false} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/produk/${item.produk_id}`} className="font-display font-semibold text-laut hover:underline">
              {item.nama}
            </Link>
            {item.status_lama !== item.status_baru ? (
              <span className="flex items-center gap-1 text-xs">
                <StatusBadge status={item.status_lama} />
                <ArrowRight className="h-3 w-3 text-teks-2" aria-label="menjadi" />
                <StatusBadge status={item.status_baru} />
              </span>
            ) : (
              <StatusBadge status={item.status_baru} />
            )}
          </div>
          <dl className={`mt-3 grid gap-3 text-sm ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"}`}>
            <div>
              <dt className="text-xs text-teks-2">Modal per unit (HPP)</dt>
              <dd className="tabular">
                <span className="text-teks-2 line-through decoration-teks-2/50">{rupiah(item.hpp_lama)}</span>{" "}
                <span className="font-semibold text-laut">{rupiah(item.hpp_baru)}</span>
                {naik !== 0 && (
                  <span className={`ml-1 inline-flex items-center text-xs ${naik > 0 ? "text-rugi" : "text-sehat"}`}>
                    {naik > 0 ? <ArrowUpRight className="h-3 w-3" aria-hidden /> : <ArrowDownRight className="h-3 w-3" aria-hidden />}
                    {rupiah(Math.abs(naik))}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-teks-2">Margin</dt>
              <dd className="tabular">
                <span className="text-teks-2">{persen(item.margin_lama)}</span>
                <ArrowRight className="mx-1 inline h-3 w-3 text-teks-2" aria-label="menjadi" />
                <span className={`font-semibold ${item.status_baru === "rugi" ? "text-rugi" : item.status_baru === "tipis" ? "text-tipis" : "text-sehat"}`}>
                  {persen(item.margin_baru)}
                </span>
              </dd>
            </div>
            {!compact && (
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-xs text-teks-2">Harga saran</dt>
                <dd className="tabular">
                  <span className="font-semibold text-laut">{rupiah(item.harga_saran)}</span>
                  <span className="text-teks-2"> (kini {rupiah(item.harga_jual)})</span>
                </dd>
              </div>
            )}
          </dl>
          {!compact && item.harga_saran !== null && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="gold"
                onClick={() => terapkan.mutate()}
                loading={terapkan.isPending}
                disabled={sudahDiterapkan || terapkan.isSuccess}
              >
                {sudahDiterapkan || terapkan.isSuccess ? "Harga sudah sesuai saran" : `Terapkan ${rupiah(item.harga_saran)}`}
              </Button>
              <Link href={`/produk/${item.produk_id}?tab=simulasi`} className="inline-flex h-8 items-center px-2 text-sm font-medium text-arus hover:underline">
                Simulasikan dulu
              </Link>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
