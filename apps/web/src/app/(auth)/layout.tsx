import Link from "next/link";
import { TemaToggle } from "@/components/ui/tema-toggle";
import { Wordmark } from "@/components/takar/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col bg-buih-soft px-4 py-6 sm:px-10">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="w-fit" aria-label="Kembali ke beranda">
            <Wordmark />
          </Link>
          <TemaToggle />
        </div>
        <main id="konten" className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md animate-fade-up">{children}</div>
        </main>
      </div>
      <aside className="relative hidden overflow-hidden bg-dasar lg:block" aria-hidden>
        <DepthPanel />
      </aside>
    </div>
  );
}

function DepthPanel() {
  return (
    <div className="absolute inset-0 flex flex-col justify-end p-12 text-white">
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 400 600">
        <defs>
          <linearGradient id="deep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0E7C86" />
            <stop offset="0.55" stopColor="#0B2A43" />
            <stop offset="1" stopColor="#06182A" />
          </linearGradient>
        </defs>
        <rect width="400" height="600" fill="url(#deep)" />
        <path d="M0 60 C80 40 160 80 240 60 S360 40 400 55" stroke="#ffffff" strokeOpacity="0.18" fill="none" strokeWidth="2" />
        <path d="M0 90 C90 72 170 108 250 88 S350 74 400 86" stroke="#ffffff" strokeOpacity="0.1" fill="none" strokeWidth="2" />
        {[
          [70, 140, 6],
          [300, 190, 4],
          [210, 330, 5],
          [120, 420, 3],
          [330, 470, 6],
        ].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="none" stroke="#CFEDEF" strokeOpacity="0.5" strokeWidth="1.5" />
        ))}
      </svg>
      <div className="absolute inset-x-0 top-[41%] border-t-2 border-dashed border-emas/80">
        <span className="absolute -top-6 left-8 text-xs font-semibold tracking-wide text-emas">target margin 30%</span>
      </div>
      <div className="absolute left-[12%] top-[22%] animate-float">
        <GlassCard title="Keripik Tempe Pedas" value="31,67%" note="Sehat" tone="text-[#5fe0a5]" />
      </div>
      <div className="absolute right-[10%] top-[50%] animate-float [animation-delay:1.5s]">
        <GlassCard title="Keripik Tempe Original" value="4,72%" note="Tipis" tone="text-emas" />
      </div>
      <div className="relative max-w-md">
        <p className="font-display text-4xl font-extrabold leading-tight">Selami angkanya sebelum menetapkan harga.</p>
        <p className="mt-3 text-white/75">
          TakarUntung menghitung modal per produk dari resep, tenaga, overhead, dan kemasan, lalu menunjukkan produk mana yang
          mulai tenggelam saat harga bahan naik.
        </p>
      </div>
    </div>
  );
}

function GlassCard({ title, value, note, tone }: { title: string; value: string; note: string; tone: string }) {
  return (
    <div className="w-56 rounded-2xl border border-white/15 bg-white/10 p-4 shadow-2xl backdrop-blur-md">
      <p className="text-xs text-white/70">{title}</p>
      <div className="mt-1 flex items-baseline justify-between">
        <span className="font-display text-2xl font-bold text-white">{value}</span>
        <span className={`text-xs font-semibold ${tone}`}>{note}</span>
      </div>
      <p className="mt-1 text-[10px] uppercase tracking-wider text-white/45">margin · data dummy</p>
    </div>
  );
}
