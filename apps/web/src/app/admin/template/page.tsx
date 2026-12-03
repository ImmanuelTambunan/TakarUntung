"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Package, Pencil, Plus, Trash2, Wheat } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Basis, Satuan, TemplateResep, Tipe } from "@/lib/types";
import { angka, satuanLabel } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, Toggle, toNum } from "@/components/ui/field";
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface ItemForm {
  nama_bahan: string;
  tipe: Tipe;
  satuan_dasar: Satuan;
  takaran: string;
  basis: Basis;
}

interface FormState {
  nama: string;
  jenis: string;
  deskripsi: string;
  unit_per_batch: string;
  menit_kerja_per_batch: string;
  aktif: boolean;
  items: ItemForm[];
}

const kosong = (): FormState => ({
  nama: "",
  jenis: "camilan",
  deskripsi: "",
  unit_per_batch: "",
  menit_kerja_per_batch: "0",
  aktif: true,
  items: [{ nama_bahan: "", tipe: "bahan", satuan_dasar: "g", takaran: "", basis: "per_batch" }],
});

const dariTemplate = (t: TemplateResep): FormState => ({
  nama: t.nama,
  jenis: t.jenis,
  deskripsi: t.deskripsi ?? "",
  unit_per_batch: String(t.unit_per_batch),
  menit_kerja_per_batch: String(t.menit_kerja_per_batch),
  aktif: t.aktif ?? true,
  items: t.items.map((i) => ({ ...i, takaran: String(i.takaran) })),
});

