"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Hasil, ProdukDetail } from "@/lib/types";
import { angka, persen, rupiah } from "@/lib/format";
import { api, ApiError } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import { Card, Hint, StatusBadge } from "@/components/ui/misc";
import { Input, toNum } from "@/components/ui/field";
import { MarginDepth } from "./margin-depth";

const KOMPONEN: { key: keyof Hasil["rincian"]; label: string; color: string; help: string }[] = [
  { key: "bahan", label: "Bahan baku", color: "#0E7C86", help: "Total bahan per batch dibagi jumlah unit." },
  { key: "tenaga", label: "Tenaga", color: "#1D4A6E", help: "Menit kerja × tarif per menit, dibagi jumlah unit." },
  { key: "overhead", label: "Overhead", color: "#6C8BA3", help: "Gas, listrik, penyusutan per batch, dibagi jumlah unit." },
  { key: "kemasan", label: "Kemasan", color: "#A9C4D3", help: "Biaya kemasan per unit." },
];

/** Panel rincian HPP: modal per unit per komponen, laba, margin, rekomendasi harga, dan titik impas. */
export function CostPanel({ produk }: { produk: ProdukDetail }) {
  const h = produk.hasil;
  if (!h.ada_resep) {
    return (
      <Card className="p-5">
        <h2 className="text-lg font-semibold">Modal per unit (HPP)</h2>
        <p className="mt-2 text-sm text-teks-2">Susun resep di samping. Setelah disimpan, rincian modal, laba, dan harga saran tampil di sini.</p>
      </Card>
    );
  }
  const total = KOMPONEN.reduce((s, k) => s + h.rincian[k.key], 0) || 1;
  return (
    <div className="flex flex-col gap-4">
      <Card className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1 text-sm text-teks-2">
              Modal per unit <Hint>Harga Pokok Produksi: semua biaya untuk membuat satu unit, termasuk tenaga dan overhead, bukan hanya bahan.</Hint>
            </p>
            <p className="font-display text-4xl font-bold tabular text-laut">{rupiah(h.hpp)}</p>
          </div>
          <MarginDepth margin={h.margin} target={h.target_margin} status={h.status} size="md" />
        </div>

        <details className="group mt-3">
          <summary className="cursor-pointer list-none text-sm font-semibold text-arus hover:underline [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Lihat dari mana modal ini</span>
            <span className="hidden group-open:inline">Tutup rincian modal</span>
          </summary>
        <div className="mt-3 flex h-3 overflow-hidden rounded-full" role="img" aria-label="Komposisi modal per komponen">
          {KOMPONEN.map((k) => (
            <span key={k.key} style={{ width: `${(h.rincian[k.key] / total) * 100}%`, background: k.color }} />
          ))}
        </div>
        <dl className="mt-3 flex flex-col gap-1.5 text-sm">
          {KOMPONEN.map((k) => (
            <div key={k.key} className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-2 text-teks-2">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: k.color }} aria-hidden />
                {k.label}
              </dt>
              <dd className="tabular text-teks">{rupiah(h.rincian[k.key])}</dd>
            </div>
          ))}
        </dl>
        </details>
        {h.harga_kosong.length > 0 && (
          <p className="mt-3 rounded-lg bg-tipis-50 px-3 py-2 text-xs text-tipis">
            Harga belum dicatat untuk {h.harga_kosong.join(", ")}, sehingga dihitung Rp0. Modal sebenarnya lebih tinggi.
          </p>
        )}
        <hr className="my-4 border-garis" />
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-teks-2">Harga jual</dt>
            <dd className="font-semibold tabular">{rupiah(produk.harga_jual)}</dd>
          </div>
          <div>
            <dt className="text-teks-2">Potongan aplikasi ({persen(produk.biaya_platform_persen)})</dt>
            <dd className="font-semibold tabular">{rupiah(h.rincian.platform)}</dd>
          </div>
          <div>
            <dt className="text-teks-2">Untung per unit</dt>
            <dd className={`font-display text-xl font-bold tabular ${h.laba_per_unit < 0 ? "text-rugi" : "text-laut"}`}>{rupiah(h.laba_per_unit)}</dd>
          </div>
          <div>
            <dt className="text-teks-2">Persen untung</dt>
            <dd className="flex items-center gap-2">
              <span className="font-display text-xl font-bold tabular text-laut">{persen(h.margin)}</span>
              <StatusBadge status={h.status} />
            </dd>
          </div>
        </dl>
      </Card>
      <Rekomendasi produk={produk} />
      <Card className="p-4 sm:p-5">
        <h2 className="flex items-center gap-1 text-base font-semibold">
          Target jual per bulan <Hint>Titik impas: jumlah unit yang harus terjual per bulan agar untungnya menutup biaya tetap usaha (sewa, gaji, dll.).</Hint>
        </h2>
        {produk.bep.tercapai ? (
          <p className="mt-1 text-sm text-teks-2">
            <span className="font-display text-2xl font-bold tabular text-laut">{angka(produk.bep.unit_per_bulan)}</span> unit per bulan agar balik modal biaya tetap{" "}
            {rupiah(produk.bep.biaya_tetap_bulanan)}.
          </p>
        ) : (
          <p className="mt-1 text-sm text-rugi">Tidak tercapai pada harga ini, karena laba per unit nol atau negatif.</p>
        )}
      </Card>
    </div>
  );
}

function Rekomendasi({ produk }: { produk: ProdukDetail }) {
  const [target, setTarget] = useState(String(produk.target_margin_efektif));
  const t = useDebounced(toNum(target), 300);
  const q = useQuery({
    queryKey: ["rekomendasi", produk.id, t, produk.hasil.hpp, produk.harga_jual],
    queryFn: () =>
      api.get<{ data: { harga_rekomendasi: number; harga_mentah: number; selisih: number; target_margin: number } }>(
        `/produk/${produk.id}/rekomendasi-harga?target_margin=${t}`,
      ),
    enabled: t !== undefined,
  });
  const err = q.error instanceof ApiError ? q.error : null;
  const d = q.data?.data;
  return (
    <Card className="border-emas/60 bg-emas-50/40 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Harga saran</h2>
          <p className="text-xs text-teks-2">Batas biaya, bukan jaminan diterima pasar. Keputusan tetap di tangan Anda.</p>
        </div>
        <div className="w-24 shrink-0">
          <Input aria-label="Target margin untuk harga saran" inputMode="decimal" suffix="%" value={target} onChange={(e) => setTarget(e.target.value)} />
        </div>
      </div>
      {err ? (
        <p className="mt-3 text-sm text-rugi" role="alert">
          {err.field("target_margin") ?? err.message}
        </p>
      ) : d ? (
        <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-1">
          <p className="font-display text-3xl font-bold tabular text-laut">{rupiah(d.harga_rekomendasi)}</p>
          <p className="text-sm text-teks-2 tabular">
            dari {rupiah(d.harga_mentah, { detail: true })}, dibulatkan ke atas ·{" "}
            <span className={d.selisih > 0 ? "text-tipis" : "text-sehat"}>{rupiah(d.selisih, { sign: true })} dari harga kini</span>
          </p>
        </div>
      ) : (
        <p className="mt-3 text-sm text-teks-2">Menghitung…</p>
      )}
    </Card>
  );
}
