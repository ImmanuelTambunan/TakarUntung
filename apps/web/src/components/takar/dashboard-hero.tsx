import Link from "next/link";
import { ReceiptText, Tag } from "lucide-react";
import type { Status } from "@/lib/types";
import { persen, rupiah } from "@/lib/format";
import { buttonClass } from "@/components/ui/button";

function sapaan() {
  const h = new Date().getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

const seg: { key: Status; label: string; color: string }[] = [
  { key: "sehat", label: "Sehat", color: "bg-[#3CC48A]" },
  { key: "tipis", label: "Tipis", color: "bg-emas" },
  { key: "rugi", label: "Rugi", color: "bg-[#F06A6A]" },
  { key: "belum_ada_resep", label: "Belum ada resep", color: "bg-white/25" },
];

/** Panel pembuka dashboard: sapaan, komposisi kesehatan produk, dan angka 30 hari. */
export function DashboardHero({
  nama,
  counts,
  total,
  target,
  laba,
  omzet,
  isOwner,
}: {
  nama: string;
  counts: Record<Status, number>;
  total: number;
  target: number;
  laba?: number;
  omzet?: number;
  isOwner: boolean;
}) {
  const sehatPct = total ? Math.round((counts.sehat / total) * 100) : 0;
  return (
    <section className="relative overflow-hidden rounded-3xl bg-ocean p-5 text-white shadow-lift sm:p-7" aria-label="Ringkasan usaha">
      <HeroWaves />
      <div className="relative grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-end">
        <div className="min-w-0">
          <p className="text-sm text-white/70">{sapaan()},</p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-white sm:text-[34px] sm:leading-tight">{nama}</h1>
          <p className="mt-2 max-w-md text-sm text-white/75 sm:text-base">
            <strong className="text-emas">{sehatPct}%</strong> produk Anda sudah mencapai target margin {persen(target, 0)}. Pantau yang menipis sebelum
            berubah rugi.
          </p>

          <div className="mt-5">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/10" role="img" aria-label="Komposisi status produk">
              {seg.map((s) =>
                counts[s.key] ? (
                  <span
                    key={s.key}
                    className={`${s.color} h-full origin-left animate-grow-x border-r-2 border-[#0b2a43] last:border-r-0`}
                    style={{ width: `${(counts[s.key] / total) * 100}%` }}
                  />
                ) : null,
              )}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/80">
              {seg.map((s) => (
                <li key={s.key} className="inline-flex items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${s.color}`} aria-hidden />
                  {s.label} <strong className="tabular text-white">{counts[s.key] ?? 0}</strong>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <HeroStat label="Laba kotor 30 hari" value={laba === undefined ? "…" : rupiah(laba)} />
          <HeroStat label="Omzet 30 hari" value={omzet === undefined ? "…" : rupiah(omzet)} />
          {isOwner && (
            <div className="col-span-2 flex flex-wrap gap-2">
              <Link href="/bahan" className={buttonClass("gold", "md", "flex-1 whitespace-nowrap px-3")}>
                <Tag className="h-4 w-4" aria-hidden /> Harga bahan
              </Link>
              <Link
                href="/penjualan"
                className={buttonClass("ghost", "md", "flex-1 whitespace-nowrap border border-white/20 px-3 !text-white hover:!bg-white/10")}
              >
                <ReceiptText className="h-4 w-4" aria-hidden /> Penjualan
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-3 backdrop-blur sm:p-4">
      <p className="text-xs text-white/65">{label}</p>
      <p className="mt-1 truncate font-display text-base font-bold tabular text-white sm:text-2xl">{value}</p>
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
