"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Waves } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { BahanDetail, Dampak, HargaBahan } from "@/lib/types";
import { angka, hariIni, persen, rupiah, satuanBeli, satuanLabel, tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, toNum } from "@/components/ui/field";
import { Card, ErrorState, Skeleton, StatusBadge } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { PriceChart } from "@/components/takar/charts";
import { ImpactCard } from "@/components/takar/impact-card";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth";

export default function BahanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { usaha } = useAuth();
  const q = useQuery({ queryKey: ["bahan", id], queryFn: () => api.get<{ data: BahanDetail }>(`/bahan/${id}`) });
  const [dampak, setDampak] = useState<Dampak | null>(null);
  const [edit, setEdit] = useState(false);

  if (q.isLoading) return <Skeleton className="h-96" />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const b = q.data!.data;
  const points = [...b.riwayat_harga].reverse().map((h) => ({ tanggal: h.tanggal, harga: h.harga_per_satuan }));

  return (
    <>
      <Link href="/bahan" className="mb-4 inline-flex items-center gap-1 text-sm text-teks-2 hover:text-laut">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Bahan
      </Link>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-teks-2">
            {b.tipe === "kemasan" ? "Kemasan" : "Bahan baku"} · satuan {satuanLabel[b.satuan_dasar]}
            {!b.aktif && " · nonaktif"}
          </p>
          <h1 className="text-2xl font-bold sm:text-[32px]">{b.nama}</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-xs text-teks-2">Harga terkini</p>
            <p className="font-display text-2xl font-bold tabular text-laut">
              {b.harga_per_satuan !== null ? rupiah(b.harga_per_satuan, { detail: true }) : "–"}
              <span className="text-base font-medium text-teks-2"> / {b.satuan_dasar}</span>
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setEdit(true)}>
            <Pencil className="h-4 w-4" aria-hidden /> Ubah
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 flex flex-col gap-6 lg:col-span-2">
          <CatatHarga bahan={b} onImpact={setDampak} />
          <Card className="p-4 sm:p-5">
            <h2 className="text-lg font-semibold">Dipakai di resep</h2>
            {b.produk_pemakai.length === 0 ? (
              <p className="mt-2 text-sm text-teks-2">Belum dipakai resep mana pun.</p>
            ) : (
              <ul className="mt-2 divide-y divide-garis">
                {b.produk_pemakai.map((p) => (
                  <li key={p.id}>
                    <Link href={`/produk/${p.id}`} className="flex items-center justify-between gap-2 py-2.5 text-sm hover:text-arus">
                      <span className="font-medium">{p.nama}</span>
                      <span className="flex items-center gap-2 tabular">
                        {persen(p.margin)}
                        <StatusBadge status={p.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="min-w-0 flex flex-col gap-6 lg:col-span-3">
          {dampak && (
            <section aria-live="polite" aria-labelledby="hasil-dampak" className="animate-rise">
              <h2 id="hasil-dampak" className="mb-1 flex items-center gap-2 text-lg font-semibold">
                <Waves className="h-5 w-5 text-arus" aria-hidden /> Efek Domino Harga
              </h2>
              <p className="mb-3 text-sm text-teks-2">
                {rupiah(dampak.bahan.harga_lama, { detail: true })} → {rupiah(dampak.bahan.harga_baru, { detail: true })} per {b.satuan_dasar}
                {dampak.bahan.perubahan_persen !== null && ` (${persen(dampak.bahan.perubahan_persen, 2, true)})`}.{" "}
                {dampak.jumlah_terdampak === 0
                  ? "Harga disimpan; bahan ini belum dipakai resep mana pun."
                  : `${dampak.jumlah_terdampak} produk dihitung ulang.`}
              </p>
              <div className="flex flex-col gap-3">
                {dampak.produk_terdampak.map((it) => (
                  <ImpactCard key={it.produk_id} item={it} target={usaha?.target_margin} />
                ))}
              </div>
            </section>
          )}
          <Card className="p-4 sm:p-5">
            <h2 className="text-lg font-semibold">Riwayat harga</h2>
            {points.length >= 2 ? (
              <div className="mt-3">
                <PriceChart points={points} satuan={b.satuan_dasar} />
              </div>
            ) : (
              <p className="mt-2 text-sm text-teks-2">Grafik tampil setelah ada dua catatan harga atau lebih.</p>
            )}
            <RiwayatTable rows={b.riwayat_harga} satuan={b.satuan_dasar} />
          </Card>
        </div>
      </div>
      <EditBahanModal open={edit} onClose={() => setEdit(false)} bahan={b} />
    </>
  );
}

function RiwayatTable({ rows, satuan }: { rows: HargaBahan[]; satuan: string }) {
  if (rows.length === 0) return <p className="mt-3 text-sm text-teks-2">Belum ada catatan harga.</p>;
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-teks-2">
          <tr>
            <th className="py-2 pr-3 font-medium">Tanggal</th>
            <th className="py-2 pr-3 font-medium">Beli</th>
            <th className="py-2 text-right font-medium">Per {satuan}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-garis">
          {rows.map((h) => (
            <tr key={h.id}>
              <td className="py-2 pr-3 whitespace-nowrap">{tanggal(h.tanggal)}</td>
              <td className="py-2 pr-3 tabular text-teks-2">
                {rupiah(h.harga_beli)} untuk {angka(h.jumlah_beli, 3)} {satuan}
                {h.catatan && <span className="block text-xs">{h.catatan}</span>}
              </td>
              <td className="py-2 text-right font-medium tabular text-laut">{rupiah(h.harga_per_satuan, { detail: true })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CatatHarga({ bahan, onImpact }: { bahan: BahanDetail; onImpact: (d: Dampak) => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const opsi = satuanBeli[bahan.satuan_dasar];
  const [form, setForm] = useState({ harga_beli: "", jumlah_beli: "", satuan_input: opsi[0].value, tanggal: hariIni(), catatan: "" });
  const save = useMutation({
    mutationFn: () =>
      api.post<{ data: { harga: HargaBahan; dampak: Dampak } }>(`/bahan/${bahan.id}/harga`, {
        harga_beli: toNum(form.harga_beli),
        jumlah_beli: toNum(form.jumlah_beli),
        satuan_input: form.satuan_input,
        tanggal: form.tanggal,
        catatan: form.catatan || undefined,
      }),
    onSuccess: (r) => {
      const n = r.data.dampak.jumlah_terdampak;
      toast(`Harga ${bahan.nama.toLowerCase()} disimpan. ${n > 0 ? `${n} produk terdampak.` : "Belum dipakai resep mana pun."}`);
      onImpact(r.data.dampak);
      setForm((f) => ({ ...f, harga_beli: "", jumlah_beli: "", catatan: "" }));
      qc.invalidateQueries();
    },
  });
  const err = save.error instanceof ApiError ? save.error : null;
  return (
    <Card className="border-arus/40 p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Catat harga beli baru</h2>
      <p className="mt-1 text-sm text-teks-2">Semua produk yang memakai {bahan.nama.toLowerCase()} dihitung ulang seketika.</p>
      <form
        className="mt-4 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Harga beli" error={err?.field("harga_beli")}>
          {(p) => <Input {...p} inputMode="numeric" prefix="Rp" value={form.harga_beli} onChange={(e) => setForm({ ...form, harga_beli: e.target.value })} />}
        </Field>
        <div className="grid grid-cols-[1fr_7rem] gap-2">
          <Field label="Jumlah dibeli" error={err?.field("jumlah_beli") ?? err?.field("satuan_input")}>
            {(p) => <Input {...p} inputMode="decimal" value={form.jumlah_beli} onChange={(e) => setForm({ ...form, jumlah_beli: e.target.value })} />}
          </Field>
          <Field label="Satuan">
            {(p) => (
              <Select {...p} value={form.satuan_input} onChange={(e) => setForm({ ...form, satuan_input: e.target.value })}>
                {opsi.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Tanggal beli" error={err?.field("tanggal")}>
          {(p) => <Input {...p} type="date" max={hariIni()} value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />}
        </Field>
        <Field label="Catatan (opsional)" error={err?.field("catatan")}>
          {(p) => <Input {...p} value={form.catatan} onChange={(e) => setForm({ ...form, catatan: e.target.value })} placeholder="mis. Toko Makmur" />}
        </Field>
        {err && Object.keys(err.errors).length === 0 && (
          <div className="rounded-lg bg-rugi-50 px-3 py-2 text-sm text-rugi" role="alert">
            {err.message}
            {err.status === 0 && (
              <Button type="submit" size="sm" variant="secondary" className="ml-2">
                Coba lagi
              </Button>
            )}
          </div>
        )}
        <Button type="submit" loading={save.isPending}>
          Simpan dan lihat dampak
        </Button>
      </form>
    </Card>
  );
}

function EditBahanModal({ open, onClose, bahan }: { open: boolean; onClose: () => void; bahan: BahanDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const [nama, setNama] = useState(bahan.nama);
  const [konflik, setKonflik] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (body: { nama?: string; aktif?: boolean }) => api.put(`/bahan/${bahan.id}`, body),
    onSuccess: (_, body) => {
      toast(body.aktif === false ? `${bahan.nama} dinonaktifkan.` : body.aktif ? `${bahan.nama} diaktifkan kembali.` : "Nama bahan diperbarui.");
      qc.invalidateQueries({ queryKey: ["bahan"] });
      onClose();
    },
  });
  const hapus = useMutation({
    mutationFn: () => api.del(`/bahan/${bahan.id}`),
    onSuccess: () => {
      toast(`${bahan.nama} dihapus.`);
      qc.invalidateQueries({ queryKey: ["bahan"] });
      router.replace("/bahan");
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409) setKonflik(e.message);
    },
  });
  const err = save.error instanceof ApiError ? save.error : null;
  return (
    <Modal open={open} onClose={onClose} title={`Ubah ${bahan.nama}`}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({ nama });
        }}
      >
        <Field label="Nama" error={err?.field("nama")}>
          {(p) => <Input {...p} value={nama} onChange={(e) => setNama(e.target.value)} />}
        </Field>
        <div className="flex justify-end">
          <Button type="submit" loading={save.isPending && save.variables?.nama !== undefined}>
            Simpan nama
          </Button>
        </div>
      </form>
      <hr className="my-5 border-garis" />
      <div className="flex flex-col gap-3">
        {konflik && (
          <p className="rounded-lg bg-tipis-50 px-3 py-2 text-sm text-tipis" role="alert">
            {konflik}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => save.mutate({ aktif: !bahan.aktif })} loading={save.isPending && save.variables?.aktif !== undefined}>
            {bahan.aktif ? "Nonaktifkan" : "Aktifkan kembali"}
          </Button>
          <Button variant="danger" onClick={() => hapus.mutate()} loading={hapus.isPending} disabled={!!konflik}>
            Hapus bahan
          </Button>
        </div>
        <p className="text-xs text-teks-2">Bahan yang masih dipakai resep tidak dapat dihapus; nonaktifkan saja agar riwayatnya tetap ada.</p>
      </div>
    </Modal>
  );
}
