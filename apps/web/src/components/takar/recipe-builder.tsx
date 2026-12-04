"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, AlertTriangle } from "lucide-react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Bahan, Basis, Paged, ProdukDetail } from "@/lib/types";
import { rupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input, Select, toNum } from "@/components/ui/field";
import { Card, Hint } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";

interface Row {
  key: string;
  bahan_id: string;
  takaran: string;
  basis: Basis;
}

let seq = 0;
const newKey = () => `r${++seq}`;

/**
 * Pembangun Resep (Bab VI): tabel baris bahan, takaran, dan biaya yang menjumlah saat mengetik.
 * Angka di tabel adalah pratinjau (takaran × harga); HPP resmi dihitung backend setelah disimpan.
 */
export function RecipeBuilder({ produk, onSaved }: { produk: ProdukDetail; onSaved: (p: ProdukDetail) => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const bahanQ = useQuery({ queryKey: ["bahan", "", ""], queryFn: () => api.get<Paged<Bahan>>("/bahan?per_page=100") });
  const bahan = useMemo(() => bahanQ.data?.data ?? [], [bahanQ.data]);
  const byId = useMemo(() => Object.fromEntries(bahan.map((b) => [b.id, b])), [bahan]);

  const [rows, setRows] = useState<Row[]>(() =>
    produk.resep.length
      ? produk.resep.map((r) => ({ key: newKey(), bahan_id: r.bahan_id, takaran: String(r.takaran), basis: r.basis }))
      : [{ key: newKey(), bahan_id: "", takaran: "", basis: "per_batch" }],
  );
  const [menit, setMenit] = useState(String(produk.menit_kerja_per_batch));
  const [overhead, setOverhead] = useState(String(produk.overhead_per_batch));

  const save = useMutation({
    mutationFn: () =>
      api.put<{ data: ProdukDetail }>(`/produk/${produk.id}/resep`, {
        items: rows
          .filter((r) => r.bahan_id)
          .map((r) => ({ bahan_id: r.bahan_id, takaran: toNum(r.takaran) ?? 0, basis: byId[r.bahan_id]?.tipe === "kemasan" ? "per_unit" : r.basis })),
        menit_kerja_per_batch: Math.round(toNum(menit) ?? 0),
        overhead_per_batch: toNum(overhead) ?? 0,
      }),
    onSuccess: (r) => {
      onSaved(r.data);
      qc.invalidateQueries({ queryKey: ["produk"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast(`Resep ${r.data.nama} disimpan. Modal ${rupiah(r.data.hasil.hpp)} per unit, margin ${r.data.hasil.margin.toLocaleString("id-ID")}%.`);
    },
  });
  const err = save.error instanceof ApiError ? save.error : null;
  // indeks galat mengikuti baris yang dikirim (baris kosong dilewati)
  const sentIndex = (key: string) => rows.filter((r) => r.bahan_id).findIndex((r) => r.key === key);
  const rowErr = (key: string, field: string) => {
    const i = sentIndex(key);
    return i >= 0 ? err?.field(`items.${i}.${field}`) : undefined;
  };

  const y = produk.unit_per_batch;
  const preview = rows.map((r) => {
    const b = byId[r.bahan_id];
    const t = toNum(r.takaran) ?? 0;
    const basis = b?.tipe === "kemasan" ? "per_unit" : r.basis;
    const biaya = b?.harga_per_satuan != null ? t * b.harga_per_satuan : 0;
    return { batch: basis === "per_unit" ? biaya * y : biaya, unit: basis === "per_unit" ? biaya : biaya / y };
  });
  const totalBatch = preview.reduce((s, p) => s + p.batch, 0);
  const used = new Set(rows.map((r) => r.bahan_id));
  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Resep sekali masak</h2>
          <p className="text-sm text-teks-2">Sekali masak jadi {y} unit. Isi bahan yang dipakai dan takarannya.</p>
        </div>
      </div>

      {bahan.length === 0 && !bahanQ.isLoading ? (
        <p className="mt-4 rounded-lg bg-tipis-50 px-3 py-2 text-sm text-tipis">
          Belum ada bahan.{" "}
          <Link href="/bahan?tambah=1" className="font-medium underline">
            Tambah bahan dulu
          </Link>
          .
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          <div className="hidden grid-cols-[minmax(0,1fr)_7rem_7.5rem_6rem_2.25rem] gap-2 px-1 text-xs font-medium uppercase tracking-wide text-teks-2 md:grid">
            <span>Bahan</span>
            <span>Takaran</span>
            <span>Dipakai</span>
            <span className="text-right">Biaya</span>
            <span />
          </div>
          {rows.map((r, i) => {
            const b = byId[r.bahan_id];
            return (
              <div key={r.key} className="grid grid-cols-2 gap-2 rounded-xl border border-garis p-3 md:grid-cols-[minmax(0,1fr)_7rem_8.25rem_6rem_2.25rem] md:items-start md:border-0 md:p-0">
                <div className="col-span-2 md:col-span-1">
                  <Select
                    aria-label={`Bahan baris ${i + 1}`}
                    value={r.bahan_id}
                    aria-invalid={rowErr(r.key, "bahan_id") ? true : undefined}
                    onChange={(e) => {
                      const nb = byId[e.target.value];
                      update(r.key, { bahan_id: e.target.value, basis: nb?.tipe === "kemasan" ? "per_unit" : r.basis });
                    }}
                  >
                    <option value="">Pilih bahan</option>
                    {bahan
                      .filter((x) => x.id === r.bahan_id || (!used.has(x.id) && x.aktif))
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.nama}
                          {x.harga_per_satuan === null ? " (harga belum ada)" : ""}
                        </option>
                      ))}
                  </Select>
                  {rowErr(r.key, "bahan_id") && <p className="mt-1 text-xs text-rugi">{rowErr(r.key, "bahan_id")}</p>}
                  {b && b.harga_per_satuan === null && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-tipis">
                      <AlertTriangle className="h-3 w-3" aria-hidden /> Harga belum dicatat, dihitung Rp0.
                    </p>
                  )}
                </div>
                <div>
                  <Input
                    aria-label={`Takaran baris ${i + 1}`}
                    inputMode="decimal"
                    suffix={b?.satuan_dasar}
                    value={r.takaran}
                    aria-invalid={rowErr(r.key, "takaran") ? true : undefined}
                    onChange={(e) => update(r.key, { takaran: e.target.value })}
                  />
                  {rowErr(r.key, "takaran") && <p className="mt-1 text-xs text-rugi">{rowErr(r.key, "takaran")}</p>}
                </div>
                <Select
                  className="pl-2.5 text-sm"
                  aria-label={`Basis baris ${i + 1}`}
                  value={b?.tipe === "kemasan" ? "per_unit" : r.basis}
                  disabled={b?.tipe === "kemasan"}
                  onChange={(e) => update(r.key, { basis: e.target.value as Basis })}
                >
                  <option value="per_batch">sekali masak</option>
                  <option value="per_unit">per unit</option>
                </Select>
                <p className="flex h-11 items-center justify-end text-sm tabular text-laut md:justify-end">
                  <span className="mr-auto pr-2 text-xs text-teks-2 md:hidden">Biaya sekali masak</span>
                  {rupiah(preview[i].batch)}
                </p>
                <button
                  type="button"
                  onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [{ ...rs[0], bahan_id: "", takaran: "" }]))}
                  className="col-span-2 flex h-9 items-center justify-center gap-1 rounded-lg text-sm text-teks-2 hover:bg-rugi-50 hover:text-rugi md:col-span-1 md:h-11"
                  aria-label={`Hapus baris ${i + 1}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  <span className="md:hidden">Hapus baris</span>
                </button>
              </div>
            );
          })}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-fit"
            onClick={() => setRows((rs) => [...rs, { key: newKey(), bahan_id: "", takaran: "", basis: "per_batch" }])}
            disabled={used.size >= bahan.length}
          >
            <Plus className="h-4 w-4" aria-hidden /> Tambah baris
          </Button>
        </div>
      )}

      <div className="mt-5 grid gap-3 border-t border-garis pt-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="menit" className="flex items-center gap-1 text-sm font-medium text-laut">
            Lama kerja sekali masak <Hint>Total waktu orang bekerja untuk sekali masak: menyiapkan, memasak, mengemas. Dikali tarif tenaga per menit.</Hint>
          </label>
          <Input id="menit" inputMode="numeric" suffix="menit" value={menit} onChange={(e) => setMenit(e.target.value)} aria-invalid={err?.field("menit_kerja_per_batch") ? true : undefined} />
          {err?.field("menit_kerja_per_batch") && <p className="text-xs text-rugi">{err.field("menit_kerja_per_batch")}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="overhead" className="flex items-center gap-1 text-sm font-medium text-laut">
            Gas, listrik, dll. <Hint>Overhead: gas, listrik, air, dan penyusutan alat yang terpakai untuk sekali masak.</Hint>
          </label>
          <Input id="overhead" inputMode="numeric" prefix="Rp" value={overhead} onChange={(e) => setOverhead(e.target.value)} aria-invalid={err?.field("overhead_per_batch") ? true : undefined} />
          {err?.field("overhead_per_batch") && <p className="text-xs text-rugi">{err.field("overhead_per_batch")}</p>}
        </div>
        <div className="flex flex-col justify-end rounded-lg bg-buih px-3 py-2">
          <span className="text-xs text-teks-2">Bahan + kemasan sekali masak</span>
          <span className="font-display text-xl font-bold tabular text-laut">{rupiah(totalBatch)}</span>
        </div>
      </div>
      {err && Object.keys(err.errors).length === 0 && <p className="mt-3 text-sm text-rugi">{err.message}</p>}
      <div className="sticky bottom-16 -mx-4 mt-4 border-t border-garis bg-permukaan/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button className="w-full md:w-auto" size="lg" onClick={() => save.mutate()} loading={save.isPending}>
          Simpan dan hitung modal
        </Button>
      </div>
    </Card>
  );
}
