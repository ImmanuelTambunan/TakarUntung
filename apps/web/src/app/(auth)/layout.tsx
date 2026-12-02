import Link from "next/link";
import { Wordmark } from "@/components/takar/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Link href="/" className="w-fit" aria-label="Kembali ke beranda">
          <Wordmark />
        </Link>
        <main id="konten" className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>
      <aside className="relative hidden overflow-hidden bg-laut lg:block" aria-hidden>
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
        <line x1="0" x2="400" y1="250" y2="250" stroke="#F2B84B" strokeWidth="2" strokeDasharray="6 8" />
        <text x="16" y="242" fill="#F2B84B" fontSize="12" fontFamily="sans-serif">target margin</text>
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
      <div className="relative max-w-md">
        <p className="font-display text-3xl font-bold leading-tight">Selami angkanya sebelum menetapkan harga.</p>
        <p className="mt-3 text-white/75">
          TakarUntung menghitung modal per produk dari resep, tenaga, overhead, dan kemasan, lalu menunjukkan produk mana yang
          mulai tenggelam saat harga bahan naik.
        </p>
      </div>
    </div>
  );
}
