"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, Store, TriangleAlert } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Paged, Produk, Usaha } from "@/lib/types";
import { useAuth } from "@/lib/auth";
import { rupiah } from "@/lib/format";
import { formatWa, katalogUrl } from "@/lib/katalog";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, Toggle } from "@/components/ui/field";
import { Card, StatusBadge } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";

/** Pengaturan Katalog online (KTL-01): alamat, nomor WhatsApp, dan produk yang tampil. */
export function KatalogCard({ usaha }: { usaha: Usaha }) {
  const { setUsaha } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    katalog_aktif: usaha.katalog_aktif,
    katalog_slug: usaha.katalog_slug ?? slugDari(usaha.nama),
    whatsapp: usaha.whatsapp ? "0" + usaha.whatsapp.replace(/^62/, "") : "",
    katalog_deskripsi: usaha.katalog_deskripsi ?? "",
  });
  const [salin, setSalin] = useState(false);
  const save = useMutation({
    mutationFn: (aktif?: boolean) =>
      api.put<{ data: Usaha }>("/usaha", { ...form, katalog_aktif: aktif ?? form.katalog_aktif }),
    onSuccess: (r) => {
      setUsaha(r.data);
      setForm((f) => ({ ...f, katalog_aktif: r.data.katalog_aktif }));
      toast(r.data.katalog_aktif ? "Katalog online aktif dan siap dibagikan." : "Pengaturan katalog disimpan.");
    },
  });
  const err = save.error instanceof ApiError ? save.error : null;
  const aktifTersimpan = usaha.katalog_aktif && usaha.katalog_slug;
  const url = usaha.katalog_slug ? katalogUrl(usaha.katalog_slug) : "";

  return (
    <Card className="overflow-hidden" id="katalog">
      <div className="flex items-start justify-between gap-4 border-b border-garis bg-gradient-to-br from-arus-50 to-permukaan p-4 sm:p-6">
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-arus text-white shadow-glow">
            <Store className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-bold">Katalog online</h2>
            <p className="text-sm text-teks-2">
              Halaman jualan tanpa login. Pembeli memilih produk lalu memesan lewat WhatsApp Anda. Modal dan margin tidak pernah ditampilkan.
            </p>
          </div>
        </div>
        <Toggle
          label="Aktifkan katalog online"
          checked={form.katalog_aktif}
          disabled={save.isPending}
          onChange={(v) => {
            setForm({ ...form, katalog_aktif: v });
            save.mutate(v);
          }}
        />
      </div>

      {aktifTersimpan && (
        <div className="flex flex-col gap-2 border-b border-garis px-4 py-3 sm:flex-row sm:items-center sm:px-6">
          <code className="min-w-0 flex-1 truncate rounded-lg bg-buih px-3 py-2 text-sm text-laut">{url}</code>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setSalin(true);
                  setTimeout(() => setSalin(false), 1800);
                } catch {
                  toast("Salin alamat secara manual.");
                }
              }}
            >
              {salin ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              {salin ? "Tersalin" : "Salin"}
            </Button>
            <a href={`/k/${usaha.katalog_slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-arus px-3 text-sm font-semibold text-white hover:bg-arus-700">
              <ExternalLink className="h-4 w-4" aria-hidden /> Buka
            </a>
          </div>
        </div>
      )}

      <form
        className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined);
        }}
      >
        <Field label="Alamat katalog" error={err?.field("katalog_slug")} help="Huruf kecil, angka, dan tanda hubung.">
          {(p) => (
            <Input
              {...p}
              prefix="/k/"
              value={form.katalog_slug}
              onChange={(e) => setForm({ ...form, katalog_slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
            />
          )}
        </Field>
        <Field
          label="Nomor WhatsApp"
          error={err?.field("whatsapp")}
          help={usaha.whatsapp ? `Tersimpan sebagai ${formatWa(usaha.whatsapp)}` : "Pesanan dikirim ke nomor ini."}
        >
          {(p) => <Input {...p} inputMode="tel" placeholder="0812 3456 7890" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />}
        </Field>
        <Field label="Deskripsi singkat usaha" error={err?.field("katalog_deskripsi")} className="sm:col-span-2" help={`${form.katalog_deskripsi.length}/280`}>
          {(p) => (
            <Textarea
              {...p}
              maxLength={280}
              placeholder="mis. Keripik rumahan, digoreng setiap pagi, bisa ambil di tempat."
              value={form.katalog_deskripsi}
              onChange={(e) => setForm({ ...form, katalog_deskripsi: e.target.value })}
            />
          )}
        </Field>
        {err && Object.keys(err.errors).length === 0 && <p className="text-sm text-rugi sm:col-span-2">{err.message}</p>}
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" variant="secondary" loading={save.isPending && save.variables === undefined}>
            Simpan katalog
          </Button>
        </div>
      </form>

      <ProdukKatalog />
    </Card>
  );
}

function ProdukKatalog() {
  const qc = useQueryClient();
  const toast = useToast();
  const list = useQuery({ queryKey: ["produk", "aktif"], queryFn: () => api.get<Paged<Produk>>("/produk?per_page=100&aktif=1") });
  const ubah = useMutation({
    mutationFn: ({ id, tampil }: { id: string; tampil: boolean }) => api.put(`/produk/${id}`, { tampil_katalog: tampil }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["produk"] }),
    onError: (e) => toast(e instanceof Error ? e.message : "Gagal menyimpan."),
  });
  const items = list.data?.data ?? [];
  const rugiTampil = items.filter((p) => p.tampil_katalog && p.status === "rugi");

  return (
    <div className="border-t border-garis p-4 sm:p-6">
      <h3 className="font-display font-bold text-laut">Produk yang tampil</h3>
      <p className="text-sm text-teks-2">Harga jual di katalog sama dengan harga yang Anda tetapkan di halaman produk.</p>
      {rugiTampil.length > 0 && (
        <p className="mt-3 flex gap-2 rounded-xl bg-rugi-50 px-3 py-2.5 text-sm text-rugi" role="alert">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            {rugiTampil.map((p) => p.nama).join(", ")} dijual di bawah modal. Naikkan harganya dulu atau sembunyikan dari katalog.
          </span>
        </p>
      )}
      <ul className="mt-3 divide-y divide-garis">
        {items.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-laut">{p.nama}</span>
              <span className="flex flex-wrap items-center gap-2 text-xs text-teks-2">
                <span className="tabular">{rupiah(p.harga_jual)}</span>
                <StatusBadge status={p.status} />
              </span>
            </span>
            <Toggle
              label={`Tampilkan ${p.nama} di katalog`}
              checked={ubah.isPending && ubah.variables?.id === p.id ? ubah.variables.tampil : p.tampil_katalog}
              onChange={(v) => ubah.mutate({ id: p.id, tampil: v })}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function slugDari(nama: string): string {
  return nama
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}
