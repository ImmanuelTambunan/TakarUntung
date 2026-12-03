import Link from "next/link";
import { ReceiptText, Tag } from "lucide-react";
import type { Status } from "@/lib/types";
import { rupiah } from "@/lib/format";
import { buttonClass } from "@/components/ui/button";

function sapaan() {
  const h = new Date().getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

/** Satu kalimat yang langsung bisa dipahami pemilik usaha. */
export function kalimatStatus(c: Record<Status, number>) {
  if (c.rugi > 0) return { teks: `${c.rugi} produk dijual rugi`, sub: "Harga jualnya lebih rendah dari modal. Cek di bawah.", tone: "rugi" as const };
  if (c.tipis > 0)
    return { teks: `${c.tipis} produk untungnya tipis`, sub: "Masih untung, tapi di bawah target Anda. Cek di bawah.", tone: "tipis" as const };
  return { teks: "Semua produk untung sehat", sub: "Untung tiap produk sudah sesuai target. Pertahankan!", tone: "sehat" as const };
}

const chip: { key: Status; label: string; dot: string }[] = [
  { key: "sehat", label: "Sehat", dot: "bg-[#3CC48A]" },
  { key: "tipis", label: "Tipis", dot: "bg-emas" },
  { key: "rugi", label: "Rugi", dot: "bg-[#F06A6A]" },
];

/** Panel pembuka dashboard: sapaan, satu pesan utama, dua angka, dua aksi. */
export function DashboardHero({
  nama,
  counts,
  laba,
  omzet,
}: {
  nama: string;
  counts: Record<Status, number>;
  laba?: number;
  omzet?: number;
}) {
  const s = kalimatStatus(counts);
  const warna = s.tone === "rugi" ? "text-[#FF9C9C]" : s.tone === "tipis" ? "text-emas" : "text-[#7BE0B3]";
  return (
    <section className="relative overflow-hidden rounded-3xl bg-ocean p-5 text-white shadow-lift sm:p-7" aria-label="Ringkasan usaha">
      <HeroWaves />
      <div className="relative grid gap-5 lg:grid-cols-[1.3fr_1fr] lg:items-end">
        <div className="min-w-0">
          <p className="text-sm text-white/70">
            {sapaan()}, {nama}
          </p>
          <h1 className={`mt-1 text-2xl font-extrabold tracking-tight sm:text-[32px] sm:leading-tight ${warna}`}>{s.teks}</h1>
          <p className="mt-1.5 max-w-md text-sm text-white/75">{s.sub}</p>
          <ul className="mt-4 flex flex-wrap gap-2 text-xs" aria-label="Jumlah produk per status">
            {chip.map((c) => (
              <li key={c.key}>
                <Link
                  href={`/produk?status=${c.key}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-white/85 hover:bg-white/15"
                >
                  <span className={`h-2 w-2 rounded-full ${c.dot}`} aria-hidden />
                  {c.label} <strong className="tabular text-white">{counts[c.key] ?? 0}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <HeroStat label="Untung 30 hari" value={laba === undefined ? "…" : rupiah(laba)} />
          <HeroStat label="Penjualan 30 hari" value={omzet === undefined ? "…" : rupiah(omzet)} />
          <Link href="/penjualan" className={buttonClass("gold", "md", "whitespace-nowrap px-3")}>
            <ReceiptText className="h-4 w-4" aria-hidden /> Catat jualan
          </Link>
          <Link
            href="/bahan"
            className={buttonClass("ghost", "md", "whitespace-nowrap border border-white/20 px-3 !text-white hover:!bg-white/10")}
          >
            <Tag className="h-4 w-4" aria-hidden /> Harga bahan
          </Link>
        </div>
      </div>
    </section>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-3 backdrop-blur sm:p-4">
      <p className="text-xs text-white/65">{label}</p>
      <p className="mt-1 truncate font-display text-lg font-bold tabular text-white sm:text-2xl">{value}</p>
    </div>
  );
}

function HeroWaves() {
  return (
    <svg className="pointer-events-none absolute -right-10 top-0 h-full w-[70%] opacity-20" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden>
      <path d="M0 60 C60 40 120 80 200 60 S340 40 400 60" fill="none" stroke="white" strokeWidth="1.2" />
      <path d="M0 100 C60 80 120 120 200 100 S340 80 400 100" fill="none" stroke="white" strokeWidth="1.2" />
      <path d="M0 140 C60 120 120 160 200 140 S340 120 400 140" fill="none" stroke="#F2B84B" strokeWidth="1.5" strokeDasharray="5 7" />
      <circle cx="320" cy="40" r="6" fill="none" stroke="white" strokeWidth="1.5" />
      <circle cx="350" cy="22" r="3.5" fill="none" stroke="white" strokeWidth="1.2" />
      <circle cx="300" cy="16" r="2" fill="none" stroke="white" strokeWidth="1" />
    </svg>
  );
}
