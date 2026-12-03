"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { HppRiwayat, ProdukDetail } from "@/lib/types";
import { pemicuLabel, persen, rupiah, tanggalWaktu } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, Toggle, toNum } from "@/components/ui/field";
import { Card, ErrorState, Skeleton, StatusBadge } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { Modal } from "@/components/ui/modal";
import { RecipeBuilder } from "@/components/takar/recipe-builder";
import { CostPanel } from "@/components/takar/cost-panel";
import { Simulation } from "@/components/takar/simulation";
import { MarginTrendChart } from "@/components/takar/charts";
import { useToast } from "@/components/ui/toast";

type Tab = "resep" | "simulasi" | "riwayat";

export default function ProdukDetailPage() {
  return (
    <Suspense>
      <Detail />
    </Suspense>
  );
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "resep");
  const [edit, setEdit] = useState(false);
  const [ubahResep, setUbahResep] = useState(false);
  const q = useQuery({
    queryKey: ["produk", id],
    queryFn: () => api.get<{ data: ProdukDetail }>(`/produk/${id}`),
  });

  if (q.isLoading) return <Skeleton className="h-[32rem]" />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const p = q.data!.data;
  const setData = (d: ProdukDetail) => qc.setQueryData(["produk", id], { data: d });

  return (
    <>
      <Link href="/produk" className="mb-4 inline-flex items-center gap-1 text-sm text-teks-2 hover:text-laut">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Produk
      </Link>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold sm:text-[32px]">{p.nama}</h1>
            <StatusBadge status={p.status} />
            {!p.aktif && <span className="text-sm text-teks-2">nonaktif</span>}
          </div>
          <p className="mt-1 text-sm text-teks-2 tabular">
            Dijual {rupiah(p.harga_jual)} · target untung {persen(p.target_margin_efektif, 0)}
          </p>
        </div>
        <Button variant="secondary" onClick={() => setEdit(true)}>
          <Pencil className="h-4 w-4" aria-hidden /> Ubah produk
        </Button>
      </div>

      {params.get("baru") === "1" && p.resep.length === 0 && (
        <p className="mb-4 rounded-xl bg-arus-50 px-4 py-3 text-sm text-arus-700">
          Produk dibuat. Sekarang isi resepnya: pilih bahan, isi takaran, lalu simpan untuk melihat modal per unit.
        </p>
      )}

      <div className="mb-5">
        <Tabs
          label="Bagian produk"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "resep", label: "Resep & modal" },
            { value: "simulasi", label: "Coba harga" },
            { value: "riwayat", label: "Riwayat" },
          ]}
        />
      </div>

      {tab === "resep" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="min-w-0 lg:col-span-3">
            {p.resep.length > 0 && !ubahResep ? (
              <ResepRingkas produk={p} onUbah={() => setUbahResep(true)} />
            ) : (
              <>
                {ubahResep && (
                  <button type="button" onClick={() => setUbahResep(false)} className="mb-2 text-sm font-semibold text-arus hover:underline">
                    ← Batal, kembali ke ringkasan resep
                  </button>
                )}
                <RecipeBuilder
                  key={p.updated_at + p.resep.length}
                  produk={p}
                  onSaved={(d) => {
                    setData(d);
                    setUbahResep(false);
                  }}
                />
              </>
            )}
          </div>
          <div className="order-first min-w-0 lg:order-none lg:col-span-2">
            <CostPanel produk={p} />
          </div>
        </div>
      )}
      {tab === "simulasi" && <Simulation produk={p} />}
      {tab === "riwayat" && <Riwayat produk={p} />}
      <EditProdukModal open={edit} onClose={() => setEdit(false)} produk={p} onSaved={setData} />
    </>
  );
}