/** ADM-01: admin mengelola template resep yang bisa dipakai pemilik untuk membuat produk. */
export default function TemplateAdminPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [edit, setEdit] = useState<{ id: string | null; form: FormState } | null>(null);
  const [hapus, setHapus] = useState<TemplateResep | null>(null);
  const list = useQuery({ queryKey: ["admin", "template"], queryFn: () => api.get<{ data: TemplateResep[] }>("/admin/template-resep") });
  const toggle = useMutation({
    mutationFn: (t: TemplateResep) => api.put(`/admin/template-resep/${t.id}`, { aktif: !t.aktif }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  });
  const del = useMutation({
    mutationFn: (t: TemplateResep) => api.del(`/admin/template-resep/${t.id}`),
    onSuccess: (_, t) => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast(`Template ${t.nama} dihapus.`);
      setHapus(null);
    },
  });
  const items = list.data?.data ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Pengelola platform"
        title="Template resep"
        description="Resep contoh per jenis usaha. Pemilik memilihnya lewat tombol Dari template di halaman Produk, lalu menyesuaikan takarannya."
        actions={
          <Button onClick={() => setEdit({ id: null, form: kosong() })}>
            <Plus className="h-4 w-4" aria-hidden /> Template baru
          </Button>
        }
      />
      {list.isLoading ? (
        <ListSkeleton />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="Belum ada template" description="Buat template pertama, misalnya resep keripik atau kue yang umum dijual UMKM." />
      ) : (
        <ul className="stagger grid gap-4 md:grid-cols-2">
          {items.map((t) => (
            <li key={t.id} className={`card flex flex-col p-5 ${t.aktif ? "" : "opacity-70"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-semibold text-laut">{t.nama}</p>
                  <p className="text-xs text-teks-2">
                    {t.jenis_label} · {t.unit_per_batch} unit per batch ·{" "}
                    <Clock className="inline h-3 w-3 align-[-1px]" aria-hidden /> {t.menit_kerja_per_batch} menit
                  </p>
                </div>
                <span className="flex items-center gap-2 text-xs text-teks-2">
                  {t.aktif ? "Aktif" : "Nonaktif"}
                  <Toggle checked={!!t.aktif} onChange={() => toggle.mutate(t)} label={`Tampilkan ${t.nama} ke pemilik`} disabled={toggle.isPending} />
                </span>
              </div>
              {t.deskripsi && <p className="mt-2 text-sm text-teks-2">{t.deskripsi}</p>}
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {t.items.map((i) => (
                  <li key={i.nama_bahan} className="inline-flex items-center gap-1 rounded-full bg-buih px-2.5 py-1 text-xs text-laut">
                    {i.tipe === "kemasan" ? <Package className="h-3 w-3 text-tipis" aria-hidden /> : <Wheat className="h-3 w-3 text-arus" aria-hidden />}
                    {i.nama_bahan} {angka(i.takaran, 3)} {i.satuan_dasar}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex justify-end gap-2 border-t border-garis pt-3">
                <Button variant="ghost" size="sm" className="text-rugi hover:bg-rugi-50 hover:text-rugi" onClick={() => setHapus(t)}>
                  <Trash2 className="h-4 w-4" aria-hidden /> Hapus
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setEdit({ id: t.id, form: dariTemplate(t) })}>
                  <Pencil className="h-4 w-4" aria-hidden /> Ubah
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {edit && <TemplateEditor key={edit.id ?? "baru"} id={edit.id} awal={edit.form} onClose={() => setEdit(null)} />}

      <Modal open={!!hapus} onClose={() => setHapus(null)} title={`Hapus template ${hapus?.nama}?`}>
        <p className="text-sm text-teks-2">Produk yang sudah dibuat pemilik dari template ini tidak berubah, karena resepnya sudah disalin ke usaha masing-masing.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setHapus(null)}>
            Batal
          </Button>
          <Button variant="danger" loading={del.isPending} onClick={() => hapus && del.mutate(hapus)}>
            Hapus template
          </Button>
        </div>
      </Modal>
    </>
  );
}

function TemplateEditor({ id, awal, onClose }: { id: string | null; awal: FormState; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState<FormState>(awal);
  const jenis = useQuery({
    queryKey: ["jenis-usaha"],
    queryFn: () => api.get<{ data: { value: string; label: string }[] }>("/meta/jenis-usaha"),
  });
  const simpan = useMutation({
    mutationFn: () => {
      const body = {
        nama: f.nama,
        jenis: f.jenis,
        deskripsi: f.deskripsi,
        unit_per_batch: toNum(f.unit_per_batch),
        menit_kerja_per_batch: toNum(f.menit_kerja_per_batch) ?? 0,
        aktif: f.aktif,
        items: f.items.map((i) => ({ ...i, takaran: toNum(i.takaran) })),
      };
      return id ? api.put(`/admin/template-resep/${id}`, body) : api.post("/admin/template-resep", body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast(id ? "Template diperbarui." : "Template dibuat.");
      onClose();
    },
  });
  const err = simpan.error instanceof ApiError ? simpan.error : null;
  const setItem = (n: number, patch: Partial<ItemForm>) =>
    setF((s) => ({ ...s, items: s.items.map((it, i) => (i === n ? { ...it, ...patch } : it)) }));

  return (
    <Modal open onClose={onClose} wide title={id ? `Ubah ${awal.nama}` : "Template resep baru"} description="Takaran dihitung dalam satuan dasar: gram, ml, atau pcs.">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          simpan.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama template" error={err?.field("nama")}>
            {(p) => <Input {...p} value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} />}
          </Field>
          <Field label="Jenis usaha" error={err?.field("jenis")}>
            {(p) => (
              <Select {...p} value={f.jenis} onChange={(e) => setF({ ...f, jenis: e.target.value })}>
                {(jenis.data?.data ?? [{ value: f.jenis, label: f.jenis }]).map((j) => (
                  <option key={j.value} value={j.value}>
                    {j.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Unit per batch" error={err?.field("unit_per_batch")}>
            {(p) => <Input {...p} inputMode="numeric" value={f.unit_per_batch} onChange={(e) => setF({ ...f, unit_per_batch: e.target.value })} />}
          </Field>
          <Field label="Menit kerja per batch" error={err?.field("menit_kerja_per_batch")}>
            {(p) => <Input {...p} inputMode="numeric" suffix="menit" value={f.menit_kerja_per_batch} onChange={(e) => setF({ ...f, menit_kerja_per_batch: e.target.value })} />}
          </Field>
          <Field label="Deskripsi (opsional)" error={err?.field("deskripsi")} className="sm:col-span-2">
            {(p) => <Textarea {...p} rows={2} value={f.deskripsi} onChange={(e) => setF({ ...f, deskripsi: e.target.value })} />}
          </Field>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-laut">Bahan dan takaran</legend>
          {err?.field("items") && <p className="text-sm text-rugi">{err.field("items")}</p>}
          {f.items.map((it, n) => {
            const e = (k: string) => err?.field(`items.${n}.${k}`);
            const galat = ["nama_bahan", "tipe", "satuan_dasar", "takaran", "basis"].map(e).filter(Boolean);
            return (
              <div key={n} className="rounded-xl border border-garis p-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1fr_1.1fr_auto]">
                  <Input aria-label={`Nama bahan ${n + 1}`} placeholder="Nama bahan" className="col-span-2 sm:col-span-5" value={it.nama_bahan} onChange={(ev) => setItem(n, { nama_bahan: ev.target.value })} />
                  <Select
                    aria-label={`Tipe ${n + 1}`}
                    value={it.tipe}
                    onChange={(ev) => {
                      const tipe = ev.target.value as Tipe;
                      setItem(n, tipe === "kemasan" ? { tipe, satuan_dasar: "pcs", basis: "per_unit" } : { tipe });
                    }}
                  >
                    <option value="bahan">Bahan</option>
                    <option value="kemasan">Kemasan</option>
                  </Select>
                  <Select aria-label={`Satuan ${n + 1}`} value={it.satuan_dasar} onChange={(ev) => setItem(n, { satuan_dasar: ev.target.value as Satuan })}>
                    {(Object.keys(satuanLabel) as Satuan[]).map((s) => (
                      <option key={s} value={s}>
                        {satuanLabel[s]}
                      </option>
                    ))}
                  </Select>
                  <Input aria-label={`Takaran ${n + 1}`} placeholder="Takaran" inputMode="decimal" value={it.takaran} onChange={(ev) => setItem(n, { takaran: ev.target.value })} />
                  <Select aria-label={`Basis ${n + 1}`} value={it.basis} onChange={(ev) => setItem(n, { basis: ev.target.value as Basis })} disabled={it.tipe === "kemasan"}>
                    <option value="per_batch">per batch</option>
                    <option value="per_unit">per unit</option>
                  </Select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-10 justify-self-end"
                    aria-label={`Hapus bahan ${n + 1}`}
                    disabled={f.items.length === 1}
                    onClick={() => setF({ ...f, items: f.items.filter((_, i) => i !== n) })}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
                {galat.length > 0 && <p className="mt-1.5 text-xs text-rugi">{galat.join(" ")}</p>}
              </div>
            );
          })}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-fit"
            onClick={() => setF({ ...f, items: [...f.items, { nama_bahan: "", tipe: "bahan", satuan_dasar: "g", takaran: "", basis: "per_batch" }] })}
          >
            <Plus className="h-4 w-4" aria-hidden /> Tambah bahan
          </Button>
        </fieldset>

        <div className="flex flex-col-reverse gap-3 border-t border-garis pt-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-2 text-sm text-laut">
            <Toggle checked={f.aktif} onChange={(v) => setF({ ...f, aktif: v })} label="Tampilkan ke pemilik" /> Tampilkan ke pemilik
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" loading={simpan.isPending}>
              Simpan template
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
