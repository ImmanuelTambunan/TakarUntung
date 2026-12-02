"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { api, ApiError, qs } from "@/lib/api";
import type { Paged, Penjualan, Produk } from "@/lib/types";
import { angka, hariIni, rupiah, tanggal, tanggalLalu } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, toNum } from "@/components/ui/field";
import { Card, EmptyState, ErrorState, ListSkeleton, PageHeader } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

type Periode = "7" | "30" | "90";

export default function PenjualanPage() {
  return (
    <Suspense>
      <PenjualanView />
    </Suspense>
  );
}

function PenjualanView() {
  const { isOwner } = useAuth();
  const params = useSearchParams();
  const [periode, setPeriode] = useState<Periode>("7");
  const q = useQuery({
    queryKey: ["penjualan", periode],
    queryFn: () =>
      api.get<Paged<Penjualan> & { meta: { ringkasan: { jumlah_terjual: number; omzet: number; laba: number } } }>(
        `/penjualan${qs({ dari: tanggalLalu(Number(periode) - 1), per_page: 100 })}`,
      ),
  });
  const ring = q.data?.meta.ringkasan;

  return (
    <>
      {params.get("ditolak") === "1" && (
        <p className="mb-4 rounded-xl bg-tipis-50 px-4 py-3 text-sm text-tipis" role="alert">
          Halaman tadi hanya untuk pemilik usaha. Anda dapat mencatat penjualan di sini.
        </p>
      )}
      <PageHeader eyebrow="Catatan harian" title="Penjualan" description="Catat jumlah terjual per hari. Harga dan modal saat itu disimpan, jadi laba lama tidak berubah saat harga bahan naik." />
      <div className="grid gap-6 lg:grid-cols-3">
        <QuickForm />
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs
              label="Periode"
              value={periode}
              onChange={setPeriode}
              tabs={[
                { value: "7", label: "7 hari" },
                { value: "30", label: "30 hari" },
                { value: "90", label: "90 hari" },
              ]}
            />
          </div>
          {ring && (
            <div className="grid grid-cols-3 gap-3">
              <Stat label="Terjual" value={angka(ring.jumlah_terjual)} />
              <Stat label="Omzet" value={rupiah(ring.omzet)} />
              <Stat label="Laba aktual" value={rupiah(ring.laba)} gold tone={ring.laba < 0 ? "text-rugi" : undefined} />
            </div>
          )}
          {q.isLoading ? (
            <ListSkeleton />
          ) : q.error ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : q.data!.data.length === 0 ? (
            <EmptyState title="Belum ada penjualan pada periode ini" description="Catat penjualan hari ini lewat formulir di samping." />
          ) : (
            <SalesTable rows={q.data!.data} canDelete={isOwner} />
          )}
        </div>
      </div>
    </>
  );
}

function Stat({ label, value, gold, tone }: { label: string; value: string; gold?: boolean; tone?: string }) {
  return (
    <Card className={`relative min-w-0 overflow-hidden p-3 sm:p-4 ${gold ? "border-emas/60 bg-gradient-to-br from-emas-50 to-white" : ""}`}>
      {gold && <span className="pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full bg-emas/20 blur-xl" aria-hidden />}
      <p className="text-xs font-medium text-teks-2">{label}</p>
      <p className={`truncate font-display text-sm font-bold tabular sm:text-2xl ${tone ?? "text-laut"}`}>{value}</p>
    </Card>
  );
}

function QuickForm() {
  const qc = useQueryClient();
  const toast = useToast();
  const produk = useQuery({ queryKey: ["produk", "aktif"], queryFn: () => api.get<Paged<Produk>>("/produk?per_page=100&aktif=1") });
  const options = (produk.data?.data ?? []).filter((p) => p.status !== "belum_ada_resep");
  const [form, setForm] = useState({ produk_id: "", tanggal: hariIni(), jumlah: "" });
  const save = useMutation({
    mutationFn: () => api.post<{ data: Penjualan }>("/penjualan", { ...form, jumlah: toNum(form.jumlah) }),
    onSuccess: (r) => {
      toast(`${r.data.jumlah} ${r.data.produk_nama} dicatat. Laba ${rupiah(r.data.laba)}.`);
      setForm((f) => ({ ...f, jumlah: "" }));
      qc.invalidateQueries({ queryKey: ["penjualan"] });
      qc.invalidateQueries({ queryKey: ["insight"] });
    },
  });
  const err = save.error instanceof ApiError ? save.error : null;
  return (
    <Card className="h-fit p-4 sm:p-5 lg:sticky lg:top-20">
      <h2 className="text-lg font-semibold">Catat penjualan</h2>
      <form
        className="mt-4 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Produk" error={err?.field("produk_id")}>
          {(p) => (
            <Select {...p} value={form.produk_id} onChange={(e) => setForm({ ...form, produk_id: e.target.value })}>
              <option value="">Pilih produk</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nama} · {rupiah(o.harga_jual)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Jumlah" error={err?.field("jumlah")}>
            {(p) => <Input {...p} inputMode="numeric" suffix="unit" value={form.jumlah} onChange={(e) => setForm({ ...form, jumlah: e.target.value })} />}
          </Field>
          <Field label="Tanggal" error={err?.field("tanggal")}>
            {(p) => <Input {...p} type="date" max={hariIni()} value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />}
          </Field>
        </div>
        {err && Object.keys(err.errors).length === 0 && <p className="text-sm text-rugi">{err.message}</p>}
        <Button type="submit" size="lg" loading={save.isPending}>
          Simpan penjualan
        </Button>
      </form>
    </Card>
  );
}

function SalesTable({ rows, canDelete }: { rows: Penjualan[]; canDelete: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const del = useMutation({
    mutationFn: (id: string) => api.del(`/penjualan/${id}`),
    onSuccess: () => {
      toast("Catatan penjualan dihapus.");
      qc.invalidateQueries({ queryKey: ["penjualan"] });
    },
  });
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Daftar penjualan</caption>
        <thead className="border-b border-garis bg-buih/60 text-left text-xs uppercase tracking-wide text-teks-2">
          <tr>
            <th className="px-4 py-3 font-medium">Tanggal</th>
            <th className="px-4 py-3 font-medium">Produk</th>
            <th className="px-4 py-3 text-right font-medium">Jumlah</th>
            <th className="hidden px-4 py-3 text-right font-medium sm:table-cell">Modal/unit</th>
            <th className="px-4 py-3 text-right font-medium">Laba</th>
            {canDelete && <th className="px-2 py-3" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-garis">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap px-4 py-2.5">{tanggal(r.tanggal)}</td>
              <td className="px-4 py-2.5">{r.produk_nama}</td>
              <td className="px-4 py-2.5 text-right tabular">{angka(r.jumlah)}</td>
              <td className="hidden px-4 py-2.5 text-right tabular text-teks-2 sm:table-cell">{rupiah(r.hpp_snapshot)}</td>
              <td className={`px-4 py-2.5 text-right font-medium tabular ${r.laba < 0 ? "text-rugi" : "text-laut"}`}>{rupiah(r.laba)}</td>
              {canDelete && (
                <td className="px-2 py-2.5 text-right">
                  <button
                    onClick={() => del.mutate(r.id)}
                    disabled={del.isPending}
                    className="rounded-lg p-1.5 text-teks-2 hover:bg-rugi-50 hover:text-rugi"
                    aria-label={`Hapus penjualan ${r.produk_nama} ${tanggal(r.tanggal)}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
