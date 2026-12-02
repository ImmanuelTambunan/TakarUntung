import Link from "next/link";
import { CircleCheck, AlertCircle, TrendingDown } from "lucide-react";
import type { Status } from "@/lib/types";

const cards: { status: Exclude<Status, "belum_ada_resep">; label: string; desc: string; icon: React.ElementType; tone: string }[] = [
  { status: "sehat", label: "Sehat", desc: "Margin mencapai target", icon: CircleCheck, tone: "text-sehat bg-sehat-50" },
  { status: "tipis", label: "Tipis", desc: "Untung, tapi di bawah target", icon: AlertCircle, tone: "text-tipis bg-tipis-50" },
  { status: "rugi", label: "Rugi", desc: "Harga jual di bawah modal", icon: TrendingDown, tone: "text-rugi bg-rugi-50" },
];

/** Kartu Ringkasan: dapat diklik menuju daftar produk terfilter (Bab VI). */
export function SummaryCards({ counts }: { counts: Record<Status, number> }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {cards.map((c) => (
        <Link
          key={c.status}
          href={`/produk?status=${c.status}`}
          className="card group flex flex-col gap-2 p-3 transition-shadow hover:shadow-md sm:p-5"
          aria-label={`${counts[c.status] ?? 0} produk ${c.label}. Lihat daftarnya`}
        >
          <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${c.tone}`}>
            <c.icon className="h-4 w-4" aria-hidden />
          </span>
          <span className="font-display text-3xl font-bold tabular text-laut sm:text-4xl">{counts[c.status] ?? 0}</span>
          <span>
            <span className="block text-sm font-semibold text-laut">{c.label}</span>
            <span className="hidden text-xs text-teks-2 sm:block">{c.desc}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
