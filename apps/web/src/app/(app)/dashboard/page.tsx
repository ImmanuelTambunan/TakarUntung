"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Boxes, CookingPot, Lightbulb, ListChecks, Wallet, Waves } from "lucide-react";
import { api } from "@/lib/api";
import type { InsightResponse, Ringkasan } from "@/lib/types";
import { angka, persen, rupiah, tanggalWaktu } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { Card, EmptyState, ErrorState, PageHeader, SeabedArt, Skeleton, StatusBadge } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { SummaryCards } from "@/components/takar/summary-cards";
import { MarginDepth } from "@/components/takar/margin-depth";
import { ImpactCard } from "@/components/takar/impact-card";
import { DashboardHero } from "@/components/takar/dashboard-hero";
import { MarginBar } from "@/components/takar/margin-bar";
import { ProfitBarChart } from "@/components/takar/charts";

export default function DashboardPage() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<{ data: Ringkasan }>("/dashboard/ringkasan") });
  const ins = useQuery({ queryKey: ["insight", 30], queryFn: () => api.get<{ data: InsightResponse }>("/dashboard/insight?periode=30") });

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
  return (
    <>
      <DashboardHero
        nama={sapa ?? ""}
        counts={d.status}
        total={d.jumlah_produk}
        target={target}
        laba={ins.isLoading ? undefined : (tot?.laba ?? 0)}
        omzet={ins.isLoading ? undefined : (tot?.omzet ?? 0)}
        isOwner
      />

      <div className="mt-6">
        <SummaryCards counts={d.status} />
        {d.status.belum_ada_resep > 0 && (
          <p className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-garis bg-white/60 px-3 py-2 text-sm text-teks-2">
            <ListChecks className="h-4 w-4 shrink-0 text-arus" aria-hidden />
            <span>
              {d.status.belum_ada_resep} produk belum punya resep.{" "}
              <Link href="/produk?status=belum_ada_resep" className="font-semibold text-arus hover:underline">
                Lengkapi resepnya
              </Link>
            </span>
          </p>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-3">
          <Card className="p-4 sm:p-6">
            <SectionTitle
              title="Margin terendah"
              sub={`Diurutkan dari yang paling tipis · garis emas = target ${persen(target, 0)}`}
              href="/produk?urut=margin_asc"
              link="Semua produk"
            />
            <ul className="stagger mt-2 divide-y divide-garis/70">
              {d.margin_terendah.map((p, i) => (
                <li key={p.id}>
                  <Link href={`/produk/${p.id}`} className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-buih sm:gap-4">
                    <span className="hidden w-5 text-center font-display text-sm font-bold text-teks-2/60 sm:block">{i + 1}</span>
                    <MarginDepth margin={p.margin} target={p.target_margin_efektif} status={p.status} size="sm" showLabel={false} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-laut group-hover:text-arus">{p.nama}</span>
                        <span className="font-display font-bold tabular text-laut">{persen(p.margin)}</span>
                      </span>
                      <span className="my-1.5 block">
                        <MarginBar margin={p.margin} target={p.target_margin_efektif} status={p.status} />
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs text-teks-2 tabular">
                          Modal {rupiah(p.hpp)} · jual {rupiah(p.harga_jual)} · laba {rupiah(p.laba_per_unit)}
                        </span>
                        <StatusBadge status={p.status} className="shrink-0" />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-4 sm:p-6">
            <SectionTitle title="Laba kotor per produk" sub="30 hari terakhir, dari penjualan tercatat" href="/penjualan" link="Penjualan" />
            {ins.isLoading ? (
              <Skeleton className="mt-3 h-48" />
            ) : (ins.data?.data.per_produk.length ?? 0) === 0 ? (
              <p className="mt-3 rounded-xl bg-buih px-4 py-6 text-center text-sm text-teks-2">
                Belum ada penjualan.{" "}
                <Link href="/penjualan" className="font-semibold text-arus hover:underline">
                  Catat penjualan pertama
                </Link>{" "}
                untuk melihat produk mana yang paling menghasilkan.
              </p>
            ) : (
              <div className="mt-3">
                <ProfitBarChart rows={ins.data!.data.per_produk} />
              </div>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <InsightPanel data={ins.data?.data} loading={ins.isLoading} />
        </div>
      </div>

      <section className="mt-8" aria-labelledby="dampak-terbaru">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="dampak-terbaru" className="flex items-center gap-2 text-lg font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-arus-50 text-arus">
              <Waves className="h-4 w-4" aria-hidden />
            </span>
            Dampak harga terbaru
          </h2>
          <Link href="/dampak" className="inline-flex items-center gap-1 text-sm font-semibold text-arus hover:underline">
            <span className="hidden sm:inline">Semua dampak</span><span className="sm:hidden">Semua</span> <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
        {d.dampak_terbaru.length === 0 ? (
          <Card className="flex flex-col items-start gap-4 p-5 text-sm text-teks-2 sm:flex-row sm:items-center">
            <SeabedArt className="h-14 w-24 shrink-0" />
            <span className="flex-1">
              <strong className="block text-laut">Belum ada perubahan harga bahan.</strong>
              Saat Anda mencatat harga beli baru, produk yang terdampak dan margin barunya muncul di sini.
            </span>
            <ButtonLink href="/bahan" variant="secondary" size="sm">
              Catat harga baru
            </ButtonLink>
          </Card>
        ) : (
          <div className="flex flex-col gap-4">
            {d.dampak_terbaru.slice(0, 1).map((ev) => (
              <div key={ev.id}>
                <p className="mb-2 text-sm text-teks-2">
                  <strong className="text-laut">{ev.bahan.nama}</strong>{" "}
                  {rupiah(ev.bahan.harga_lama, { detail: true })} → {rupiah(ev.bahan.harga_baru, { detail: true })} per {ev.bahan.satuan_dasar}
                  {ev.bahan.perubahan_persen !== null && ` (${persen(ev.bahan.perubahan_persen, 2, true)})`} · {tanggalWaktu(ev.created_at)}
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  {ev.produk_terdampak.slice(0, 4).map((it) => (
                    <ImpactCard key={it.produk_id} item={it} target={target} compact />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function InsightPanel({ data, loading }: { data?: InsightResponse; loading: boolean }) {
  if (loading) return <Skeleton className="h-64" />;
  if (!data) return null;
  return (
    <>
      <Card className="p-4 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emas-50 text-tipis">
            <Wallet className="h-4 w-4" aria-hidden />
          </span>
          Laba aktual 30 hari
        </h2>
        {data.total.jumlah === 0 ? (
          <p className="mt-2 text-sm text-teks-2">
            Belum ada penjualan tercatat.{" "}
            <Link href="/penjualan" className="font-medium text-arus hover:underline">
              Catat penjualan
            </Link>{" "}
            untuk melihat laba yang benar-benar masuk.
          </p>
        ) : (
          <dl className="mt-3 grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs text-teks-2">Laba kotor</dt>
              <dd className="font-display text-2xl font-bold tabular text-laut">{rupiah(data.total.laba)}</dd>
            </div>
            <div>
              <dt className="text-xs text-teks-2">Terjual</dt>
              <dd className="font-display text-2xl font-bold tabular text-laut">{angka(data.total.jumlah)}</dd>
            </div>
            <div
              className={`col-span-2 flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm ${
                data.total.laba_bersih < 0 ? "bg-rugi-50" : "bg-sehat-50"
              }`}
            >
              <span className="text-teks-2">
                Laba bersih
                <span className="block text-xs">setelah biaya tetap {rupiah(data.total.biaya_tetap_periode)}</span>
              </span>
              <strong className={`whitespace-nowrap font-display text-lg tabular ${data.total.laba_bersih < 0 ? "text-rugi" : "text-sehat"}`}>
                {rupiah(data.total.laba_bersih)}
              </strong>
            </div>
          </dl>
        )}
      </Card>
      <Card className="relative overflow-hidden p-4 sm:p-6">
        <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-emas/15 blur-2xl" aria-hidden />
        <h2 className="relative flex items-center gap-2 text-lg font-bold">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emas text-laut">
            <Lightbulb className="h-4 w-4" aria-hidden />
          </span>
          Insight
        </h2>
        {data.insight.length === 0 ? (
          <p className="mt-2 text-sm text-teks-2">Belum ada pola yang perlu diwaspadai.</p>
        ) : (
          <ul className="stagger relative mt-4 flex flex-col gap-3">
            {data.insight.slice(0, 4).map((i, idx) => (
              <li key={idx} className="relative rounded-xl border border-garis/80 bg-gradient-to-br from-emas-50/60 to-white p-3.5 pl-4">
                <span className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-emas" aria-hidden />
                <p className="text-[11px] font-bold uppercase tracking-wider text-tipis">{i.judul}</p>
                <p className="mt-1 text-sm text-teks">{i.pesan}</p>
                <Link href={`/produk/${i.produk_id}`} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-arus hover:underline">
                  Buka produk <ArrowRight className="h-3 w-3" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function FirstSteps({ langkah }: { langkah: Ringkasan["langkah"] }) {
  const steps = [
    { done: langkah.punya_bahan, title: "Catat bahan dan kemasan", desc: "Isi harga beli seperti di nota belanja.", href: "/bahan?tambah=1", icon: Boxes, cta: "Tambah bahan pertama" },
    { done: langkah.punya_produk, title: "Buat produk", desc: "Nama, hasil per batch, dan harga jual.", href: "/produk?tambah=1", icon: CookingPot, cta: "Tambah produk" },
    { done: langkah.punya_resep, title: "Susun resep", desc: "Takaran tiap bahan, menit kerja, dan overhead.", href: "/produk", icon: ListChecks, cta: "Buka produk" },
  ];
  const next = steps.findIndex((s) => !s.done);
  return (
    <div className="flex flex-col gap-4">
      <EmptyState
        title="Dashboard Anda masih kosong"
        description="Setelah satu produk punya resep, di sini tampil jumlah produk Sehat, Tipis, dan Rugi, lima margin terendah, serta dampak harga terbaru."
        action={<ButtonLink href={steps[next].href} size="lg">{steps[next].cta}</ButtonLink>}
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
      <div className="grid grid-cols-3 gap-3">
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Skeleton className="min-w-0 h-80 lg:col-span-3" />
        <Skeleton className="min-w-0 h-80 lg:col-span-2" />
      </div>
    </div>
  );
}
