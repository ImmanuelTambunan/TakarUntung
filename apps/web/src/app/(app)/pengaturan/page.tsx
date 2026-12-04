"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, HandCoins, Monitor, Moon, Sun, Trash2, UserPlus } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { User, Usaha } from "@/lib/types";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, toNum } from "@/components/ui/field";
import { Card, PageHeader, Skeleton } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { setTema, titikDari, useTema, type PilihanTema } from "@/lib/tema";
import { InstallCard } from "@/components/pwa/install-card";
import { rupiah } from "@/lib/format";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { KatalogCard } from "@/components/takar/katalog-settings";

type Bagian = "usaha" | "katalog" | "akun";

export default function PengaturanPage() {
  const { usaha } = useAuth();
  // tautan /pengaturan#katalog langsung membuka tab katalog; aman dari beda hidrasi karena
  // halaman baru dirender setelah data usaha dimuat di klien
  const [bagian, setBagian] = useState<Bagian>(() => (typeof window !== "undefined" && window.location.hash === "#katalog" ? "katalog" : "usaha"));
  if (!usaha) return <Skeleton className="h-96" />;
  return (
    <>
      <PageHeader eyebrow="Usaha" title="Pengaturan" description="Atur data usaha, katalog online untuk pembeli, dan akun staf." />
      <div className="mb-5">
        <Tabs
          label="Bagian pengaturan"
          value={bagian}
          onChange={setBagian}
          tabs={[
            { value: "usaha", label: "Usaha" },
            { value: "katalog", label: "Katalog online" },
            { value: "akun", label: "Akun & tampilan" },
          ]}
        />
      </div>
      <div className="max-w-3xl">
        {bagian === "usaha" && <UsahaForm usaha={usaha} />}
        {bagian === "katalog" && <KatalogCard usaha={usaha} />}
        {bagian === "akun" && (
          <div className="flex flex-col gap-6">
            <TampilanCard />
            <StafCard />
            <InstallCard />
            <DataCard />
          </div>
        )}
      </div>
    </>
  );
}

