"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronRight, LayoutTemplate, Plus, Search } from "lucide-react";
import { api, ApiError, qs } from "@/lib/api";
import type { Paged, Produk, Status } from "@/lib/types";
import { rupiah } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { useDebounced } from "@/lib/hooks";
import { Button } from "@/components/ui/button";
import { Input, Select, toNum } from "@/components/ui/field";
import { EmptyState, ErrorState, ListSkeleton, PageHeader, StatusBadge } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { Modal } from "@/components/ui/modal";
import { MarginDepth } from "@/components/takar/margin-depth";
import { ProdukFields, type ProdukFormState } from "@/components/takar/forms";
import { TemplatePicker } from "@/components/takar/template-picker";

type Filter = "" | Status;

export default function ProdukPage() {
  return (
    <Suspense>
      <ProdukList />
    </Suspense>
  );
}

function ProdukList() {
  const params = useSearchParams();
  const router = useRouter();
  const { isOwner } = useAuth();
  const [status, setStatus] = useState<Filter>((params.get("status") as Filter) || "");
  const [urut, setUrut] = useState(params.get("urut") || "");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(params.get("tambah") === "1");
  const [tpl, setTpl] = useState(false);
  const search = useDebounced(q, 300);

  const all = useQuery({ queryKey: ["produk", "count"], queryFn: () => api.get<Paged<Produk>>("/produk?per_page=100&aktif=1") });
  const list = useQuery({
    queryKey: ["produk", status, urut, search],
    queryFn: () => api.get<Paged<Produk>>(`/produk${qs({ status, urut, q: search, per_page: 100 })}`),
  });
  const counts = (all.data?.data ?? []).reduce<Record<string, number>>((acc, p) => ((acc[p.status] = (acc[p.status] ?? 0) + 1), acc), {});
  const items = list.data?.data ?? [];

  const changeStatus = (s: Filter) => {
    setStatus(s);
    router.replace(`/produk${qs({ status: s, urut })}`, { scroll: false });
  };

  return (
    <>
      <PageHeader
        eyebrow="Katalog produk"
        title="Produk"
        description={isOwner ? "Modal dan untung tiap produk dihitung otomatis dari resepnya." : "Daftar produk yang tersedia untuk dicatat penjualannya."}
        actions={
          isOwner && (
            <>
              <Button onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden /> Tambah produk
              </Button>
            </>
          )
        }
      />
      <div className="mb-4 flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          label="Filter status"
          value={status}
          onChange={changeStatus}
          tabs={[
            { value: "", label: "Semua" },
            { value: "sehat", label: "Sehat", count: counts.sehat ?? 0 },
            { value: "tipis", label: "Tipis", count: counts.tipis ?? 0 },
            { value: "rugi", label: "Rugi", count: counts.rugi ?? 0 },
            { value: "belum_ada_resep", label: "Belum lengkap", count: counts.belum_ada_resep ?? 0 },
          ]}
        />
        <div className="flex min-w-0 gap-2">
          <div className="relative min-w-0 flex-1 lg:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-teks-2" aria-hidden />
            <Input className="pl-9" placeholder="Cari produk" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari produk" />
          </div>
          <div className="w-36 shrink-0 sm:w-44">
            <Select className="text-sm" value={urut} onChange={(e) => setUrut(e.target.value)} aria-label="Urutkan">
              <option value="">Nama A-Z</option>
              <option value="margin_asc">Untung terkecil</option>
              <option value="margin_desc">Untung terbesar</option>
              <option value="terbaru">Terbaru</option>
            </Select>
          </div>
        </div>
      </div>

      {list.isLoading ? (
        <ListSkeleton />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title={status || search ? "Tidak ada produk yang cocok" : "Belum ada produk"}
          description={status || search ? "Coba filter lain." : "Buat produk pertama, lalu susun resepnya untuk melihat modal per unit."}
          action={isOwner && !status && !search && <Button onClick={() => setOpen(true)}>Tambah produk pertama</Button>}
        />
      ) : (
        <ul className="stagger grid gap-3 md:grid-cols-2 sm:gap-4">
          {items.map((p) => (
            <li key={p.id} className="min-w-0">
              <ProdukCard p={p} linked={isOwner} />
            </li>
          ))}
        </ul>
      )}
      {isOwner && (
        <TambahProdukModal
          open={open}
          onClose={() => setOpen(false)}
          onTemplate={() => {
            setOpen(false);
            setTpl(true);
          }}
        />
      )}
      {isOwner && <TemplatePicker open={tpl} onClose={() => setTpl(false)} />}
    </>
  );
}

