"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Boxes, CookingPot, Lightbulb, ListChecks, Waves } from "lucide-react";
import { api } from "@/lib/api";
import type { InsightResponse, Ringkasan } from "@/lib/types";
import { angka, persen, rupiah, tanggalWaktu } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { SummaryCards } from "@/components/takar/summary-cards";
import { MarginDepth } from "@/components/takar/margin-depth";
import { ImpactCard } from "@/components/takar/impact-card";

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
  return (
    <>
      <PageHeader
        title="Kesehatan margin"
        description={`${d.jumlah_produk} produk aktif · target margin ${persen(target, 0)}`}
        actions={<ButtonLink href="/bahan" variant="secondary">Catat harga bahan</ButtonLink>}
      />
      <SummaryCards counts={d.status} />
      {d.status.belum_ada_resep > 0 && (
        <p className="mt-3 text-sm text-teks-2">
          {d.status.belum_ada_resep} produk belum punya resep.{" "}
          <Link href="/produk?status=belum_ada_resep" className="font-medium text-arus hover:underline">
            Lengkapi resepnya
          </Link>
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="min-w-0 p-4 sm:p-5 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">5 margin terendah</h2>
            <Link href="/produk?urut=margin_asc" className="text-sm font-medium text-arus hover:underline">
              Semua produk
            </Link>
          </div>
          <ul className="divide-y divide-garis">
            {d.margin_terendah.map((p) => (
              <li key={p.id}>
                <Link href={`/produk/${p.id}`} className="flex items-center gap-4 py-3 hover:bg-buih/60 sm:px-2">
                  <MarginDepth margin={p.margin} target={p.target_margin_efektif} status={p.status} size="sm" showLabel={false} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-laut">{p.nama}</span>
                    <span className="text-xs text-teks-2 tabular">
                      Modal {rupiah(p.hpp)} · jual {rupiah(p.harga_jual)} · laba {rupiah(p.laba_per_unit)}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className="font-semibold tabular text-laut">{persen(p.margin)}</span>
                    <StatusBadge status={p.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <div className="min-w-0 flex flex-col gap-6 lg:col-span-2">
          <InsightPanel data={ins.data?.data} loading={ins.isLoading} />
        </div>
      </div>

      <section className="mt-8" aria-labelledby="dampak-terbaru">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="dampak-terbaru" className="text-lg font-semibold">
            Dampak harga terbaru
          </h2>
          <Link href="/dampak" className="text-sm font-medium text-arus hover:underline">
            Semua dampak
          </Link>
        </div>
        {d.dampak_terbaru.length === 0 ? (
          <Card className="flex items-center gap-4 p-5 text-sm text-teks-2">
            <Waves className="h-6 w-6 text-arus" aria-hidden />
            Belum ada perubahan harga bahan. Saat Anda mencatat harga beli baru, produk yang terdampak muncul di sini.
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
      <Card className="p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Laba aktual 30 hari</h2>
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
            <div className="col-span-2 rounded-lg bg-buih px-3 py-2 text-sm">
              Setelah biaya tetap {rupiah(data.total.biaya_tetap_periode)}:{" "}
              <strong className={`tabular ${data.total.laba_bersih < 0 ? "text-rugi" : "text-sehat"}`}>{rupiah(data.total.laba_bersih)}</strong>
            </div>
          </dl>
        )}
      </Card>
      <Card className="p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Lightbulb className="h-5 w-5 text-emas" aria-hidden /> Insight
        </h2>
        {data.insight.length === 0 ? (
          <p className="mt-2 text-sm text-teks-2">Belum ada pola yang perlu diwaspadai.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {data.insight.slice(0, 4).map((i, idx) => (
              <li key={idx} className="rounded-lg border border-garis p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-teks-2">{i.judul}</p>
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
          <li key={s.title} className={`card flex gap-3 p-4 ${i === next ? "border-arus ring-1 ring-arus/30" : ""}`}>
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

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Memuat dashboard">
      <Skeleton className="mb-6 h-10 w-64" />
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
