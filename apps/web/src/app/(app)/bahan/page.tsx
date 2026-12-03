"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, FileSpreadsheet, Package, Plus, Search, Wheat } from "lucide-react";
import { api, ApiError, qs } from "@/lib/api";
import type { Bahan, Paged } from "@/lib/types";
import { rupiah, satuanLabel } from "@/lib/format";
import { toNum, Input } from "@/components/ui/field";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { Modal } from "@/components/ui/modal";
import { BahanForm, emptyBahan } from "@/components/takar/forms";
import { useToast } from "@/components/ui/toast";
import { useDebounced } from "@/lib/hooks";

type Filter = "" | "bahan" | "kemasan";

export default function BahanPage() {
  return (
    <Suspense>
      <BahanList />
    </Suspense>
  );
}

function BahanList() {
  const params = useSearchParams();
  const [tipe, setTipe] = useState<Filter>("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(params.get("tambah") === "1");
  const search = useDebounced(q, 300);
  const list = useQuery({
    queryKey: ["bahan", tipe, search],
    queryFn: () => api.get<Paged<Bahan>>(`/bahan${qs({ tipe, q: search, per_page: 100 })}`),
  });

  const items = list.data?.data ?? [];
  return (
    <>
      <PageHeader
        eyebrow="Bahan & kemasan"
        title="Bahan dan kemasan"
        description="Harga per satuan dasar dipakai menghitung modal semua produk. Catat harga beli baru setiap kali belanja."
        actions={
          <>
            <ButtonLink href="/bahan/impor" variant="secondary">
              <FileSpreadsheet className="h-4 w-4" aria-hidden /> Impor CSV
            </ButtonLink>
            <Button onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden /> Tambah bahan
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          label="Filter tipe"
          value={tipe}
          onChange={setTipe}
          tabs={[
            { value: "", label: "Semua" },
            { value: "bahan", label: "Bahan baku" },
            { value: "kemasan", label: "Kemasan" },
          ]}
        />
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-teks-2" aria-hidden />
          <Input className="pl-9" placeholder="Cari bahan" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari bahan" />
        </div>
      </div>

      {list.isLoading ? (
        <ListSkeleton />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title={search || tipe ? "Tidak ada bahan yang cocok" : "Belum ada bahan"}
          description={search || tipe ? "Coba kata kunci lain atau hapus filter." : "Mulai dari bahan yang paling sering dibeli, misalnya minyak goreng atau kemasan."}
          action={!search && !tipe && <Button onClick={() => setOpen(true)}>Tambah bahan pertama</Button>}
        />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Daftar bahan dan kemasan</caption>
            <thead className="hidden border-b border-garis bg-buih/80 text-[11px] uppercase tracking-wider text-teks-2 sm:table-header-group">
              <tr>
                <th className="px-4 py-3 font-medium">Nama</th>
                <th className="px-4 py-3 font-medium">Harga per satuan</th>
                <th className="px-4 py-3 font-medium">Dipakai</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-garis">
              {items.map((b) => (
                <tr key={b.id} className={`group relative transition-colors hover:bg-arus-50/40 ${b.aktif ? "" : "opacity-60"}`}>
                  <td className="px-4 py-3">
                    <Link href={`/bahan/${b.id}`} className="flex items-center gap-3 after:absolute after:inset-0">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${b.tipe === "kemasan" ? "bg-emas-50 text-tipis ring-emas/30" : "bg-arus-50 text-arus ring-arus/20"}`}>
                        {b.tipe === "kemasan" ? <Package className="h-4 w-4" aria-hidden /> : <Wheat className="h-4 w-4" aria-hidden />}
                      </span>
                      <span>
                        <span className="block font-semibold text-laut group-hover:text-arus">{b.nama}</span>
                        <span className="text-xs text-teks-2">
                          {b.tipe === "kemasan" ? "Kemasan" : "Bahan baku"} · {satuanLabel[b.satuan_dasar]}
                          {!b.aktif && " · nonaktif"}
                        </span>
                        <span className="mt-0.5 block text-xs tabular text-teks-2 sm:hidden">
                          {b.harga_per_satuan !== null ? `${rupiah(b.harga_per_satuan, { detail: true })}/${b.satuan_dasar}` : "Harga belum dicatat"} · {b.dipakai_produk} produk
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="hidden px-4 py-3 tabular sm:table-cell">
                    {b.harga_per_satuan !== null ? (
                      <>
                        <span className="font-semibold text-laut">{rupiah(b.harga_per_satuan, { detail: true })}</span>
                        <span className="text-teks-2"> / {b.satuan_dasar}</span>
                      </>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-tipis-50 px-2.5 py-0.5 text-xs font-semibold text-tipis">Belum dicatat</span>
                    )}
                  </td>
                  <td className="hidden px-4 py-3 text-teks-2 sm:table-cell">
                    {b.dipakai_produk > 0 ? (
                      <span className="inline-flex items-center rounded-full bg-arus-50 px-2.5 py-0.5 text-xs font-semibold text-arus-700">{b.dipakai_produk} produk</span>
                    ) : (
                      <span className="text-xs">belum dipakai resep</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <ChevronRight className="ml-auto h-4 w-4 text-teks-2/50 transition-transform group-hover:translate-x-0.5 group-hover:text-arus" aria-hidden />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <TambahBahanModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function TambahBahanModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState(emptyBahan);
  const add = useMutation({
    mutationFn: () => {
      const withHarga = form.harga_beli.trim() !== "" || form.jumlah_beli.trim() !== "";
      return api.post<{ data: Bahan }>("/bahan", {
        nama: form.nama,
        tipe: form.tipe,
        satuan_dasar: form.satuan_dasar,
        ...(withHarga
          ? { harga_beli: toNum(form.harga_beli) ?? 0, jumlah_beli: toNum(form.jumlah_beli) ?? 0, satuan_input: form.satuan_input }
          : {}),
      });
    },
    onSuccess: (r) => {
      toast(
        r.data.harga_per_satuan !== null
          ? `${r.data.nama} disimpan: ${rupiah(r.data.harga_per_satuan, { detail: true })} per ${r.data.satuan_dasar}.`
          : `${r.data.nama} disimpan. Catat harga belinya agar bisa dipakai menghitung modal.`,
      );
      qc.invalidateQueries({ queryKey: ["bahan"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setForm(emptyBahan);
      onClose();
    },
  });
  useEffect(() => {
    if (!open) add.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const err = add.error instanceof ApiError ? add.error : null;
  return (
    <Modal open={open} onClose={onClose} title="Tambah bahan atau kemasan" description="Harga beli boleh diisi sekarang atau nanti.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <div className="-mt-6">
          <BahanForm form={form} setForm={setForm} err={err} />
        </div>
        {err && Object.keys(err.errors).length === 0 && <p className="mt-3 text-sm text-rugi">{err.message}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" loading={add.isPending}>
            Simpan
          </Button>
        </div>
      </form>
    </Modal>
  );
}
