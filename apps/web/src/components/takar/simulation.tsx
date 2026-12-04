"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import type { Hasil, ProdukDetail } from "@/lib/types";
import { persen, rupiah } from "@/lib/format";
import { api, ApiError } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import { Card, StatusBadge } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input, toNum } from "@/components/ui/field";
import { MarginDepth } from "./margin-depth";

/**
 * Simulasi bagaimana-kalau (SIM-01): penggeser persen perubahan harga tiap bahan.
 * Hasil diperbarui setelah jeda 300 ms lewat endpoint yang tidak menyimpan apa pun.
 */
export function Simulation({ produk }: { produk: ProdukDetail }) {
  const [persenBahan, setPersenBahan] = useState<Record<string, number>>({});
  const [harga, setHarga] = useState("");
  const [target, setTarget] = useState("");
  const body = useDebounced(
    {
      perubahan_bahan: Object.entries(persenBahan)
        .filter(([, v]) => v !== 0)
        .map(([bahan_id, p]) => ({ bahan_id, persen: p })),
      harga_jual: toNum(harga),
      target_margin: toNum(target),
    },
    300,
  );
  const q = useQuery({
    queryKey: ["simulasi", produk.id, body],
    queryFn: () => api.post<{ data: { saat_ini: Hasil; simulasi: Hasil } }>(`/produk/${produk.id}/simulasi`, body),
    placeholderData: (prev) => prev,
  });
  const err = q.error instanceof ApiError ? q.error : null;

  if (!produk.hasil.ada_resep) {
    return <Card className="p-5 text-sm text-teks-2">Simulasi tersedia setelah resep disimpan.</Card>;
  }
  const reset = () => {
    setPersenBahan({});
    setHarga("");
    setTarget("");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="min-w-0 p-4 sm:p-5 lg:col-span-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Bagaimana kalau…</h2>
            <p className="text-sm text-teks-2">Geser harga bahan. Tidak ada data yang diubah.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={reset}>
            <RotateCcw className="h-4 w-4" aria-hidden /> Atur ulang
          </Button>
        </div>
        <ul className="mt-4 flex flex-col gap-4">
          {produk.resep.map((r) => {
            const v = persenBahan[r.bahan_id] ?? 0;
            const id = `sim-${r.bahan_id}`;
            return (
              <li key={r.bahan_id}>
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor={id} className="font-medium text-laut">
                    {r.nama}
                  </label>
                  <span className={`tabular font-semibold ${v > 0 ? "text-rugi" : v < 0 ? "text-sehat" : "text-teks-2"}`}>{persen(v, 0, true)}</span>
                </div>
                <input
                  id={id}
                  type="range"
                  min={-50}
                  max={100}
                  step={5}
                  value={v}
                  onChange={(e) => setPersenBahan((s) => ({ ...s, [r.bahan_id]: Number(e.target.value) }))}
                  className="mt-1 w-full accent-[#0E7C86]"
                  aria-valuetext={`${v} persen`}
                />
                {r.harga_per_satuan !== null && (
                  <p className="text-xs tabular text-teks-2">
                    {rupiah(r.harga_per_satuan, { detail: true })} → {rupiah(r.harga_per_satuan * (1 + v / 100), { detail: true })} per {r.satuan}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-garis pt-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="sim-harga" className="text-sm font-medium text-laut">
              Harga jual baru
            </label>
            <Input id="sim-harga" inputMode="numeric" prefix="Rp" placeholder={String(produk.harga_jual)} value={harga} onChange={(e) => setHarga(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="sim-target" className="text-sm font-medium text-laut">
              Target margin
            </label>
            <Input id="sim-target" inputMode="decimal" suffix="%" placeholder={String(produk.target_margin_efektif)} value={target} onChange={(e) => setTarget(e.target.value)} />
          </div>
        </div>
        {err && (
          <p className="mt-3 text-sm text-rugi" role="alert">
            {Object.values(err.errors)[0]?.[0] ?? err.message}
          </p>
        )}
      </Card>

      <div className="min-w-0 grid h-fit grid-cols-2 gap-3 lg:sticky lg:top-20 lg:col-span-2 lg:grid-cols-1" aria-live="polite">
        <ResultCard title="Saat ini" h={q.data?.data.saat_ini ?? produk.hasil} />
        <ResultCard title="Simulasi" h={q.data?.data.simulasi} highlight loading={q.isFetching} base={q.data?.data.saat_ini ?? produk.hasil} />
      </div>
    </div>
  );
}

function ResultCard({ title, h, highlight, loading, base }: { title: string; h?: Hasil; highlight?: boolean; loading?: boolean; base?: Hasil }) {
  const diff = (a?: number, b?: number) => (a !== undefined && b !== undefined ? a - b : 0);
  return (
    <Card className={`p-4 transition-opacity sm:p-5 ${highlight ? "border-arus bg-gradient-to-br from-arus-50 to-permukaan ring-4 ring-arus/10" : ""} ${loading ? "opacity-70" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className={`text-xs font-bold uppercase tracking-wider ${highlight ? "text-arus" : "text-teks-2"}`}>{title}</h3>
        {h && <StatusBadge status={h.status} />}
      </div>
      {h ? (
        <div className="mt-3 flex items-start gap-3">
          <MarginDepth margin={h.margin} target={h.target_margin} status={h.status} size="sm" showLabel={false} />
          <dl className="grid flex-1 grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-teks-2">Modal (HPP)</dt>
              <dd className="font-semibold tabular">
                {rupiah(h.hpp)}
                {highlight && diff(h.hpp, base?.hpp) !== 0 && (
                  <span className="ml-1 text-xs text-teks-2">({rupiah(diff(h.hpp, base?.hpp), { sign: true })})</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-teks-2">Laba per unit</dt>
              <dd className={`font-semibold tabular ${h.laba_per_unit < 0 ? "text-rugi" : ""}`}>{rupiah(h.laba_per_unit)}</dd>
            </div>
            <div>
              <dt className="text-xs text-teks-2">Margin</dt>
              <dd className={`font-display text-2xl font-extrabold tabular ${h.margin < 0 ? "text-rugi" : "text-laut"}`}>{persen(h.margin)}</dd>
            </div>
            <div>
              <dt className="text-xs text-teks-2">Harga saran</dt>
              <dd className="font-semibold tabular">{h.rekomendasi_galat ? <span className="text-xs text-rugi">{h.rekomendasi_galat}</span> : rupiah(h.harga_rekomendasi)}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <p className="mt-3 text-sm text-teks-2">Menghitung…</p>
      )}
    </Card>
  );
}
