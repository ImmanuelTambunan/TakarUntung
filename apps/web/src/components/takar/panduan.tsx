"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  CookingPot,
  FlaskConical,
  ReceiptText,
  Smartphone,
  Sparkles,
  Store,
  Waves,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

/** Panduan singkat untuk pengguna baru: muncul sekali setelah onboarding, bisa dibuka lagi kapan saja. */

const EVENT_BUKA = "takaruntung:panduan";
const kunci = (userId: string) => `takaruntung.panduan.${userId}`;

/** Buka panduan dari mana saja (tombol "?" di bilah atas, menu Lainnya). */
export function bukaPanduan() {
  window.dispatchEvent(new Event(EVENT_BUKA));
}

interface Langkah {
  icon: LucideIcon;
  judul: string;
  isi: string;
  tip?: string;
  href?: string;
  label?: string;
}

const LANGKAH_PEMILIK: Langkah[] = [
  {
    icon: Sparkles,
    judul: "Selamat datang di TakarUntung",
    isi: "TakarUntung menakar modal dan laba setiap produk Anda. Lima langkah singkat ini menunjukkan alur utamanya, kurang dari satu menit.",
    tip: "Panduan ini bisa dibuka lagi lewat tombol ? di bilah atas.",
  },
  {
    icon: Boxes,
    judul: "1. Catat bahan dan harga belinya",
    isi: "Masukkan bahan baku beserta harga dan satuan belinya. Saat harga di pasar naik, cukup ubah di sini, semua produk ikut terhitung ulang.",
    href: "/bahan",
    label: "Buka Bahan",
  },
  {
    icon: CookingPot,
    judul: "2. Susun resep tiap produk",
    isi: "Pilih bahan dan takarannya, tambahkan kemasan dan waktu kerja. HPP, margin, dan status Sehat, Tipis, atau Rugi dihitung otomatis.",
    tip: "Upah tenaga kerja ikut dihitung, supaya laba yang terlihat benar-benar laba.",
    href: "/produk",
    label: "Buka Produk",
  },
  {
    icon: Waves,
    judul: "3. Lihat efek domino harga bahan",
    isi: "Ubah harga satu bahan, lalu lihat seketika produk mana yang berubah dari untung menjadi rugi sebelum Anda kehilangan uang.",
    href: "/dampak",
    label: "Buka Dampak Harga",
  },
  {
    icon: FlaskConical,
    judul: "4. Simulasikan harga jual",
    isi: "Di halaman produk, buka tab Simulasi untuk mencoba harga baru atau target margin. Terapkan hanya bila hasilnya sudah pas.",
  },
  {
    icon: Store,
    judul: "5. Jual lewat katalog online",
    isi: "Aktifkan katalog di Pengaturan, bagikan tautannya, dan pelanggan memesan langsung ke WhatsApp Anda. Modal dan margin tidak pernah tampil di katalog.",
    href: "/pengaturan#katalog",
    label: "Atur katalog",
  },
  {
    icon: Smartphone,
    judul: "Pasang di ponsel",
    isi: "TakarUntung bisa dipasang di layar utama seperti aplikasi. Saat sinyal hilang, data terakhir tetap bisa dilihat; perubahan disimpan setelah tersambung lagi.",
    tip: "Cari tombol Pasang di menu Lainnya atau Pengaturan.",
  },
];

const LANGKAH_STAF: Langkah[] = [
  {
    icon: Sparkles,
    judul: "Selamat datang di TakarUntung",
    isi: "Sebagai staf, tugas utama Anda adalah mencatat penjualan harian agar pemilik usaha melihat laba yang nyata.",
    tip: "Panduan ini bisa dibuka lagi lewat tombol ? di bilah atas.",
  },
  {
    icon: ReceiptText,
    judul: "Catat penjualan",
    isi: "Pilih produk, isi jumlah terjual, lalu simpan. Laba dihitung dari harga dan modal yang sudah diatur pemilik.",
    href: "/penjualan",
    label: "Buka Penjualan",
  },
  {
    icon: CookingPot,
    judul: "Lihat daftar produk",
    isi: "Daftar produk menunjukkan harga jual dan status margin. Hanya pemilik yang bisa mengubah resep dan harga.",
    href: "/produk",
    label: "Buka Produk",
  },
  {
    icon: Smartphone,
    judul: "Pasang di ponsel",
    isi: "Pasang TakarUntung di layar utama lewat menu Lainnya. Saat sinyal hilang, data terakhir tetap bisa dilihat.",
  },
];

