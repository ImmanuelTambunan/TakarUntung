"use client";

import { useEffect, useState } from "react";
import { TemaToggle } from "@/components/ui/tema-toggle";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plus } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Bahan, Produk, Usaha } from "@/lib/types";
import { rupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Field, Input, toNum } from "@/components/ui/field";
import { Card } from "@/components/ui/misc";
import { Wordmark } from "@/components/takar/logo";
import { BahanForm, ProdukFields, emptyBahan } from "@/components/takar/forms";
import { useToast } from "@/components/ui/toast";

const STEPS = ["Usaha", "Bahan pertama", "Produk pertama"];

export default function OnboardingPage() {
  const { ready, user, usaha, setUsaha } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (ready && !user) router.replace("/masuk");
    if (ready && user?.role === "staff") router.replace("/penjualan");
  }, [ready, user, router]);

  const selesai = useMutation({
    mutationFn: () => api.put<{ data: Usaha }>("/usaha", { onboarding_selesai: true }),
    onSuccess: (res) => setUsaha(res.data),
  });

  if (!usaha) return null;

  const finish = async (to: string) => {
    await selesai.mutateAsync();
    router.replace(to);
  };

  return (
    <div className="min-h-dvh">
      <header className="flex items-center justify-between px-4 py-5 sm:px-8">
        <Wordmark />
        <div className="flex items-center gap-2">
          <TemaToggle />
          <Button variant="ghost" size="sm" onClick={() => finish("/dashboard")} loading={selesai.isPending}>
            Lewati
          </Button>
        </div>
      </header>
      <main id="konten" className="mx-auto max-w-2xl px-4 pb-16 sm:px-6">
        <ol className="mb-8 flex items-center gap-2" aria-label="Langkah onboarding">
          {STEPS.map((s, i) => (
            <li key={s} className="flex flex-1 items-center gap-2">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                  i < step ? "bg-arus text-white" : i === step ? "bg-dasar text-white" : "bg-laut/10 text-teks-2"
                }`}
                aria-current={i === step ? "step" : undefined}
              >
                {i < step ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
              </span>
              <span className={`hidden text-sm sm:inline ${i === step ? "font-medium text-laut" : "text-teks-2"}`}>{s}</span>
              {i < STEPS.length - 1 && <span className="h-px flex-1 bg-garis" aria-hidden />}
            </li>
          ))}
        </ol>

        {step === 0 && <StepUsaha usaha={usaha} onDone={(u) => (setUsaha(u), setStep(1))} />}
        {step === 1 && <StepBahan onDone={() => setStep(2)} />}
        {step === 2 && <StepProduk onDone={(p) => finish(`/produk/${p.id}?baru=1`)} onSkip={() => finish("/dashboard")} />}
      </main>
    </div>
  );
}

function StepUsaha({ usaha, onDone }: { usaha: Usaha; onDone: (u: Usaha) => void }) {
  const [form, setForm] = useState({
    kota: usaha.kota ?? "",
    target_margin: String(usaha.target_margin),
    tarif_tenaga_per_menit: usaha.tarif_tenaga_per_menit ? String(usaha.tarif_tenaga_per_menit) : "",
    biaya_tetap_bulanan: usaha.biaya_tetap_bulanan ? String(usaha.biaya_tetap_bulanan) : "",
  });
  const [upahHarian, setUpahHarian] = useState("");
  const [jamKerja, setJamKerja] = useState("8");
  const save = useMutation({
    mutationFn: () =>
      api.put<{ data: Usaha }>("/usaha", {
        kota: form.kota,
        target_margin: toNum(form.target_margin),
        tarif_tenaga_per_menit: toNum(form.tarif_tenaga_per_menit) ?? 0,
        biaya_tetap_bulanan: toNum(form.biaya_tetap_bulanan) ?? 0,
      }),
    onSuccess: (r) => onDone(r.data),
  });
  const err = save.error instanceof ApiError ? save.error : null;
  const tarifDariUpah = (() => {
    const u = toNum(upahHarian);
    const j = toNum(jamKerja);
    return u && j ? Math.round(u / (j * 60)) : null;
  })();

  return (
    <Card className="p-5 sm:p-8">
      <h1 className="text-2xl font-bold">Ceritakan sedikit tentang {usaha.nama}</h1>
      <p className="mt-1 text-teks-2">Angka ini dipakai untuk menghitung modal semua produk. Semuanya bisa diubah nanti.</p>
      <form
        className="mt-6 grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Kota" error={err?.field("kota")} className="sm:col-span-2">
          {(p) => <Input {...p} value={form.kota} onChange={(e) => setForm({ ...form, kota: e.target.value })} placeholder="mis. Semarang" />}
        </Field>
        <Field label="Target margin" error={err?.field("target_margin")} help="Laba yang ingin Anda simpan dari setiap harga jual. Umumnya 20-40%.">
          {(p) => (
            <Input {...p} inputMode="decimal" suffix="%" value={form.target_margin} onChange={(e) => setForm({ ...form, target_margin: e.target.value })} />
          )}
        </Field>
        <Field label="Biaya tetap bulanan" error={err?.field("biaya_tetap_bulanan")} help="Sewa, internet, cicilan alat: biaya yang tetap ada walau tidak berproduksi.">
          {(p) => (
            <Input
              {...p}
              inputMode="numeric"
              prefix="Rp"
              value={form.biaya_tetap_bulanan}
              onChange={(e) => setForm({ ...form, biaya_tetap_bulanan: e.target.value })}
            />
          )}
        </Field>
        <div className="sm:col-span-2 rounded-xl bg-buih p-4">
          <Field
            label="Tarif tenaga per menit"
            error={err?.field("tarif_tenaga_per_menit")}
            help="Upah Anda sendiri juga dihitung. Tanpa ini, modal terlihat lebih kecil dari kenyataan."
          >
            {(p) => (
              <Input
                {...p}
                inputMode="numeric"
                prefix="Rp"
                suffix="/mnt"
                value={form.tarif_tenaga_per_menit}
                onChange={(e) => setForm({ ...form, tarif_tenaga_per_menit: e.target.value })}
              />
            )}
          </Field>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium text-arus">Bantu hitung dari upah harian</summary>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Field label="Upah per hari">
                {(p) => <Input {...p} inputMode="numeric" prefix="Rp" value={upahHarian} onChange={(e) => setUpahHarian(e.target.value)} />}
              </Field>
              <Field label="Jam kerja per hari">
                {(p) => <Input {...p} inputMode="decimal" suffix="jam" value={jamKerja} onChange={(e) => setJamKerja(e.target.value)} />}
              </Field>
            </div>
            {tarifDariUpah !== null && (
              <p className="mt-2 text-teks-2">
                Sama dengan <strong className="tabular text-laut">{rupiah(tarifDariUpah)}</strong> per menit.{" "}
                <button type="button" className="font-medium text-arus hover:underline" onClick={() => setForm({ ...form, tarif_tenaga_per_menit: String(tarifDariUpah) })}>
                  Pakai angka ini
                </button>
              </p>
            )}
          </details>
        </div>
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" size="lg" loading={save.isPending}>
            Simpan dan lanjut
          </Button>
        </div>
      </form>
    </Card>
  );
}


function StepBahan({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState(emptyBahan);
  const list = useQuery({ queryKey: ["bahan", "onboarding"], queryFn: () => api.get<{ data: Bahan[] }>("/bahan?per_page=100") });
  const add = useMutation({
    mutationFn: () =>
      api.post<{ data: Bahan }>("/bahan", {
        nama: form.nama,
        tipe: form.tipe,
        satuan_dasar: form.satuan_dasar,
        harga_beli: toNum(form.harga_beli),
        jumlah_beli: toNum(form.jumlah_beli),
        satuan_input: form.satuan_input,
      }),
    onSuccess: (r) => {
      toast(`${r.data.nama} disimpan.`);
      setForm({ ...emptyBahan, tipe: form.tipe, satuan_dasar: form.satuan_dasar, satuan_input: form.satuan_input });
      qc.invalidateQueries({ queryKey: ["bahan"] });
    },
  });
  const err = add.error instanceof ApiError ? add.error : null;
  const items = list.data?.data ?? [];

  return (
    <Card className="p-5 sm:p-8">
      <h1 className="text-2xl font-bold">Catat bahan dan kemasan</h1>
      <p className="mt-1 text-teks-2">
        Isi seperti di nota belanja: harga dan jumlah yang dibeli. Kami mengubahnya menjadi harga per gram, ml, atau pcs.
      </p>
      <BahanForm form={form} setForm={setForm} err={err} />
      <div className="mt-4 flex justify-end">
        <Button variant="secondary" onClick={() => add.mutate()} loading={add.isPending}>
          <Plus className="h-4 w-4" aria-hidden /> Simpan bahan
        </Button>
      </div>
      {items.length > 0 && (
        <ul className="mt-6 divide-y divide-garis rounded-xl border border-garis">
          {items.map((b) => (
            <li key={b.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
              <span>
                {b.nama} <span className="text-teks-2">· {b.tipe}</span>
              </span>
              <span className="tabular text-teks-2">
                {b.harga_per_satuan !== null ? `${rupiah(b.harga_per_satuan, { detail: true })}/${b.satuan_dasar}` : "harga belum dicatat"}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex justify-end">
        <Button size="lg" onClick={onDone} disabled={items.length === 0}>
          Lanjut ke produk
        </Button>
      </div>
    </Card>
  );
}

function StepProduk({ onDone, onSkip }: { onDone: (p: Produk) => void; onSkip: () => void }) {
  const [form, setForm] = useState({ nama: "", unit_per_batch: "", harga_jual: "", biaya_platform_persen: "0" });
  const save = useMutation({
    mutationFn: () =>
      api.post<{ data: Produk }>("/produk", {
        nama: form.nama,
        unit_per_batch: toNum(form.unit_per_batch),
        harga_jual: toNum(form.harga_jual),
        biaya_platform_persen: toNum(form.biaya_platform_persen) ?? 0,
      }),
    onSuccess: (r) => onDone(r.data),
  });
  const err = save.error instanceof ApiError ? save.error : null;
  return (
    <Card className="p-5 sm:p-8">
      <h1 className="text-2xl font-bold">Produk pertama Anda</h1>
      <p className="mt-1 text-teks-2">Setelah ini Anda menyusun resepnya, lalu modal per bungkus langsung terhitung.</p>
      <form
        className="mt-6 grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <ProdukFields form={form} setForm={setForm} err={err} />
        <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onSkip}>
            Nanti saja
          </Button>
          <Button type="submit" size="lg" loading={save.isPending}>
            Buat produk dan susun resep
          </Button>
        </div>
      </form>
    </Card>
  );
}