function UsahaForm({ usaha }: { usaha: Usaha }) {
  const { setUsaha } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const jenis = useQuery({
    queryKey: ["jenis-usaha"],
    queryFn: () => api.get<{ data: { value: string; label: string }[] }>("/meta/jenis-usaha"),
    staleTime: Infinity,
  });
  const [form, setForm] = useState({
    nama: usaha.nama,
    jenis: usaha.jenis,
    kota: usaha.kota ?? "",
    target_margin: String(usaha.target_margin),
    tarif_tenaga_per_menit: String(usaha.tarif_tenaga_per_menit),
    biaya_tetap_bulanan: String(usaha.biaya_tetap_bulanan),
    pembulatan_harga: String(usaha.pembulatan_harga),
  });
  const save = useMutation({
    mutationFn: () =>
      api.put<{ data: Usaha & { produk_dihitung_ulang: number } }>("/usaha", {
        nama: form.nama,
        jenis: form.jenis,
        kota: form.kota,
        target_margin: toNum(form.target_margin),
        tarif_tenaga_per_menit: toNum(form.tarif_tenaga_per_menit),
        biaya_tetap_bulanan: toNum(form.biaya_tetap_bulanan),
        pembulatan_harga: toNum(form.pembulatan_harga),
      }),
    onSuccess: (r) => {
      setUsaha(r.data);
      qc.invalidateQueries();
      toast(r.data.produk_dihitung_ulang > 0 ? `Pengaturan disimpan. ${r.data.produk_dihitung_ulang} produk dihitung ulang.` : "Pengaturan usaha disimpan.");
    },
  });
  const err = save.error instanceof ApiError ? save.error : null;
  const f = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <Card className="p-4 sm:p-6">
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Nama usaha" error={err?.field("nama")} className="sm:col-span-2">
          {(p) => <Input {...p} value={form.nama} onChange={f("nama")} />}
        </Field>
        <Field label="Jenis usaha" error={err?.field("jenis")}>
          {(p) => (
            <Select {...p} value={form.jenis} onChange={f("jenis")}>
              {jenis.data?.data.map((j) => (
                <option key={j.value} value={j.value}>
                  {j.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Kota" error={err?.field("kota")}>
          {(p) => <Input {...p} value={form.kota} onChange={f("kota")} />}
        </Field>
        <Field
          label="Target untung"
          error={err?.field("target_margin")}
          help="Persen untung dari harga jual yang Anda inginkan, mis. 30%."
          className="sm:col-span-2"
        >
          {(p) => <Input {...p} inputMode="decimal" suffix="%" value={form.target_margin} onChange={f("target_margin")} />}
        </Field>
        <details
          className="group rounded-xl border border-garis sm:col-span-2"
          open={!!(err?.field("tarif_tenaga_per_menit") || err?.field("biaya_tetap_bulanan") || err?.field("pembulatan_harga"))}
        >
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-arus [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Pengaturan hitungan lanjutan (upah, biaya tetap, pembulatan)</span>
            <span className="hidden group-open:inline">Tutup pengaturan lanjutan</span>
          </summary>
          <div className="grid gap-4 border-t border-garis p-4 sm:grid-cols-2">
            <Field label="Upah tenaga per menit" error={err?.field("tarif_tenaga_per_menit")} help="Mengubahnya menghitung ulang semua produk.">
              {(p) => <Input {...p} inputMode="numeric" prefix="Rp" value={form.tarif_tenaga_per_menit} onChange={f("tarif_tenaga_per_menit")} />}
            </Field>
            <UpahLayak perMenit={toNum(form.tarif_tenaga_per_menit)} />
            <Field label="Biaya tetap per bulan" error={err?.field("biaya_tetap_bulanan")} help="Sewa, gaji tetap, cicilan. Untuk target jual per bulan.">
              {(p) => <Input {...p} inputMode="numeric" prefix="Rp" value={form.biaya_tetap_bulanan} onChange={f("biaya_tetap_bulanan")} />}
            </Field>
            <Field label="Pembulatan harga saran" error={err?.field("pembulatan_harga")} help="Harga saran dibulatkan ke atas ke kelipatan ini.">
              {(p) => <Input {...p} inputMode="numeric" prefix="Rp" value={form.pembulatan_harga} onChange={f("pembulatan_harga")} />}
            </Field>
          </div>
        </details>
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" loading={save.isPending}>
            Simpan pengaturan
          </Button>
        </div>
      </form>
    </Card>
  );
}

function StafCard() {
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ nama: "", email: "", password: "" });
  const list = useQuery({
    queryKey: ["staf"],
    queryFn: () => api.get<{ data: User[] }>("/staf"),
  });
  const add = useMutation({
    mutationFn: () => api.post<{ data: User }>("/staf", form),
    onSuccess: (r) => {
      toast(`Akun staf ${r.data.nama} dibuat. Staf hanya dapat mencatat penjualan dan melihat daftar produk.`);
      qc.invalidateQueries({ queryKey: ["staf"] });
      setForm({ nama: "", email: "", password: "" });
      setOpen(false);
    },
  });
  const del = useMutation({
    mutationFn: (id: string) => api.del(`/staf/${id}`),
    onSuccess: () => {
      toast("Akun staf dihapus.");
      qc.invalidateQueries({ queryKey: ["staf"] });
    },
  });
  const err = add.error instanceof ApiError ? add.error : null;
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Akun staf</h2>
        <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
          <UserPlus className="h-4 w-4" aria-hidden /> Tambah
        </Button>
      </div>
      <p className="mt-1 text-sm text-teks-2">Staf dapat mencatat penjualan, tetapi tidak dapat mengubah bahan, resep, harga, atau pengaturan.</p>
      <ul className="mt-3 divide-y divide-garis">
        {list.data?.data.map((u) => (
          <li key={u.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
            <span className="min-w-0">
              <span className="block truncate font-medium">{u.nama}</span>
              <span className="block truncate text-xs text-teks-2">
                {u.email} · {u.role === "owner" ? "Pemilik" : "Staf"}
              </span>
            </span>
            {u.role === "staff" && (
              <button
                onClick={() => del.mutate(u.id)}
                className="rounded-lg p-1.5 text-teks-2 hover:bg-rugi-50 hover:text-rugi"
                aria-label={`Hapus akun ${u.nama}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <Modal open={open} onClose={() => setOpen(false)} title="Tambah akun staf">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
        >
          <Field label="Nama" error={err?.field("nama")}>
            {(p) => <Input {...p} value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} />}
          </Field>
          <Field label="Email" error={err?.field("email")}>
            {(p) => <Input {...p} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
          </Field>
          <Field label="Kata sandi awal" error={err?.field("password")} help="Minimal 8 karakter. Sampaikan ke staf secara langsung.">
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            )}
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={add.isPending}>
              Buat akun
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}

function DataCard() {
  const { signOut } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [teks, setTeks] = useState("");
  const hapus = useMutation({
    mutationFn: () => api.del("/akun"),
    onSuccess: async () => {
      await signOut();
      router.replace("/?akun=dihapus");
    },
  });
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Data dan privasi</h2>
      <div className="mt-3 flex flex-col gap-2">
        <Button
          variant="secondary"
          onClick={() =>
            api.download("/laporan/produk.csv", `takaruntung-produk.csv`).then(
              () => toast("Ringkasan produk diunduh sebagai CSV."),
              () => toast("Gagal mengunduh CSV.", "error"),
            )
          }
        >
          <Download className="h-4 w-4" aria-hidden /> Unduh ringkasan produk (CSV)
        </Button>
        <Button variant="ghost" className="text-rugi hover:bg-rugi-50 hover:text-rugi" onClick={() => setConfirm(true)}>
          <Trash2 className="h-4 w-4" aria-hidden /> Hapus akun dan semua data
        </Button>
      </div>
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Hapus akun dan semua data?"
        description="Usaha, bahan, produk, resep, penjualan, dan akun staf dihapus permanen."
      >
        <Field label='Ketik "HAPUS" untuk melanjutkan'>{(p) => <Input {...p} value={teks} onChange={(e) => setTeks(e.target.value)} />}</Field>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            Batal
          </Button>
          <Button variant="danger" disabled={teks !== "HAPUS"} loading={hapus.isPending} onClick={() => hapus.mutate()}>
            Hapus permanen
          </Button>
        </div>
      </Modal>
    </Card>
  );
}

/** Menerjemahkan tarif per menit ke upah per jam dan per hari agar pemilik menilai kelayakannya (SDG 8). */
function UpahLayak({ perMenit }: { perMenit?: number | null }) {
  if (!perMenit || perMenit <= 0) return null;
  return (
    <div className="flex gap-3 rounded-xl border border-arus/20 bg-arus-50/60 p-3 text-sm sm:col-span-2">
      <HandCoins className="mt-0.5 h-5 w-5 shrink-0 text-arus" aria-hidden />
      <p className="text-teks">
        Setara <strong className="tabular">{rupiah(perMenit * 60)}</strong> per jam atau <strong className="tabular">{rupiah(perMenit * 60 * 8)}</strong> per
        hari kerja 8 jam. Tenaga Anda dan staf dihitung sebagai modal, jadi upahnya ikut tertutup harga jual. Bandingkan dengan upah minimum daerah Anda.
      </p>
    </div>
  );
}

const PILIHAN_TEMA: { value: PilihanTema; label: string; icon: typeof Sun }[] = [
  { value: "terang", label: "Terang", icon: Sun },
  { value: "gelap", label: "Gelap", icon: Moon },
  { value: "sistem", label: "Ikuti HP/laptop", icon: Monitor },
];

function TampilanCard() {
  const { pilihan } = useTema();
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Tampilan</h2>
      <p className="mt-1 text-sm text-teks-2">Mode gelap lebih nyaman di malam hari. Pilihan disimpan di perangkat ini.</p>
      <div role="radiogroup" aria-label="Mode tampilan" className="mt-3 grid grid-cols-3 gap-2">
        {PILIHAN_TEMA.map((t) => {
          const on = pilihan === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={(e) => setTema(t.value, titikDari(e.currentTarget))}
              className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-sm font-semibold transition-colors ${
                on ? "border-arus bg-arus-50 text-arus-700 ring-2 ring-arus/20" : "border-garis text-teks-2 hover:border-arus/40 hover:text-laut"
              }`}
            >
              <t.icon className="h-5 w-5" aria-hidden />
              {t.label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