export function Panduan() {
  const { user, usaha, isOwner } = useAuth();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  const langkah = isOwner ? LANGKAH_PEMILIK : LANGKAH_STAF;

  // Tampil otomatis sekali per akun, setelah pemilik menyelesaikan onboarding.
  useEffect(() => {
    if (!user) return;
    if (isOwner && !usaha?.onboarding_selesai) return;
    let sudah = true;
    try {
      sudah = window.localStorage.getItem(kunci(user.id)) === "selesai";
    } catch {
      /* penyimpanan diblokir: jangan paksa panduan muncul terus */
    }
    if (sudah) return;
    const t = window.setTimeout(() => {
      setI(0);
      setOpen(true);
    }, 600);
    return () => window.clearTimeout(t);
  }, [user, usaha?.onboarding_selesai, isOwner]);

  useEffect(() => {
    const buka = () => {
      setI(0);
      setOpen(true);
    };
    window.addEventListener(EVENT_BUKA, buka);
    return () => window.removeEventListener(EVENT_BUKA, buka);
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const tutup = useCallback(() => {
    setOpen(false);
    if (user) {
      try {
        window.localStorage.setItem(kunci(user.id), "selesai");
      } catch {
        /* abaikan */
      }
    }
  }, [user]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, langkah.length - 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, langkah.length]);

  const s = langkah[Math.min(i, langkah.length - 1)]!;
  const akhir = i >= langkah.length - 1;

  return (
    <dialog
      ref={ref}
      onClose={tutup}
      onClick={(e) => {
        if (e.target === ref.current) tutup();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-3xl border-0 bg-permukaan p-0 text-teks shadow-2xl backdrop:bg-dasar/55 backdrop:backdrop-blur-[3px]"
      aria-labelledby="panduan-judul"
      aria-describedby="panduan-isi"
    >
      {open && (
        <div>
          <div className="relative overflow-hidden bg-ocean px-6 pb-7 pt-6 text-white">
            <Ombak />
            <div className="relative flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">
                Panduan singkat · {i + 1}/{langkah.length}
              </span>
              <button onClick={tutup} className="rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Tutup panduan">
                <X className="h-5 w-5" />
              </button>
            </div>
            <span
              key={i}
              className="relative mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-emas ring-1 ring-white/15 animate-fade-up"
              aria-hidden
            >
              <s.icon className="h-7 w-7" />
            </span>
          </div>

          <div key={i} className="px-6 pb-5 pt-5 animate-fade-up">
            <h2 id="panduan-judul" className="font-display text-xl font-bold text-laut">
              {s.judul}
            </h2>
            <p id="panduan-isi" className="mt-2 leading-relaxed text-teks-2">
              {s.isi}
            </p>
            {s.tip && <p className="mt-3 rounded-xl bg-emas-50 px-3 py-2 text-sm text-laut">{s.tip}</p>}
            {s.href && (
              <Link href={s.href} onClick={tutup} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-arus hover:underline">
                {s.label} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-garis px-6 py-4">
            <div className="flex gap-1.5" aria-hidden>
              {langkah.map((_, n) => (
                <span
                  key={n}
                  className={`h-1.5 rounded-full transition-all duration-300 ${n === i ? "w-6 bg-arus" : n < i ? "w-1.5 bg-arus/50" : "w-1.5 bg-garis"}`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              {i === 0 ? (
                <Button variant="ghost" size="sm" onClick={tutup}>
                  Lewati
                </Button>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => setI(i - 1)} aria-label="Langkah sebelumnya">
                  <ArrowLeft className="h-4 w-4" aria-hidden /> Kembali
                </Button>
              )}
              {akhir ? (
                <Button size="sm" variant="gold" onClick={tutup}>
                  Mulai pakai
                </Button>
              ) : (
                <Button size="sm" onClick={() => setI(i + 1)} autoFocus>
                  Lanjut <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

function Ombak() {
  return (
    <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full opacity-20" viewBox="0 0 400 64" preserveAspectRatio="none" aria-hidden>
      <path d="M0 24 C60 8 120 40 200 24 S340 8 400 24" fill="none" stroke="white" strokeWidth="1.5" />
      <path d="M0 48 C60 32 120 64 200 48 S340 32 400 48" fill="none" stroke="#F2B84B" strokeWidth="1.5" strokeDasharray="4 6" />
    </svg>
  );
}
