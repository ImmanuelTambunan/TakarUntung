"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Ban, Building2, PackageCheck, Search, Store, Undo2, Users, Waves } from "lucide-react";
import { api, qs } from "@/lib/api";
import type { AdminRingkasan, AdminUsaha, Paged, Status } from "@/lib/types";
import { angka, statusLabel, tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { EmptyState, ErrorState, ListSkeleton, PageHeader, Skeleton } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useDebounced } from "@/lib/hooks";

const JENIS: Record<string, string> = {
  camilan: "Camilan",
  kue: "Kue dan roti",
  minuman: "Minuman",
  makanan_berat: "Makanan berat",
  katering: "Katering",
  lainnya: "Lainnya",
};

const STATUS_URUT: Status[] = ["sehat", "tipis", "rugi", "belum_ada_resep"];
const STATUS_WARNA: Record<Status, string> = { sehat: "bg-sehat", tipis: "bg-tipis", rugi: "bg-rugi", belum_ada_resep: "bg-laut/15" };

/** ADM-01: statistik platform dan pengelolaan usaha. Tidak menampilkan HPP, harga, atau resep usaha. */
export default function AdminPage() {
  const rk = useQuery({ queryKey: ["admin", "ringkasan"], queryFn: () => api.get<{ data: AdminRingkasan }>("/admin/ringkasan") });
  const d = rk.data?.data;

  return (
    <>
      <PageHeader
        eyebrow="Pengelola platform"
        title="Ringkasan TakarUntung"
        description="Angka agregat semua UMKM pengguna. Data biaya, resep, dan penjualan tiap usaha tetap privat dan tidak ditampilkan di sini."
      />
      {rk.error ? (
        <ErrorState error={rk.error} onRetry={() => rk.refetch()} />
      ) : !d ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <>
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Stat icon={Building2} label="Usaha terdaftar" value={d.usaha_total} note={`+${d.usaha_baru_30_hari} dalam 30 hari`} />
            <Stat icon={Activity} label="Aktif 7 hari terakhir" value={d.usaha_aktif_7_hari} note={`${pct(d.usaha_aktif_7_hari, d.usaha_total)} dari semua usaha`} />
            <Stat icon={Users} label="Pengguna" value={d.pengguna.pemilik + d.pengguna.staf} note={`${d.pengguna.pemilik} pemilik · ${d.pengguna.staf} staf`} />
            <Stat icon={Store} label="Katalog online aktif" value={d.katalog_aktif} note={`${d.template_aktif} template resep aktif`} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            <section className="card p-5 lg:col-span-3" aria-labelledby="kesehatan">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="kesehatan" className="font-display text-lg font-semibold text-laut">
                    Kesehatan margin seluruh UMKM
                  </h2>
                  <p className="text-sm text-teks-2">{angka(d.produk_aktif)} produk aktif dipantau</p>
                </div>
                <PackageCheck className="h-5 w-5 text-arus" aria-hidden />
              </div>
              <div className="mt-5 flex h-4 overflow-hidden rounded-full bg-laut/5" role="img" aria-label={STATUS_URUT.map((s) => `${statusLabel[s]} ${d.status_margin[s]}`).join(", ")}>
                {STATUS_URUT.map((s) =>
                  d.status_margin[s] > 0 ? (
                    <span key={s} className={`${STATUS_WARNA[s]} animate-grow-x origin-left`} style={{ width: `${(d.status_margin[s] / Math.max(1, d.produk_aktif)) * 100}%` }} />
                  ) : null,
                )}
              </div>
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {STATUS_URUT.map((s) => (
                  <li key={s}>
                    <span className="flex items-center gap-1.5 text-xs text-teks-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${STATUS_WARNA[s]}`} aria-hidden /> {statusLabel[s]}
                    </span>
                    <span className="font-display text-xl font-bold tabular text-laut">{d.status_margin[s]}</span>
                    <span className="ml-1 text-xs text-teks-2">{pct(d.status_margin[s], d.produk_aktif)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 flex items-center gap-2 rounded-xl bg-buih px-3 py-2 text-sm text-teks-2">
                <Waves className="h-4 w-4 shrink-0 text-arus" aria-hidden />
                {angka(d.perubahan_harga_30_hari)} perubahan harga bahan dan {angka(d.penjualan_30_hari)} catatan penjualan dalam 30 hari terakhir.
              </p>
            </section>

            <section className="card p-5 lg:col-span-2" aria-labelledby="jenis">
              <h2 id="jenis" className="font-display text-lg font-semibold text-laut">
                Jenis usaha
              </h2>
              <ul className="mt-4 flex flex-col gap-3">
                {Object.entries(d.jenis_usaha)
                  .sort((a, b) => b[1] - a[1])
                  .map(([k, n]) => (
                    <li key={k}>
                      <div className="flex justify-between text-sm">
                        <span className="text-laut">{JENIS[k] ?? k}</span>
                        <span className="tabular font-semibold text-laut">{n}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-laut/5">
                        <div className="h-2 origin-left rounded-full bg-arus animate-grow-x" style={{ width: `${(n / Math.max(1, d.usaha_total)) * 100}%` }} />
                      </div>
                    </li>
                  ))}
              </ul>
            </section>
          </div>
        </>
      )}

      <DaftarUsaha ditangguhkan={d?.usaha_ditangguhkan ?? 0} />
    </>
  );
}

function pct(n: number, total: number) {
  if (!total) return "0%";
  return `${Math.round((n / total) * 100)}%`;
}

function Stat({ icon: Icon, label, value, note }: { icon: React.ElementType; label: string; value: number; note: string }) {
  return (
    <div className="card p-5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-arus-50 text-arus" aria-hidden>
        <Icon className="h-4.5 w-4.5" />
      </span>
      <p className="mt-3 text-sm text-teks-2">{label}</p>
      <p className="font-display text-3xl font-bold tabular text-laut">{angka(value)}</p>
      <p className="mt-0.5 text-xs text-teks-2">{note}</p>
    </div>
  );
}

type Filter = "" | "aktif" | "ditangguhkan";

function DaftarUsaha({ ditangguhkan }: { ditangguhkan: number }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Filter>("");
  const [konfirmasi, setKonfirmasi] = useState<AdminUsaha | null>(null);
  const search = useDebounced(q, 300);
  const qc = useQueryClient();
  const toast = useToast();
  const list = useQuery({
    queryKey: ["admin", "usaha", search, status],
    queryFn: () => api.get<Paged<AdminUsaha>>(`/admin/usaha${qs({ q: search, status, per_page: 50 })}`),
  });
  const ubah = useMutation({
    mutationFn: (u: AdminUsaha) => api.patch(`/admin/usaha/${u.id}`, { ditangguhkan: !u.ditangguhkan_pada }),
    onSuccess: (_, u) => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast(u.ditangguhkan_pada ? `${u.nama} dibuka kembali.` : `${u.nama} ditangguhkan; semua penggunanya dikeluarkan.`);
      setKonfirmasi(null);
    },
  });
  const items = list.data?.data ?? [];

  return (
    <section className="mt-8" aria-labelledby="daftar-usaha">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="daftar-usaha" className="font-display text-xl font-bold text-laut">
            Usaha terdaftar
          </h2>
          <p className="text-sm text-teks-2">Tangguhkan usaha yang melanggar ketentuan; datanya tetap utuh dan bisa dibuka kembali.</p>
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-teks-2" aria-hidden />
          <Input className="pl-9" placeholder="Cari usaha, kota, atau pemilik" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari usaha" />
        </div>
      </div>
      <div className="mb-4">
        <Tabs
          label="Filter status usaha"
          value={status}
          onChange={setStatus}
          tabs={[
            { value: "", label: "Semua" },
            { value: "aktif", label: "Aktif" },
            { value: "ditangguhkan", label: `Ditangguhkan (${ditangguhkan})` },
          ]}
        />
      </div>
      {list.isLoading ? (
        <ListSkeleton />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="Tidak ada usaha yang cocok" description="Coba kata kunci lain atau ubah filter." />
      ) : (
        <ul className="stagger grid gap-3">
          {items.map((u) => (
            <li key={u.id} className={`card flex flex-col gap-3 p-4 sm:flex-row sm:items-center ${u.ditangguhkan_pada ? "border-rugi/30 bg-rugi-50/30" : ""}`}>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-semibold text-laut">{u.nama}</span>
                  {u.ditangguhkan_pada && <span className="rounded-full bg-rugi-50 px-2 py-0.5 text-[11px] font-semibold text-rugi">Ditangguhkan</span>}
                  {u.katalog_aktif && <span className="rounded-full bg-arus-50 px-2 py-0.5 text-[11px] font-semibold text-arus-700">Katalog aktif</span>}
                </p>
                <p className="mt-0.5 truncate text-sm text-teks-2">
                  {JENIS[u.jenis] ?? u.jenis}
                  {u.kota && ` · ${u.kota}`} · {u.pemilik.nama ?? "–"} ({u.pemilik.email ?? "–"})
                </p>
                <p className="mt-1 text-xs text-teks-2">
                  {u.jumlah_produk} produk
                  {u.produk_rugi > 0 && <span className="font-semibold text-rugi"> · {u.produk_rugi} rugi</span>} · {u.jumlah_staf} staf · daftar {tanggal(u.created_at)} · aktif terakhir{" "}
                  {u.terakhir_aktif ? tanggal(u.terakhir_aktif) : "belum pernah"}
                </p>
              </div>
              <Button variant={u.ditangguhkan_pada ? "secondary" : "ghost"} size="sm" onClick={() => setKonfirmasi(u)} className={u.ditangguhkan_pada ? "" : "text-rugi hover:bg-rugi-50 hover:text-rugi"}>
                {u.ditangguhkan_pada ? (
                  <>
                    <Undo2 className="h-4 w-4" aria-hidden /> Buka kembali
                  </>
                ) : (
                  <>
                    <Ban className="h-4 w-4" aria-hidden /> Tangguhkan
                  </>
                )}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={!!konfirmasi}
        onClose={() => setKonfirmasi(null)}
        title={konfirmasi?.ditangguhkan_pada ? `Buka kembali ${konfirmasi?.nama}?` : `Tangguhkan ${konfirmasi?.nama}?`}
      >
        <p className="text-sm text-teks-2">
          {konfirmasi?.ditangguhkan_pada
            ? "Pemilik dan staf usaha ini bisa masuk dan memakai TakarUntung lagi."
            : "Pemilik dan staf langsung dikeluarkan dan tidak bisa masuk sampai dibuka kembali. Katalog publiknya juga tidak bisa dibuka. Data usaha tidak dihapus."}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setKonfirmasi(null)}>
            Batal
          </Button>
          <Button variant={konfirmasi?.ditangguhkan_pada ? "primary" : "danger"} loading={ubah.isPending} onClick={() => konfirmasi && ubah.mutate(konfirmasi)}>
            {konfirmasi?.ditangguhkan_pada ? "Buka kembali" : "Tangguhkan"}
          </Button>
        </div>
      </Modal>
    </section>
  );
}