/** Tampilan resep yang ringkas dan hanya-baca; editor dibuka lewat tombol "Ubah resep". */
function ResepRingkas({ produk, onUbah }: { produk: ProdukDetail; onUbah: () => void }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">Resep</h2>
          <p className="text-sm text-teks-2">
            Sekali masak jadi {produk.unit_per_batch} unit · {produk.resep.length} bahan
          </p>
        </div>
        <Button variant="secondary" size="sm" className="shrink-0 whitespace-nowrap" onClick={onUbah}>
          <Pencil className="h-4 w-4" aria-hidden /> Ubah resep
        </Button>
      </div>
      <ul className="mt-3 divide-y divide-garis/70 text-sm">
        {produk.resep.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block truncate font-medium text-laut">{r.nama}</span>
              <span className="text-xs text-teks-2 tabular">
                {r.takaran.toLocaleString("id-ID")} {r.satuan} {r.basis === "per_unit" ? "per unit" : "per masak"}
                {r.harga_per_satuan === null && <span className="text-tipis"> · harga belum dicatat</span>}
              </span>
            </span>
            <span className="shrink-0 tabular text-teks">
              {rupiah(r.biaya_per_unit)}
              <span className="text-xs text-teks-2">/unit</span>
            </span>
          </li>
        ))}
      </ul>
      {(produk.menit_kerja_per_batch > 0 || produk.overhead_per_batch > 0) && (
        <p className="mt-3 rounded-lg bg-buih px-3 py-2 text-xs text-teks-2">
          Ditambah {produk.menit_kerja_per_batch} menit kerja dan {rupiah(produk.overhead_per_batch)} gas/listrik per masak.
        </p>
      )}
    </Card>
  );
}

