"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Boxes, ChevronDown, ChevronRight, CookingPot, Lightbulb, ListChecks, Wallet } from "lucide-react";
import { api } from "@/lib/api";
import type { InsightResponse, Produk, Ringkasan } from "@/lib/types";
import { angka, persen, rupiah, tanggalWaktu } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { ImpactCard } from "@/components/takar/impact-card";
import { DashboardHero } from "@/components/takar/dashboard-hero";
import { ProfitBarChart } from "@/components/takar/charts";

export default function DashboardPage() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get<{ data: Ringkasan }>("/dashboard/ringkasan"),
  });
  const ins = useQuery({
    queryKey: ["insight", 30],
    queryFn: () => api.get<{ data: InsightResponse }>("/dashboard/insight?periode=30"),
  });

  if (q.isLoading) return <DashboardSkeleton />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data!.data;
  const sapa = user?.nama.split(" ")[0];

  // ALT-1: pengguna baru tanpa produk berhitung -> keadaan kosong dengan langkah berikutnya
  if (!d.langkah.punya_resep) {
    return (
      <>
        <PageHeader title={`Halo, ${sapa}`} description="Tiga langkah lagi sampai Anda tahu laba sebenarnya per produk." />
        <FirstSteps langkah={d.langkah} />
      </>
    );
  }

  const target = d.usaha.target_margin;
  const tot = ins.data?.data.total;
  const perluDicek = d.margin_terendah.filter((p) => p.status === "rugi" || p.status === "tipis");
  const saran = ins.data?.data.insight[0];
  return (
    <>
      <DashboardHero
        nama={sapa ?? ""}
        counts={d.status}
        laba={ins.isLoading ? undefined : (tot?.laba ?? 0)}
        omzet={ins.isLoading ? undefined : (tot?.omzet ?? 0)}
      />

      {d.status.belum_ada_resep > 0 && (
        <p className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-garis bg-permukaan/60 px-3 py-2 text-sm text-teks-2">
          <ListChecks className="h-4 w-4 shrink-0 text-arus" aria-hidden />
          <span>
            {d.status.belum_ada_resep} produk belum punya resep, jadi modalnya belum dihitung.{" "}
            <Link href="/produk?status=belum_ada_resep" className="font-semibold text-arus hover:underline">
              Lengkapi
            </Link>
          </span>
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="p-4 sm:p-6 lg:col-span-3">
          <SectionTitle
            title={perluDicek.length ? "Perlu dicek" : "Produk dengan untung paling kecil"}
            sub={perluDicek.length ? "Produk yang untungnya di bawah target atau rugi" : "Semua sudah sesuai target. Ini yang paling dekat ke batas."}
            href="/produk?urut=margin_asc"
            link="Semua produk"
          />
          <ul className="stagger mt-2 divide-y divide-garis/70">
            {(perluDicek.length ? perluDicek : d.margin_terendah.slice(0, 3)).map((p) => (
              <li key={p.id}>
                <Link href={`/produk/${p.id}`} className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-buih">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-laut group-hover:text-arus">{p.nama}</span>
                      <StatusBadge status={p.status} className="shrink-0" />
                    </span>
                    <span className="mt-0.5 block text-sm text-teks-2">{kalimatProduk(p)}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-teks-2/60 group-hover:text-arus" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Card className="relative overflow-hidden p-4 sm:p-6">
            <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-emas/15 blur-2xl" aria-hidden />
            <h2 className="relative flex items-center gap-2 text-lg font-bold">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emas text-dasar">
                <Lightbulb className="h-4 w-4" aria-hidden />
              </span>
              Saran untuk Anda
            </h2>
            {ins.isLoading ? (
              <Skeleton className="mt-3 h-16" />
            ) : saran ? (
              <div className="relative mt-3">
                <p className="text-sm font-semibold text-laut">{saran.judul}</p>
                <p className="mt-1 text-sm text-teks">{saran.pesan}</p>
                <Link href={`/produk/${saran.produk_id}`} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-arus hover:underline">
                  Buka produk <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </div>
            ) : (tot?.jumlah ?? 0) === 0 ? (
              <p className="relative mt-2 text-sm text-teks-2">
                Catat penjualan beberapa hari, nanti TakarUntung memberi tahu produk mana yang paling menguntungkan.{" "}
                <Link href="/penjualan" className="font-semibold text-arus hover:underline">
                  Catat jualan
                </Link>
              </p>
            ) : (
              <p className="relative mt-2 text-sm text-teks-2">Belum ada yang perlu diwaspadai. Usaha Anda berjalan baik.</p>
            )}
          </Card>
        </div>
      </div>

      <details className="group mt-6">
        <summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-garis bg-permukaan/70 px-4 py-3 text-sm font-semibold text-arus hover:bg-buih [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Tampilkan rincian</span>
          <span className="hidden group-open:inline">Sembunyikan rincian</span>
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          <Card className="min-w-0 p-4 sm:p-6 lg:col-span-3">
            <SectionTitle title="Untung per produk" sub="30 hari terakhir, dari penjualan tercatat" href="/penjualan" link="Penjualan" />
            {ins.isLoading ? (
              <Skeleton className="mt-3 h-48" />
            ) : (ins.data?.data.per_produk.length ?? 0) === 0 ? (
              <p className="mt-3 rounded-xl bg-buih px-4 py-6 text-center text-sm text-teks-2">Belum ada penjualan tercatat.</p>
            ) : (
              <div className="mt-3">
                <ProfitBarChart rows={ins.data!.data.per_produk} />
              </div>
            )}
          </Card>
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
            <LabaBersih data={ins.data?.data} />
            <DampakSingkat d={d} target={target} />
          </div>
        </div>
      </details>
    </>
  );
}

/** Kalimat sederhana untuk satu produk, tanpa istilah teknis. */
function kalimatProduk(p: Produk) {
  if (p.laba_per_unit === null || p.margin === null) return "Resep belum lengkap.";
  if (p.laba_per_unit < 0) return `Rugi ${rupiah(-p.laba_per_unit)} setiap 1 terjual. Modal ${rupiah(p.hpp)}, dijual ${rupiah(p.harga_jual)}.`;
  const t = `Untung ${rupiah(p.laba_per_unit)} per terjual (${persen(p.margin, 0)})`;
  return p.status === "tipis" ? `${t}, target Anda ${persen(p.target_margin_efektif, 0)}.` : `${t}.`;
}

function LabaBersih({ data }: { data?: InsightResponse }) {
  if (!data || data.total.jumlah === 0) return null;
  const minus = data.total.laba_bersih < 0;
  return (
    <Card className="p-4 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emas-50 text-tipis">
          <Wallet className="h-4 w-4" aria-hidden />
        </span>
        Untung bersih 30 hari
      </h2>
      <p className={`mt-2 font-display text-2xl font-bold tabular ${minus ? "text-rugi" : "text-sehat"}`}>{rupiah(data.total.laba_bersih)}</p>
      <p className="mt-1 text-sm text-teks-2">
        Dari {angka(data.total.jumlah)} produk terjual, untung {rupiah(data.total.laba)}, dikurangi biaya tetap (sewa, gaji, dll.){" "}
        {rupiah(data.total.biaya_tetap_periode)}.
      </p>
    </Card>
  );
}

function DampakSingkat({ d, target }: { d: Ringkasan; target: number }) {
  const ev = d.dampak_terbaru[0];
  return (
    <Card className="p-4 sm:p-6">
      <SectionTitle title="Harga bahan terbaru" href="/dampak" link="Semua" />
      {!ev ? (
        <p className="mt-2 text-sm text-teks-2">Belum ada perubahan harga. Saat harga bahan naik, produk yang terkena muncul di sini.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-teks-2">
            <strong className="text-laut">{ev.bahan.nama}</strong> {rupiah(ev.bahan.harga_lama, { detail: true })} →{" "}
            {rupiah(ev.bahan.harga_baru, { detail: true })} per {ev.bahan.satuan_dasar} · {tanggalWaktu(ev.created_at)}
          </p>
          <div className="mt-3 flex flex-col gap-3">
            {ev.produk_terdampak.slice(0, 2).map((it) => (
              <ImpactCard key={it.produk_id} item={it} target={target} compact />
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

function FirstSteps({ langkah }: { langkah: Ringkasan["langkah"] }) {
  const steps = [
    {
      done: langkah.punya_bahan,
      title: "Catat bahan dan kemasan",
      desc: "Isi harga beli seperti di nota belanja.",
      href: "/bahan?tambah=1",
      icon: Boxes,
      cta: "Tambah bahan pertama",
    },
    {
      done: langkah.punya_produk,
      title: "Buat produk",
      desc: "Nama, hasil per batch, dan harga jual.",
      href: "/produk?tambah=1",
      icon: CookingPot,
      cta: "Tambah produk",
    },
    {
      done: langkah.punya_resep,
      title: "Susun resep",
      desc: "Takaran tiap bahan, menit kerja, dan overhead.",
      href: "/produk",
      icon: ListChecks,
      cta: "Buka produk",
    },
  ];
  const next = steps.findIndex((s) => !s.done);
  return (
    <div className="flex flex-col gap-4">
      <EmptyState
        title="Dashboard Anda masih kosong"
        description="Setelah satu produk punya resep, di sini tampil jumlah produk Sehat, Tipis, dan Rugi, produk yang perlu dicek, serta saran untuk usaha Anda."
        action={
          <ButtonLink href={steps[next].href} size="lg">
            {steps[next].cta}
          </ButtonLink>
        }
      />
      <ol className="grid gap-3 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className={`card flex gap-3 p-4 ${i === next ? "border-arus ring-4 ring-arus/10" : ""} ${s.done ? "opacity-80" : ""}`}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${s.done ? "bg-sehat-50 text-sehat" : "bg-arus-50 text-arus"}`}>
              <s.icon className="h-5 w-5" aria-hidden />
            </span>
            <span>
              <span className="block font-medium text-laut">
                {i + 1}. {s.title} {s.done && <span className="text-xs font-normal text-sehat">· selesai</span>}
              </span>
              <span className="text-sm text-teks-2">{s.desc}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function SectionTitle({ title, sub, href, link }: { title: string; sub?: string; href: string; link: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-lg font-bold">{title}</h2>
        {sub && <p className="text-xs text-teks-2">{sub}</p>}
      </div>
      <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-arus hover:underline">
        {link} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
      </Link>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Memuat dashboard">
      <Skeleton className="mb-6 h-56 rounded-3xl" />
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Skeleton className="min-w-0 h-80 lg:col-span-3" />
        <Skeleton className="min-w-0 h-80 lg:col-span-2" />
      </div>
    </div>
  );
}
