import Link from "next/link";
import { CircleCheck, AlertCircle, TrendingDown, ChevronRight } from "lucide-react";
import type { Status } from "@/lib/types";

const cards: {
  status: Exclude<Status, "belum_ada_resep">;
  label: string;
  desc: string;
  icon: React.ElementType;
  tone: string;
  bar: string;
  glow: string;
}[] = [
  { status: "sehat", label: "Sehat", desc: "Margin mencapai target", icon: CircleCheck, tone: "text-sehat bg-sehat-50", bar: "bg-sehat", glow: "from-sehat/10" },
  { status: "tipis", label: "Tipis", desc: "Untung, tapi di bawah target", icon: AlertCircle, tone: "text-tipis bg-tipis-50", bar: "bg-tipis", glow: "from-tipis/10" },
  { status: "rugi", label: "Rugi", desc: "Harga jual di bawah modal", icon: TrendingDown, tone: "text-rugi bg-rugi-50", bar: "bg-rugi", glow: "from-rugi/10" },
];

/** Kartu Ringkasan: dapat diklik menuju daftar produk terfilter (Bab VI). */
export function SummaryCards({ counts }: { counts: Record<Status, number> }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="stagger grid grid-cols-3 gap-3 sm:gap-4">
      {cards.map((c) => {
        const n = counts[c.status] ?? 0;
        return (
          <Link
            key={c.status}
            href={`/produk?status=${c.status}`}
            className={`card card-hover group relative flex flex-col gap-2 overflow-hidden bg-gradient-to-br ${c.glow} to-white to-60% p-3 sm:p-5`}
            aria-label={`${n} produk ${c.label}. Lihat daftarnya`}
          >
            <span className="flex items-center justify-between">
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${c.tone}`}>
                <c.icon className="h-4.5 w-4.5" aria-hidden />
              </span>
              <ChevronRight className="hidden h-4 w-4 text-teks-2/50 transition-transform group-hover:translate-x-0.5 group-hover:text-arus sm:block" aria-hidden />
            </span>
            <span className="flex items-baseline gap-1.5">
              <span className="font-display text-3xl font-extrabold tabular text-laut sm:text-4xl">{n}</span>
              <span className="hidden text-xs text-teks-2 sm:inline">produk</span>
            </span>
            <span>
              <span className="block text-sm font-semibold text-laut">{c.label}</span>
              <span className="hidden text-xs text-teks-2 sm:block">{c.desc}</span>
            </span>
            <span className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-laut/5" aria-hidden>
              <span className={`block h-full origin-left animate-grow-x rounded-full ${c.bar}`} style={{ width: `${(n / total) * 100}%` }} />
            </span>
          </Link>
        );
      })}
    </div>
  );
}
