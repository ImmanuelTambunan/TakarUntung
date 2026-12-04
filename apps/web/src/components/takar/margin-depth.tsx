import { useId } from "react";
import type { Status } from "@/lib/types";
import { persen, statusLabel } from "@/lib/format";

/**
 * Indikator Kedalaman Margin — elemen khas TakarUntung (Bab VI PRD).
 *
 * Kolom air vertikal: permukaan (atas) berarti margin lebar, makin ke bawah makin dalam
 * dan gelap saat margin menipis. Garis emas menandai target margin. Di bawah nol
 * (laba negatif) kolom masuk ke "palung" berwarna merah.
 */
export function MarginDepth({
  margin,
  target,
  status,
  size = "md",
  showLabel = true,
  labelClassName = "flex",
}: {
  margin: number | null;
  target: number;
  status: Status;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  labelClassName?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const dims = { sm: { w: 14, h: 44 }, md: { w: 18, h: 64 }, lg: { w: 28, h: 140 } }[size];
  const top = Math.max(target * 2, 50); // margin di permukaan
  const floor = -20; // dasar palung
  const pos = (m: number) => {
    const clamped = Math.min(Math.max(m, floor), top);
    return ((top - clamped) / (top - floor)) * 100; // 0% = permukaan, 100% = dasar
  };
  const has = margin !== null && status !== "belum_ada_resep";
  const depth = has ? pos(margin) : 0;
  const targetPos = pos(target);
  const zeroPos = pos(0);
  const dotColor = { sehat: "#1B8F5A", tipis: "#B7791F", rugi: "#C73E3E", belum_ada_resep: "#4A5B6B" }[status];
  const label = has
    ? `Margin ${persen(margin)}, target ${persen(target, 0)}, status ${statusLabel[status]}`
    : "Margin belum dihitung karena resep belum ada";

  return (
    <div className="inline-flex items-center gap-2" role="img" aria-label={label}>
      <svg width={dims.w} height={dims.h} viewBox={`0 0 ${dims.w} ${dims.h}`} className="shrink-0 overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={`col-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#CFEDEF" />
            <stop offset={`${zeroPos / 100}`} stopColor="#0E7C86" />
            <stop offset={`${Math.min(zeroPos / 100 + 0.01, 1)}`} stopColor="#0B2A43" />
            <stop offset="1" stopColor="#3A1420" />
          </linearGradient>
          <clipPath id={`clip-${uid}`}>
            <rect x="0" y="0" width={dims.w} height={dims.h} rx={dims.w / 2} />
          </clipPath>
        </defs>
        <g clipPath={`url(#clip-${uid})`}>
          {/* kolom kosong */}
          <rect x="0" y="0" width={dims.w} height={dims.h} className="fill-[#EAF1F4] dark:fill-[#1A3242]" />
          {/* air sampai kedalaman margin */}
          {has && (
            <rect
              x="0"
              y="0"
              width={dims.w}
              height={(depth / 100) * dims.h}
              fill={`url(#col-${uid})`}
              style={{ transformOrigin: "top", animation: "var(--animate-sink)" }}
            />
          )}
        </g>
        {/* penanda target emas */}
        <line x1={-3} x2={dims.w + 3} y1={(targetPos / 100) * dims.h} y2={(targetPos / 100) * dims.h} stroke="#F2B84B" strokeWidth={2.5} strokeLinecap="round" />
        {/* posisi margin saat ini */}
        {has && <circle cx={dims.w / 2} cy={(depth / 100) * dims.h} r={dims.w / 2 - 2} fill="white" stroke={dotColor} strokeWidth={3} />}
      </svg>
      {showLabel && (
        <span className={`${labelClassName} flex-col leading-tight`}>
          <span className="text-base font-semibold tabular text-laut">{has ? persen(margin) : "–"}</span>
          <span className="text-xs text-teks-2">target {persen(target, 0)}</span>
        </span>
      )}
    </div>
  );
}
