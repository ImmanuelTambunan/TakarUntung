import type { Status } from "@/lib/types";
import { persen } from "@/lib/format";

const fill: Record<Status, string> = {
  sehat: "from-[#2fb97a] to-sehat",
  tipis: "from-emas to-tipis",
  rugi: "from-[#f08080] to-rugi",
  belum_ada_resep: "from-garis to-garis",
};

/** Batang margin horizontal dengan penanda target emas. Skala 0 sampai max(target x 2, margin). */
export function MarginBar({ margin, target, status }: { margin: number | null; target: number; status: Status }) {
  const max = Math.max(target * 2, margin ?? 0, 10);
  const w = margin === null ? 0 : Math.max(0, Math.min(100, (margin / max) * 100));
  const t = (target / max) * 100;
  return (
    <div className="relative h-2 w-full rounded-full bg-laut/6" aria-hidden>
      <div className={`h-full origin-left animate-grow-x rounded-full bg-gradient-to-r ${fill[status]}`} style={{ width: `${w}%` }} />
      <span className="absolute -top-1 h-4 w-0.5 rounded-full bg-emas" style={{ left: `${t}%` }} title={`Target ${persen(target, 0)}`} />
    </div>
  );
}