const accent: Record<Produk["status"], string> = {
  sehat: "before:bg-sehat",
  tipis: "before:bg-emas",
  rugi: "before:bg-rugi",
  belum_ada_resep: "before:bg-garis",
};

function ProdukCard({ p, linked }: { p: Produk; linked: boolean }) {
  const rugi = p.laba_per_unit !== null && p.laba_per_unit < 0;
  const body = (
    <div
      className={`card relative flex h-full items-center gap-4 overflow-hidden p-4 pl-5 before:absolute before:inset-y-0 before:left-0 before:w-1 ${accent[p.status]} ${
        linked ? "card-hover" : ""
      } ${p.aktif ? "" : "opacity-60"}`}
    >
      <MarginDepth margin={p.margin} target={p.target_margin_efektif} status={p.status} labelClassName="hidden sm:flex" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h2 className="truncate font-display text-base font-bold text-laut">{p.nama}</h2>
          <StatusBadge status={p.status} className="shrink-0" />
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <div className="min-w-0 rounded-lg bg-buih px-2 py-1.5">
            <dt className="text-[11px] text-teks-2">Harga jual</dt>
            <dd className="truncate tabular font-semibold text-laut">{rupiah(p.harga_jual)}</dd>
          </div>
          <div className="min-w-0 rounded-lg bg-buih px-2 py-1.5">
            <dt className="text-[11px] text-teks-2">Modal</dt>
            <dd className="truncate tabular font-semibold text-laut">{rupiah(p.hpp)}</dd>
          </div>
          <div className={`min-w-0 rounded-lg px-2 py-1.5 ${rugi ? "bg-rugi-50" : "bg-arus-50"}`}>
            <dt className="text-[11px] text-teks-2">Untung</dt>
            <dd className={`truncate tabular font-bold ${rugi ? "text-rugi" : "text-arus-700"}`}>{rupiah(p.laba_per_unit)}</dd>
          </div>
        </dl>
        {!p.aktif && <p className="mt-1 text-xs text-teks-2">Nonaktif</p>}
      </div>
      {linked && <ChevronRight className="hidden h-5 w-5 shrink-0 text-teks-2/40 sm:block" aria-hidden />}
    </div>
  );
  return linked ? (
    <Link href={`/produk/${p.id}`} className="block h-full rounded-2xl">
      {body}
    </Link>
  ) : (
    body
  );
}

function TambahProdukModal({ open, onClose, onTemplate }: { open: boolean; onClose: () => void; onTemplate: () => void }) {
  const router = useRouter();
  const [form, setForm] = useState<ProdukFormState>({ nama: "", unit_per_batch: "", harga_jual: "", biaya_platform_persen: "0" });
  const add = useMutation({
    mutationFn: () =>
      api.post<{ data: Produk }>("/produk", {
        nama: form.nama,
        unit_per_batch: toNum(form.unit_per_batch),
        harga_jual: toNum(form.harga_jual),
        biaya_platform_persen: toNum(form.biaya_platform_persen) ?? 0,
      }),
    onSuccess: (r) => router.push(`/produk/${r.data.id}?baru=1`),
  });
  const err = add.error instanceof ApiError ? add.error : null;
  return (
    <Modal open={open} onClose={onClose} title="Tambah produk" description="Setelah disimpan, Anda langsung menyusun resepnya.">
      <button
        type="button"
        onClick={onTemplate}
        className="mb-4 flex w-full items-center gap-3 rounded-xl border border-dashed border-arus/50 bg-arus-50/50 px-3 py-2.5 text-left text-sm hover:bg-arus-50"
      >
        <LayoutTemplate className="h-5 w-5 shrink-0 text-arus" aria-hidden />
        <span>
          <span className="block font-semibold text-laut">Bingung mulai dari mana? Pakai contoh resep</span>
          <span className="text-xs text-teks-2">Pilih contoh yang mirip produk Anda, lalu sesuaikan.</span>
        </span>
      </button>
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <ProdukFields form={form} setForm={setForm} err={err} />
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" loading={add.isPending}>
            Simpan dan susun resep
          </Button>
        </div>
      </form>
    </Modal>
  );
}
