import { AlertCircle, CircleCheck, CircleDashed, TrendingDown, RefreshCw, HelpCircle } from "lucide-react";
import type { Status } from "@/lib/types";
import { statusLabel } from "@/lib/format";
import { Button } from "./button";

const statusStyle: Record<Status, string> = {
  sehat: "bg-sehat-50 text-sehat",
  tipis: "bg-tipis-50 text-tipis",
  rugi: "bg-rugi-50 text-rugi",
  belum_ada_resep: "bg-laut/5 text-teks-2",
};

const statusIcon: Record<Status, React.ElementType> = {
  sehat: CircleCheck,
  tipis: AlertCircle,
  rugi: TrendingDown,
  belum_ada_resep: CircleDashed,
};

/** Ikon status selalu disertai teks, tidak hanya warna (Bab VI). */
export function StatusBadge({ status, className = "" }: { status: Status; className?: string }) {
  const Icon = statusIcon[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ring-current/15 ${statusStyle[status]} ${className}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {statusLabel[status]}
    </span>
  );
}

export function Card({ className = "", children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`card ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 animate-fade-up sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-arus">{eyebrow}</p>}
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-[34px] sm:leading-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-teks-2 sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton-shimmer rounded-xl ${className}`} aria-hidden />;
}

/** Kerangka mengikuti bentuk konten saat memuat. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Memuat">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-20 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  art,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  art?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center animate-fade-up">
      <div className="mb-5 animate-float">{art ?? <SeabedArt />}</div>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-teks-2">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof Error ? error.message : "Terjadi galat.";
  return (
    <div className="card flex flex-col items-center gap-3 border-rugi/30 px-6 py-8 text-center" role="alert">
      <AlertCircle className="h-6 w-6 text-rugi" aria-hidden />
      <p className="max-w-md text-sm text-teks">{msg}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Coba lagi
        </Button>
      )}
    </div>
  );
}

/** Teks bantu untuk istilah akuntansi (mis. HPP). */
export function Hint({ children }: { children: React.ReactNode }) {
  return (
    <span className="group relative inline-flex align-middle">
      <button type="button" className="rounded-full text-teks-2 hover:text-arus" aria-label="Penjelasan">
        <HelpCircle className="h-4 w-4" aria-hidden />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-64 -translate-x-1/2 rounded-lg bg-dasar px-3 py-2 text-xs font-normal leading-relaxed text-white opacity-0 shadow-lg transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {children}
      </span>
    </span>
  );
}

export function DummyTag({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded border border-dashed border-teks-2/40 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-teks-2 ${className}`}
      title="Data contoh ilustrasi, bukan data pasar"
    >
      DUMMY
    </span>
  );
}

/** Ilustrasi sederhana buatan sendiri: dasar laut dengan gelembung. */
export function SeabedArt({ className = "h-24 w-40" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 96" className={className} aria-hidden>
      <defs>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E4F3F4" />
          <stop offset="1" stopColor="#B9DDE1" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="160" height="96" rx="14" fill="url(#sea)" />
      <path d="M0 78 C30 70 50 86 80 78 S130 70 160 80 V96 H0Z" fill="#0E7C86" opacity="0.25" />
      <path d="M0 86 C40 80 70 92 100 86 S140 82 160 88 V96 H0Z" fill="#0B2A43" opacity="0.35" />
      <circle cx="58" cy="44" r="5" fill="none" stroke="#0E7C86" strokeWidth="2" opacity="0.6" />
      <circle cx="70" cy="30" r="3" fill="none" stroke="#0E7C86" strokeWidth="2" opacity="0.5" />
      <circle cx="64" cy="18" r="2" fill="none" stroke="#0E7C86" strokeWidth="1.5" opacity="0.4" />
      <rect x="96" y="40" width="22" height="30" rx="4" fill="#fff" stroke="#0B2A43" strokeWidth="2" />
      <path d="M100 50 h14 M100 56 h10 M100 62 h12" stroke="#0B2A43" strokeWidth="2" strokeLinecap="round" />
      <circle cx="118" cy="40" r="6" fill="#F2B84B" />
    </svg>
  );
}