function Riwayat({ produk }: { produk: ProdukDetail }) {
  const q = useQuery({
    queryKey: ["hpp-riwayat", produk.id, produk.updated_at],
    queryFn: () => api.get<{ data: HppRiwayat[] }>(`/produk/${produk.id}/hpp-riwayat`),
  });
  if (q.isLoading) return <Skeleton className="h-72" />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const rows = q.data!.data;
  if (rows.length === 0) return <Card className="p-5 text-sm text-teks-2">Riwayat muncul setelah resep disimpan.</Card>;
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Tren margin</h2>
      <div className="mt-3">
        <MarginTrendChart
          points={rows.map((r) => ({
            waktu: r.dihitung_pada,
            margin: r.margin,
            hpp: r.hpp,
          }))}
          target={produk.target_margin_efektif}
        />
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-teks-2">
            <tr>
              <th className="py-2 pr-3 font-medium">Waktu</th>
              <th className="py-2 pr-3 font-medium">Pemicu</th>
              <th className="py-2 pr-3 text-right font-medium">HPP</th>
              <th className="py-2 pr-3 text-right font-medium">Margin</th>
              <th className="py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-garis">
            {[...rows].reverse().map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-3 whitespace-nowrap">{tanggalWaktu(r.dihitung_pada)}</td>
                <td className="py-2 pr-3 text-teks-2">{pemicuLabel[r.pemicu]}</td>
                <td className="py-2 pr-3 text-right tabular">{rupiah(r.hpp)}</td>
                <td className="py-2 pr-3 text-right tabular">{persen(r.margin)}</td>
                <td className="py-2">
                  <StatusBadge status={r.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function EditProdukModal({ open, onClose, produk, onSaved }: { open: boolean; onClose: () => void; produk: ProdukDetail; onSaved: (p: ProdukDetail) => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const [form, setForm] = useState({
    nama: produk.nama,
    unit_per_batch: String(produk.unit_per_batch),
    harga_jual: String(produk.harga_jual),
    biaya_platform_persen: String(produk.biaya_platform_persen),
    target_margin: produk.target_margin === null ? "" : String(produk.target_margin),
    deskripsi: produk.deskripsi ?? "",
  });
  const [tampil, setTampil] = useState(produk.tampil_katalog);
  const [konflik, setKonflik] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (extra?: { aktif?: boolean }) =>
      api.put<{ data: ProdukDetail }>(`/produk/${produk.id}`, {
        nama: form.nama,
        unit_per_batch: toNum(form.unit_per_batch),
        harga_jual: toNum(form.harga_jual),
        biaya_platform_persen: toNum(form.biaya_platform_persen) ?? 0,
        ...(form.target_margin.trim() === "" ? { hapus_target_margin: true } : { target_margin: toNum(form.target_margin) }),
        deskripsi: form.deskripsi,
        tampil_katalog: tampil,
        ...extra,
      }),
    onSuccess: (r, extra) => {
      onSaved(r.data);
      qc.invalidateQueries({ queryKey: ["produk"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast(
        extra?.aktif === false
          ? `${r.data.nama} dinonaktifkan.`
          : extra?.aktif
            ? `${r.data.nama} aktif kembali.`
            : `${r.data.nama} disimpan. Margin kini ${persen(r.data.hasil.margin)}.`,
      );
      onClose();
    },
  });
  const hapus = useMutation({
    mutationFn: () => api.del(`/produk/${produk.id}`),
    onSuccess: () => {
      toast(`${produk.nama} dihapus.`);
      qc.invalidateQueries({ queryKey: ["produk"] });
      router.replace("/produk");
    },
    onError: (e) => e instanceof ApiError && e.status === 409 && setKonflik(e.message),
  });
  const err = save.error instanceof ApiError ? save.error : null;
  const f = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Ubah ${produk.nama}`}
      description="Perubahan harga jual, platform, atau target langsung menghitung ulang margin."
    >
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined);
        }}
      >
        <Field label="Nama produk" error={err?.field("nama")} className="sm:col-span-2">
          {(p) => <Input {...p} value={form.nama} onChange={f("nama")} />}
        </Field>
        <Field label="Hasil per batch" error={err?.field("unit_per_batch")}>
          {(p) => <Input {...p} inputMode="numeric" suffix="unit" value={form.unit_per_batch} onChange={f("unit_per_batch")} />}
        </Field>
        <Field label="Harga jual per unit" error={err?.field("harga_jual")}>
          {(p) => <Input {...p} inputMode="numeric" prefix="Rp" value={form.harga_jual} onChange={f("harga_jual")} />}
        </Field>
        <Field label="Biaya platform" error={err?.field("biaya_platform_persen")}>
          {(p) => <Input {...p} inputMode="decimal" suffix="%" value={form.biaya_platform_persen} onChange={f("biaya_platform_persen")} />}
        </Field>
        <Field label="Target margin khusus" error={err?.field("target_margin")} help="Kosongkan untuk memakai target bawaan usaha.">
          {(p) => <Input {...p} inputMode="decimal" suffix="%" value={form.target_margin} onChange={f("target_margin")} />}
        </Field>
        <Field
          label="Deskripsi untuk katalog"
          error={err?.field("deskripsi")}
          className="sm:col-span-2"
          help={`${form.deskripsi.length}/280 · tampil di katalog online`}
        >
          {(p) => (
            <Textarea
              {...p}
              maxLength={280}
              className="min-h-20"
              value={form.deskripsi}
              onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
              placeholder="mis. Renyah, 100 g per kemasan."
            />
          )}
        </Field>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-garis px-3 py-2.5 sm:col-span-2">
          <span className="text-sm">
            <span className="block font-medium text-laut">Tampilkan di katalog online</span>
            <span className="text-xs text-teks-2">Pembeli dapat memesan produk ini lewat WhatsApp.</span>
          </span>
          <Toggle label="Tampilkan di katalog online" checked={tampil} onChange={setTampil} />
        </div>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" loading={save.isPending && !save.variables}>
            Simpan
          </Button>
        </div>
      </form>
      <hr className="my-5 border-garis" />
      {konflik && (
        <p className="mb-3 rounded-lg bg-tipis-50 px-3 py-2 text-sm text-tipis" role="alert">
          {konflik}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => save.mutate({ aktif: !produk.aktif })} loading={save.isPending && !!save.variables}>
          {produk.aktif ? "Nonaktifkan" : "Aktifkan kembali"}
        </Button>
        <Button variant="danger" onClick={() => hapus.mutate()} loading={hapus.isPending} disabled={!!konflik}>
          Hapus produk
        </Button>
      </div>
    </Modal>
  );
}
