"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Download, FileSpreadsheet, RefreshCw, Upload, Waves } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { AksiImpor, HasilImpor } from "@/lib/types";
import { rupiah } from "@/lib/format";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";

const aksiInfo: Record<AksiImpor, { label: string; cls: string }> = {
  baru: { label: "Baru", cls: "bg-sehat-50 text-sehat" },
  perbarui_harga: { label: "Harga baru", cls: "bg-arus-50 text-arus-700" },
  lewati: { label: "Dilewati", cls: "bg-laut/5 text-teks-2" },
  galat: { label: "Perlu diperbaiki", cls: "bg-rugi-50 text-rugi" },
};

const KOLOM = [
  { nama: "nama", wajib: true, isi: "Nama bahan, mis. Gula pasir" },
  { nama: "tipe", wajib: false, isi: "bahan atau kemasan (kosong = bahan)" },
  { nama: "satuan", wajib: true, isi: "Satuan beli: g, kg, ml, liter, pcs, lusin" },
  { nama: "jumlah_beli", wajib: false, isi: "Isi kemasan yang dibeli, mis. 2" },
  { nama: "harga_beli", wajib: false, isi: "Harga total, mis. 36000 atau 36.000" },
];

/** IMP-01: impor bahan dari CSV dengan pratinjau sebelum disimpan. */
export default function ImporBahanPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [berkas, setBerkas] = useState<{ nama: string; isi: string } | null>(null);
  const [drag, setDrag] = useState(false);

  const pratinjau = useMutation({
    mutationFn: (isi: string) => api.post<{ data: HasilImpor }>("/bahan/impor", { csv: isi }),
  });
  const simpan = useMutation({
    mutationFn: (isi: string) => api.post<{ data: HasilImpor }>("/bahan/impor", { csv: isi, simpan: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bahan"] });
      qc.invalidateQueries({ queryKey: ["produk"] });
      qc.invalidateQueries({ queryKey: ["dampak"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["notifikasi"] });
      toast("Bahan dari CSV tersimpan.");
    },
  });

  const baca = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 200 * 1024) {
      toast("Ukuran berkas maksimal 200 KB.", "error");
      return;
    }
    const isi = await f.text();
    setBerkas({ nama: f.name, isi });
    simpan.reset();
    pratinjau.mutate(isi);
  };

  const hasil = simpan.data?.data ?? pratinjau.data?.data;
  const r = hasil?.ringkasan;
  const bisaSimpan = !!r && r.galat === 0 && r.baru + r.perbarui_harga > 0 && !simpan.isSuccess;
  const galatBerkas = pratinjau.error instanceof ApiError ? pratinjau.error.field("csv") ?? pratinjau.error.message : null;

  return (
    <>
      <Link href="/bahan" className="mb-3 inline-flex items-center gap-1 text-sm text-teks-2 hover:text-arus">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Bahan
      </Link>
      <PageHeader
        eyebrow="Bahan & kemasan"
        title="Impor bahan dari CSV"
        description="Pindahkan daftar belanja dari Excel atau Google Sheets sekaligus. Periksa pratinjaunya dulu; tidak ada yang tersimpan sebelum Anda menekan Simpan."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-5 lg:col-span-2" aria-labelledby="langkah-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-arus">Langkah 1</p>
          <h2 id="langkah-1" className="mt-1 font-display text-lg font-semibold text-laut">
            Siapkan berkas
          </h2>
          <p className="mt-1 text-sm text-teks-2">Baris pertama berisi judul kolom. Urutan kolom bebas.</p>
          <ul className="mt-4 divide-y divide-garis rounded-xl border border-garis text-sm">
            {KOLOM.map((k) => (
              <li key={k.nama} className="flex gap-3 px-3 py-2.5">
                <code className="w-24 shrink-0 font-semibold text-laut">{k.nama}</code>
                <span className="text-teks-2">
                  {k.isi}
                  {k.wajib && <span className="ml-1 text-xs font-semibold text-rugi">wajib</span>}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-teks-2">
            Bahan yang namanya sudah ada tidak dibuat ulang. Bila harganya berbeda, harga baru dicatat dan produk pemakainya ikut
            dihitung ulang, sama seperti mencatat harga manual. Isi jumlah dan harga bersamaan, atau kosongkan keduanya.
          </p>
          <a href="/contoh-impor-bahan.csv" download className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-arus hover:underline">
            <Download className="h-4 w-4" aria-hidden /> Unduh contoh CSV
          </a>
        </section>

        <section className="flex min-w-0 flex-col gap-4 lg:col-span-3" aria-labelledby="langkah-2">
          <div className="card p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-arus">Langkah 2</p>
            <h2 id="langkah-2" className="mt-1 font-display text-lg font-semibold text-laut">
              Unggah dan periksa
            </h2>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                baca(e.dataTransfer.files[0]);
              }}
              className={`mt-4 flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
                drag ? "border-arus bg-arus-50" : "border-garis hover:border-arus/50 hover:bg-buih"
              }`}
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-dasar text-emas" aria-hidden>
                <FileSpreadsheet className="h-6 w-6" />
              </span>
              <span className="font-semibold text-laut">{berkas ? berkas.nama : "Pilih berkas CSV"}</span>
              <span className="text-xs text-teks-2">{berkas ? "Klik untuk mengganti berkas" : "atau seret berkas ke sini · maksimal 300 baris, 200 KB"}</span>
              <input
                ref={input}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => {
                  baca(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {pratinjau.isPending && <p className="mt-3 text-sm text-teks-2">Memeriksa berkas…</p>}
            {galatBerkas && (
              <p className="mt-3 rounded-lg bg-rugi-50 px-3 py-2 text-sm text-rugi" role="alert">
                {galatBerkas}
              </p>
            )}
          </div>

          {hasil && r && (
            <div className="card overflow-hidden animate-fade-up">
              <div className="flex flex-wrap items-center gap-2 border-b border-garis px-5 py-4">
                {(Object.keys(aksiInfo) as AksiImpor[]).map((k) => (
                  <span key={k} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${aksiInfo[k].cls}`}>
                    {aksiInfo[k].label}: {r[k]}
                  </span>
                ))}
              </div>
              <div className="max-h-[28rem] overflow-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Pratinjau impor bahan</caption>
                  <thead className="sticky top-0 bg-buih text-[11px] uppercase tracking-wider text-teks-2">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Baris</th>
                      <th className="px-4 py-2.5 font-medium">Bahan</th>
                      <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Harga beli</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-garis">
                    {hasil.baris.map((b) => (
                      <tr key={b.baris} className={b.aksi === "galat" ? "bg-rugi-50/40" : ""}>
                        <td className="px-4 py-3 tabular text-teks-2">{b.baris}</td>
                        <td className="px-4 py-3">
                          <span className="block font-semibold text-laut">{b.nama || "(tanpa nama)"}</span>
                          <span className="text-xs text-teks-2">
                            {b.tipe === "kemasan" ? "Kemasan" : "Bahan baku"}
                            {b.harga_per_satuan !== null && ` · ${rupiah(b.harga_per_satuan, { detail: true })}/${b.satuan_dasar}`}
                          </span>
                          <span className="mt-0.5 block text-xs tabular text-teks-2 sm:hidden">
                            {b.harga_beli !== null && `${rupiah(b.harga_beli)} / ${b.jumlah_beli} ${b.satuan_beli}`}
                          </span>
                        </td>
                        <td className="hidden whitespace-nowrap px-4 py-3 tabular sm:table-cell">
                          {b.harga_beli !== null ? `${rupiah(b.harga_beli)} / ${b.jumlah_beli} ${b.satuan_beli}` : <span className="text-teks-2">–</span>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${aksiInfo[b.aksi].cls}`}>{aksiInfo[b.aksi].label}</span>
                          {b.pesan && <span className="mt-1 block max-w-xs text-xs text-teks-2">{b.pesan}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-col gap-3 border-t border-garis px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                {simpan.isSuccess ? (
                  <>
                    <p className="flex items-center gap-2 text-sm font-semibold text-sehat">
                      <CheckCircle2 className="h-5 w-5" aria-hidden /> {r.baru} bahan baru dan {r.perbarui_harga} harga baru tersimpan.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {r.perbarui_harga > 0 && (
                        <ButtonLink href="/dampak" variant="secondary">
                          <Waves className="h-4 w-4" aria-hidden /> Lihat dampak harga
                        </ButtonLink>
                      )}
                      <ButtonLink href="/bahan">Ke daftar bahan</ButtonLink>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-teks-2">
                      {r.galat > 0
                        ? `Perbaiki ${r.galat} baris bertanda merah di berkas, lalu unggah ulang.`
                        : r.baru + r.perbarui_harga === 0
                          ? "Semua bahan sudah ada dengan harga yang sama. Tidak ada yang perlu disimpan."
                          : "Pratinjau sudah sesuai? Simpan untuk menambahkan semuanya sekaligus."}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" onClick={() => input.current?.click()}>
                        <RefreshCw className="h-4 w-4" aria-hidden /> Ganti berkas
                      </Button>
                      <Button disabled={!bisaSimpan} loading={simpan.isPending} onClick={() => berkas && simpan.mutate(berkas.isi)}>
                        <Upload className="h-4 w-4" aria-hidden /> Simpan {r.baru + r.perbarui_harga} bahan
                      </Button>
                    </div>
                  </>
                )}
              </div>
              {simpan.error && (
                <p className="border-t border-garis bg-rugi-50 px-5 py-3 text-sm text-rugi" role="alert">
                  {simpan.error.message}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
