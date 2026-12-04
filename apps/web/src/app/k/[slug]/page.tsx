"use client";

import { useEffect, useMemo, useState } from "react";
import { TemaToggle } from "@/components/ui/tema-toggle";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { MapPin, MessageCircle, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { KatalogPublik } from "@/lib/types";
import { rupiah } from "@/lib/format";
import { formatWa, pesanWhatsapp, waLink, type Keranjang } from "@/lib/katalog";
import { Logo } from "@/components/takar/logo";
import { SeabedArt, Skeleton } from "@/components/ui/misc";
import { Textarea } from "@/components/ui/field";

/** Katalog publik (KTL-01): pembeli memilih produk lalu memesan lewat WhatsApp usaha. */
export default function KatalogPage() {
  const { slug } = useParams<{ slug: string }>();
  const q = useQuery({
    queryKey: ["katalog-publik", slug],
    queryFn: () => api.get<{ data: KatalogPublik }>(`/publik/katalog/${encodeURIComponent(slug)}`),
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
  const [keranjang, setKeranjang] = useState<Keranjang>({});
  const [catatan, setCatatan] = useState("");
  const [buka, setBuka] = useState(false);

  useEffect(() => {
    if (!buka) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setBuka(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [buka]);

  const k = q.data?.data;
  const items = useMemo(
    () => (k ? k.produk.filter((p) => keranjang[p.id]).map((p) => ({ ...p, jumlah: keranjang[p.id] })) : []),
    [k, keranjang],
  );
  const jumlah = items.reduce((s, it) => s + it.jumlah, 0);
  const total = items.reduce((s, it) => s + it.jumlah * it.harga_jual, 0);
  const ubah = (id: string, d: number) =>
    setKeranjang((c) => {
      const n = Math.max(0, Math.min(99, (c[id] ?? 0) + d));
      const next = { ...c };
      if (n === 0) delete next[id];
      else next[id] = n;
      return next;
    });

  if (q.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8" role="status" aria-label="Memuat katalog">
        <Skeleton className="h-52 rounded-3xl" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      </div>
    );
  }
  if (!k) {
    return (
      <main id="konten" className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-buih-soft px-6 text-center">
        <SeabedArt />
        <h1 className="text-2xl font-extrabold">Katalog tidak ditemukan</h1>
        <p className="max-w-sm text-teks-2">Alamat katalog mungkin salah atau pemiliknya sedang menonaktifkan katalog.</p>
      </main>
    );
  }

  const wa = k.usaha.whatsapp;
  const href = wa && items.length ? waLink(wa, pesanWhatsapp(k.usaha.nama, items, catatan)) : undefined;

  return (
    <div className="min-h-dvh bg-buih-soft pb-32">
      <header className="relative overflow-hidden bg-ocean text-white">
        <svg className="pointer-events-none absolute -right-10 bottom-0 h-full w-2/3 opacity-15" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden>
          <path d="M0 80 C60 60 120 100 200 80 S340 60 400 80" fill="none" stroke="white" strokeWidth="1.2" />
          <path d="M0 130 C60 110 120 150 200 130 S340 110 400 130" fill="none" stroke="#F2B84B" strokeWidth="1.5" strokeDasharray="5 7" />
        </svg>
        <div className="relative mx-auto max-w-5xl px-4 pb-10 pt-6 sm:px-6 sm:pb-14">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emas">Katalog online</p>
            <TemaToggle onDark />
          </div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">{k.usaha.nama}</h1>
          {k.usaha.kota && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-white/75">
              <MapPin className="h-4 w-4" aria-hidden /> {k.usaha.kota}
            </p>
          )}
          {k.usaha.deskripsi && <p className="mt-3 max-w-2xl text-white/85 sm:text-lg">{k.usaha.deskripsi}</p>}
          {wa && (
            <a
              href={`https://wa.me/${wa}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20"
            >
              <MessageCircle className="h-4 w-4" aria-hidden /> {formatWa(wa)}
            </a>
          )}
        </div>
      </header>

      <main id="konten" className="mx-auto -mt-6 max-w-5xl px-4 sm:px-6">
        {k.produk.length === 0 ? (
          <div className="card flex flex-col items-center px-6 py-12 text-center">
            <SeabedArt />
            <p className="mt-4 font-semibold text-laut">Belum ada produk di katalog ini.</p>
          </div>
        ) : (
          <ul className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {k.produk.map((p) => {
              const n = keranjang[p.id] ?? 0;
              return (
                <li key={p.id} className={`card flex flex-col overflow-hidden transition-shadow ${n ? "ring-2 ring-arus/40" : ""}`}>
                  <ProdukArt nama={p.nama} />
                  <div className="flex flex-1 flex-col p-4">
                    <h2 className="font-display text-lg font-bold text-laut">{p.nama}</h2>
                    {p.deskripsi && <p className="mt-1 flex-1 text-sm text-teks-2">{p.deskripsi}</p>}
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="font-display text-xl font-extrabold tabular text-laut">{rupiah(p.harga_jual)}</span>
                      {n === 0 ? (
                        <button
                          type="button"
                          onClick={() => ubah(p.id, 1)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-arus px-4 text-sm font-semibold text-white shadow-sm transition-all hover:bg-arus-700 hover:shadow-glow active:scale-95"
                        >
                          <Plus className="h-4 w-4" aria-hidden /> Tambah
                        </button>
                      ) : (
                        <Stepper nama={p.nama} n={n} onMinus={() => ubah(p.id, -1)} onPlus={() => ubah(p.id, 1)} />
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-10 flex items-center justify-center gap-2 text-xs text-teks-2">
          <Logo className="h-5 w-5" /> Harga dihitung dengan{" "}
          <Link href="/" className="font-semibold text-arus hover:underline">
            TakarUntung
          </Link>
        </p>
      </main>

      {/* Bilah pesanan menempel di bawah */}
      {jumlah > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-garis/70 bg-permukaan/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_32px_-16px_rgb(11_42_67/0.35)] backdrop-blur-xl animate-rise">
          <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
            <button type="button" onClick={() => setBuka(true)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-arus-50 text-arus">
                <ShoppingBag className="h-5 w-5" aria-hidden />
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-emas px-1 text-[11px] font-bold text-dasar">
                  {jumlah}
                </span>
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-teks-2">{jumlah} item · lihat rincian</span>
                <span className="block font-display text-lg font-extrabold tabular text-laut">{rupiah(total)}</span>
              </span>
            </button>
            <WaButton href={href} />
          </div>
        </div>
      )}

      {buka && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-dasar/40 backdrop-blur-sm sm:items-center" onClick={() => setBuka(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-pesanan"
            className="w-full max-w-lg rounded-t-3xl bg-permukaan p-5 shadow-lift animate-rise sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="judul-pesanan" className="text-lg font-bold">
                Rincian pesanan
              </h2>
              <button type="button" onClick={() => setBuka(false)} className="rounded-lg p-1.5 text-teks-2 hover:bg-buih" aria-label="Tutup">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <ul className="mt-3 max-h-[45dvh] divide-y divide-garis overflow-y-auto">
              {items.map((it) => (
                <li key={it.id} className="py-3">
                  <span className="block font-semibold text-laut">{it.nama}</span>
                  <span className="mt-1 flex items-center gap-3">
                    <span className="flex-1 text-xs tabular text-teks-2">{rupiah(it.harga_jual)} per unit</span>
                    <Stepper nama={it.nama} n={it.jumlah} onMinus={() => ubah(it.id, -1)} onPlus={() => ubah(it.id, 1)} />
                    <span className="w-20 text-right font-semibold tabular">{rupiah(it.harga_jual * it.jumlah)}</span>
                  </span>
                </li>
              ))}
            </ul>
            <label className="mt-2 block text-sm font-medium text-laut" htmlFor="catatan">
              Catatan untuk penjual (opsional)
            </label>
            <Textarea id="catatan" className="mt-1.5 min-h-20" maxLength={200} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="mis. ambil sore, level pedas sedang" />
            <div className="mt-4 flex items-center justify-between border-t border-garis pt-4">
              <span className="text-teks-2">Total</span>
              <span className="font-display text-2xl font-extrabold tabular text-laut">{rupiah(total)}</span>
            </div>
            <div className="mt-4">
              <WaButton href={href} full />
            </div>
            <p className="mt-2 text-center text-xs text-teks-2">Pesanan dikirim sebagai pesan WhatsApp. Pembayaran dan pengiriman disepakati langsung dengan penjual.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Stepper({ nama, n, onMinus, onPlus }: { nama: string; n: number; onMinus: () => void; onPlus: () => void }) {
  const btn = "flex h-9 w-9 items-center justify-center rounded-lg text-laut transition-colors hover:bg-permukaan active:scale-90";
  return (
    <span className="inline-flex items-center gap-1 rounded-xl bg-buih p-0.5">
      <button type="button" className={btn} onClick={onMinus} aria-label={`Kurangi ${nama}`}>
        <Minus className="h-4 w-4" aria-hidden />
      </button>
      <span className="w-6 text-center font-bold tabular" aria-live="polite">
        {n}
      </span>
      <button type="button" className={btn} onClick={onPlus} aria-label={`Tambah ${nama}`}>
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </span>
  );
}

function WaButton({ href, full }: { href?: string; full?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-disabled={!href}
      className={`inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1fa855] px-5 font-semibold text-white shadow-sm transition-all hover:bg-[#178a45] active:scale-[0.97] aria-disabled:pointer-events-none aria-disabled:opacity-50 ${full ? "w-full" : ""}`}
    >
      <MessageCircle className="h-5 w-5" aria-hidden />
      <span>
        <span className={full ? "" : "hidden sm:inline"}>Pesan via </span>WhatsApp
      </span>
    </a>
  );
}

/** Sampul produk generatif: warna dari nama, tanpa foto (aset buatan sendiri). */
function ProdukArt({ nama }: { nama: string }) {
  let h = 0;
  for (const ch of nama) h = (h * 31 + ch.charCodeAt(0)) % 360;
  const hue = 160 + (h % 60); // rentang hijau-toska sesuai palet
  const inisial = nama
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return (
    <div
      className="relative flex h-28 items-center justify-center overflow-hidden dark:brightness-[0.62] dark:saturate-[1.6]"
      style={{ background: `linear-gradient(135deg, hsl(${hue} 45% 92%), hsl(${hue + 20} 55% 80%))` }}
      aria-hidden
    >
      <svg className="absolute inset-x-0 bottom-0 h-10 w-full" viewBox="0 0 200 40" preserveAspectRatio="none">
        <path d="M0 20 C40 8 80 32 120 18 S180 10 200 18 V40 H0Z" fill="#0E7C86" opacity="0.18" />
        <path d="M0 28 C50 20 90 38 140 28 S190 24 200 28 V40 H0Z" fill="#0B2A43" opacity="0.15" />
      </svg>
      <span className="relative font-display text-4xl font-extrabold text-laut/70">{inisial}</span>
      <span className="absolute right-6 top-5 h-2.5 w-2.5 rounded-full border-2 border-white/70" />
      <span className="absolute right-10 top-9 h-1.5 w-1.5 rounded-full border border-white/70" />
    </div>
  );
}
