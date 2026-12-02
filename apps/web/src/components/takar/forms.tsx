"use client";

import type { ApiError } from "@/lib/api";
import { satuanBeli } from "@/lib/format";
import { Field, Input, Select } from "@/components/ui/field";
import { Hint } from "@/components/ui/misc";

export const emptyBahan = { nama: "", tipe: "bahan", satuan_dasar: "g", harga_beli: "", jumlah_beli: "", satuan_input: "kg" };
export type BahanFormState = typeof emptyBahan;

export type ProdukFormState = { nama: string; unit_per_batch: string; harga_jual: string; biaya_platform_persen: string };

export function BahanForm({
  form,
  setForm,
  err,
}: {
  form: BahanFormState;
  setForm: (f: BahanFormState) => void;
  err: ApiError | null;
}) {
  const satuan = form.satuan_dasar as "g" | "ml" | "pcs";
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2">
      <Field label="Nama" error={err?.field("nama")} className="sm:col-span-2">
        {(p) => <Input {...p} value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} placeholder="mis. Minyak goreng" />}
      </Field>
      <Field label="Tipe" error={err?.field("tipe")}>
        {(p) => (
          <Select
            {...p}
            value={form.tipe}
            onChange={(e) => {
              const tipe = e.target.value;
              setForm({ ...form, tipe, ...(tipe === "kemasan" ? { satuan_dasar: "pcs", satuan_input: "pcs" } : {}) });
            }}
          >
            <option value="bahan">Bahan baku</option>
            <option value="kemasan">Kemasan</option>
          </Select>
        )}
      </Field>
      <Field label="Satuan pakai di resep" error={err?.field("satuan_dasar")}>
        {(p) => (
          <Select
            {...p}
            value={form.satuan_dasar}
            onChange={(e) => {
              const s = e.target.value as "g" | "ml" | "pcs";
              setForm({ ...form, satuan_dasar: s, satuan_input: satuanBeli[s][0].value });
            }}
          >
            <option value="g">gram (g)</option>
            <option value="ml">mililiter (ml)</option>
            <option value="pcs">buah (pcs)</option>
          </Select>
        )}
      </Field>
      <Field label="Harga beli" error={err?.field("harga_beli")}>
        {(p) => (
          <Input {...p} inputMode="numeric" prefix="Rp" value={form.harga_beli} onChange={(e) => setForm({ ...form, harga_beli: e.target.value })} />
        )}
      </Field>
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <Field label="Jumlah dibeli" error={err?.field("jumlah_beli") ?? err?.field("satuan_input")}>
          {(p) => <Input {...p} inputMode="decimal" value={form.jumlah_beli} onChange={(e) => setForm({ ...form, jumlah_beli: e.target.value })} />}
        </Field>
        <Field label="Satuan">
          {(p) => (
            <Select {...p} value={form.satuan_input} onChange={(e) => setForm({ ...form, satuan_input: e.target.value })}>
              {satuanBeli[satuan].map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <p className="text-xs text-teks-2 sm:col-span-2">
        Contoh: minyak Rp36.000 untuk 2 liter tersimpan sebagai Rp18 per ml. <Hint>Harga per satuan dasar = harga beli ÷ jumlah beli setelah dikonversi ke gram, ml, atau pcs.</Hint>
      </p>
    </div>
  );
}

export function ProdukFields({
  form,
  setForm,
  err,
}: {
  form: ProdukFormState;
  setForm: (f: ProdukFormState) => void;
  err: ApiError | null;
}) {
  return (
    <>
      <Field label="Nama produk" error={err?.field("nama")} className="sm:col-span-2">
        {(p) => <Input {...p} value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} placeholder="mis. Keripik Tempe Original" />}
      </Field>
      <Field label="Hasil per batch" error={err?.field("unit_per_batch")} help="Berapa bungkus/porsi jadi dari satu kali produksi.">
        {(p) => (
          <Input {...p} inputMode="numeric" suffix="unit" value={form.unit_per_batch} onChange={(e) => setForm({ ...form, unit_per_batch: e.target.value })} />
        )}
      </Field>
      <Field label="Harga jual per unit" error={err?.field("harga_jual")}>
        {(p) => <Input {...p} inputMode="numeric" prefix="Rp" value={form.harga_jual} onChange={(e) => setForm({ ...form, harga_jual: e.target.value })} />}
      </Field>
      <Field
        label="Biaya platform"
        error={err?.field("biaya_platform_persen")}
        help="Potongan marketplace atau ojek daring dari harga jual. Isi 0 bila menjual langsung."
        className="sm:col-span-2"
      >
        {(p) => (
          <Input
            {...p}
            inputMode="decimal"
            suffix="%"
            value={form.biaya_platform_persen}
            onChange={(e) => setForm({ ...form, biaya_platform_persen: e.target.value })}
          />
        )}
      </Field>
    </>
  );
}
