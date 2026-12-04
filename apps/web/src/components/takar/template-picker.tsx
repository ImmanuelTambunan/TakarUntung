"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Clock, Package, Plus, Sparkles, Wheat } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Produk, TemplateResep } from "@/lib/types";
import { angka, satuanLabel } from "@/lib/format";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Field, Input, toNum } from "@/components/ui/field";
import { ListSkeleton } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";

/** Membuat produk dari template resep yang disiapkan pengelola (ADM-01). */
export function TemplatePicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [pilih, setPilih] = useState<TemplateResep | null>(null);
  const list = useQuery({
    queryKey: ["template-resep"],
    queryFn: () => api.get<{ data: TemplateResep[] }>("/template-resep"),
    enabled: open,
  });
  const items = [...(list.data?.data ?? [])].sort((a, b) => Number(!!b.cocok_jenis) - Number(!!a.cocok_jenis));

  const tutup = () => {
    setPilih(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={tutup}
      wide
      title={pilih ? pilih.nama : "Buat produk dari template"}
      description={pilih ? "Periksa bahan, lalu isi harga jual. Takaran bisa diubah setelah produk dibuat." : "Resep contoh dari pengelola TakarUntung. Bahan yang sudah Anda miliki dipakai otomatis."}
    >
      {pilih ? (
        <PakaiForm t={pilih} onBack={() => setPilih(null)} onDone={tutup} />
      ) : list.isLoading ? (
        <ListSkeleton rows={3} />
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-sm text-teks-2">Belum ada template resep.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((t) => {
            const punya = t.items.filter((i) => i.tersedia).length;
            return (
              <li key={t.id}>
                <button
                  onClick={() => setPilih(t)}
                  className="card card-hover flex h-full w-full flex-col items-start gap-2 p-4 text-left"
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="font-display font-semibold text-laut">{t.nama}</span>
                    {t.cocok_jenis && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emas-50 px-2 py-0.5 text-[11px] font-semibold text-tipis">
                        <Sparkles className="h-3 w-3" aria-hidden /> Cocok
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-teks-2">
                    {t.jenis_label} · {t.unit_per_batch} unit per batch
                  </span>
                  {t.deskripsi && <span className="line-clamp-2 text-sm text-teks-2">{t.deskripsi}</span>}
                  <span className="mt-auto pt-1 text-xs font-semibold text-arus">
                    {punya}/{t.items.length} bahan sudah Anda miliki
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}

function PakaiForm({ t, onBack, onDone }: { t: TemplateResep; onBack: () => void; onDone: () => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const [nama, setNama] = useState(t.nama);
  const [harga, setHarga] = useState("");
  const pakai = useMutation({
    mutationFn: () =>
      api.post<{ data: { produk: Produk; bahan_baru: string[]; bahan_tanpa_harga: string[] } }>(`/template-resep/${t.id}/pakai`, {
        nama,
        harga_jual: toNum(harga),
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["produk"] });
      qc.invalidateQueries({ queryKey: ["bahan"] });
      const kosong = r.data.bahan_tanpa_harga;
      toast(
        kosong.length
          ? `Produk dibuat. ${kosong.length} bahan belum punya harga: ${kosong.join(", ")}. Catat harganya di halaman Bahan agar HPP terhitung.`
          : "Produk dibuat dan HPP langsung terhitung.",
      );
      onDone();
      router.push(`/produk/${r.data.produk.id}`);
    },
  });
  const err = pakai.error instanceof ApiError ? pakai.error : null;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        pakai.mutate();
      }}
    >
      <button type="button" onClick={onBack} className="inline-flex w-fit items-center gap-1 text-sm text-teks-2 hover:text-arus">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Semua template
      </button>
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-buih px-2.5 py-1 font-semibold text-laut">{t.unit_per_batch} unit per batch</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-buih px-2.5 py-1 font-semibold text-laut">
          <Clock className="h-3 w-3" aria-hidden /> {t.menit_kerja_per_batch} menit kerja
        </span>
      </div>
      <ul className="divide-y divide-garis rounded-xl border border-garis">
        {t.items.map((it) => (
          <li key={it.nama_bahan} className="flex items-center gap-3 px-3 py-2.5 text-sm">
            {it.tipe === "kemasan" ? <Package className="h-4 w-4 shrink-0 text-tipis" aria-hidden /> : <Wheat className="h-4 w-4 shrink-0 text-arus" aria-hidden />}
            <span className="flex-1">
              <span className="font-medium text-laut">{it.nama_bahan}</span>
              <span className="block text-xs text-teks-2">
                {angka(it.takaran, 3)} {satuanLabel[it.satuan_dasar]} {it.basis === "per_unit" ? "per unit" : "per batch"}
              </span>
            </span>
            {it.tersedia ? (
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${it.ada_harga ? "bg-sehat-50 text-sehat" : "bg-tipis-50 text-tipis"}`}>
                <Check className="h-3 w-3" aria-hidden /> {it.ada_harga ? "Sudah ada" : "Ada, belum berharga"}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-arus-50 px-2 py-0.5 text-[11px] font-semibold text-arus-700">
                <Plus className="h-3 w-3" aria-hidden /> Dibuat baru
              </span>
            )}
          </li>
        ))}
      </ul>
      {err?.field("items") && <p className="rounded-lg bg-rugi-50 px-3 py-2 text-sm text-rugi">{err.field("items")}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama produk" error={err?.field("nama")}>
          {(p) => <Input {...p} value={nama} onChange={(e) => setNama(e.target.value)} required />}
        </Field>
        <Field label="Harga jual per unit" error={err?.field("harga_jual")}>
          {(p) => <Input {...p} inputMode="numeric" prefix="Rp" value={harga} onChange={(e) => setHarga(e.target.value)} placeholder="mis. 8000" />}
        </Field>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onBack}>
          Kembali
        </Button>
        <Button type="submit" loading={pakai.isPending}>
          Buat produk
        </Button>
      </div>
    </form>
  );
}
