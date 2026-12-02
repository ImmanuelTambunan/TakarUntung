import Link from "next/link";
import { ArrowRight, Calculator, ChefHat, Waves, SlidersHorizontal } from "lucide-react";
import { Wordmark } from "@/components/takar/logo";
import { ButtonLink } from "@/components/ui/button";
import { DummyTag, StatusBadge } from "@/components/ui/misc";
import { MarginDepth } from "@/components/takar/margin-depth";

export default function Beranda() {
  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Wordmark />
        <nav className="flex items-center gap-2" aria-label="Akun">
          <ButtonLink href="/masuk" variant="ghost">
            Masuk
          </ButtonLink>
          <ButtonLink href="/daftar">Daftar</ButtonLink>
        </nav>
      </header>

      <main id="konten">
        <section className="relative overflow-hidden">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-2 lg:items-center lg:pt-16">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-arus-50 px-3 py-1 text-sm font-medium text-arus-700">
                Untuk UMKM makanan dan minuman
              </p>
              <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
                Tahu laba tiap produk, dan tahu kapan harus menaikkan harga.
              </h1>
              <p className="mt-4 max-w-xl text-lg text-teks-2">
                TakarUntung menghitung modal per produk (HPP) dari resep, tenaga, overhead, dan kemasan. Saat harga bahan naik, Anda langsung melihat produk mana
                yang berubah dari untung menjadi rugi.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="/daftar" size="lg">
                  Hitung modal produk saya <ArrowRight className="h-4 w-4" aria-hidden />
                </ButtonLink>
                <ButtonLink href="/masuk" size="lg" variant="secondary">
                  Coba akun demo
                </ButtonLink>
              </div>
            </div>
            <DominoPreview />
          </div>
        </section>

        <section className="bg-buih py-16" aria-labelledby="masalah">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 id="masalah" className="max-w-2xl text-3xl font-bold">
              Harga bahan naik, harga jual ditahan, laba hilang diam-diam.
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              <Fact
                text="Kenaikan harga plastik hingga 60% menekan margin UMKM, dan sebagian besar pelaku memilih tidak menaikkan harga jual."
                source="Kementerian UMKM via Bisnis.com, 9 Apr 2026"
              />
              <Fact
                text="Banyak pelaku hanya menghitung bahan baku, tanpa tenaga, gas, listrik, dan penyusutan alat; sebagian menjual di bawah HPP tanpa menyadarinya."
                source="Haerani dkk., Jurnal Dinamika Pengabdian 11(4), 2026 (studi lokal Maros)"
              />
              <Fact text="Baru sekitar 3,51% unit usaha UMKM yang memiliki laporan keuangan." source="OJK via InfoBank News, 11 Agu 2026" />
            </div>
          </div>
        </section>

        <section className="py-16" aria-labelledby="cara">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 id="cara" className="text-3xl font-bold">
              Cara kerjanya
            </h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Step n={1} icon={ChefHat} title="Susun resep" text="Takaran bahan dan kemasan, menit kerja, dan overhead per batch." />
              <Step n={2} icon={Calculator} title="Lihat HPP lengkap" text="Modal per unit dirinci per komponen, lengkap dengan laba dan margin." />
              <Step n={3} icon={Waves} title="Efek Domino Harga" text="Catat harga beli baru, semua produk yang memakainya dihitung ulang seketika." />
              <Step n={4} icon={SlidersHorizontal} title="Simulasikan" text="Coba kenaikan harga bahan atau harga jual baru tanpa mengubah data." />
            </ol>
          </div>
        </section>

        <section className="bg-laut py-14 text-white">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white">Rumusnya terbuka, bukan kotak hitam.</h2>
              <p className="mt-2 max-w-2xl font-mono text-sm text-white/80">
                HPP = (bahan + tenaga + overhead) ÷ unit per batch + kemasan · Harga saran = HPP ÷ (1 − target margin − biaya platform)
              </p>
            </div>
            <ButtonLink href="/daftar" variant="gold" size="lg">
              Mulai menghitung
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-teks-2 sm:flex-row sm:justify-between sm:px-6">
        <p>TakarUntung · TECHCOMFEST 2027</p>
        <Link href="/privasi" className="hover:text-laut">
          Kebijakan privasi
        </Link>
      </footer>
    </div>
  );
}

function Fact({ text, source }: { text: string; source: string }) {
  return (
    <figure className="card p-5">
      <blockquote className="text-teks">{text}</blockquote>
      <figcaption className="mt-3 text-xs text-teks-2">{source}</figcaption>
    </figure>
  );
}

function Step({ n, icon: Icon, title, text }: { n: number; icon: React.ElementType; title: string; text: string }) {
  return (
    <li className="card p-5">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-arus-50 text-arus">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-teks-2">Langkah {n}</p>
      <h3 className="mt-1 text-lg font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-teks-2">{text}</p>
    </li>
  );
}

/** Cuplikan Efek Domino memakai data DUMMY Bab VII PRD. */
function DominoPreview() {
  const rows = [
    { nama: "Minyak goreng naik", detail: "Rp18 → Rp21 per ml", hpp: "Rp7.675 → Rp7.900", margin: 2.22, status: "tipis" as const },
    { nama: "Kantong pouch naik", detail: "Rp700 → Rp910 per pcs", hpp: "Rp7.900 → Rp8.110", margin: -0.11, status: "rugi" as const },
  ];
  return (
    <div className="card relative p-5 shadow-xl shadow-laut/5 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="font-display font-semibold text-laut">Keripik Tempe Original</p>
        <DummyTag />
      </div>
      <p className="text-sm text-teks-2">Harga jual Rp9.000 · target margin 30%</p>
      <ol className="mt-5 flex flex-col gap-4">
        {rows.map((r, i) => (
          <li key={i} className="flex items-center gap-4 rounded-xl border border-garis p-4">
            <MarginDepth margin={r.margin} target={30} status={r.status} size="md" showLabel={false} />
            <div className="flex-1">
              <p className="text-sm font-medium text-laut">
                {i + 1}. {r.nama}
              </p>
              <p className="text-xs text-teks-2">{r.detail}</p>
              <p className="mt-1 text-sm tabular">HPP {r.hpp}</p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className={`font-display text-lg font-bold tabular ${r.margin < 0 ? "text-rugi" : "text-tipis"}`}>
                {r.margin.toLocaleString("id-ID")}%
              </span>
              <StatusBadge status={r.status} />
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 rounded-lg bg-emas-50 px-3 py-2 text-sm text-laut">
        Dua kenaikan kecil, laba <strong className="tabular">-Rp10</strong> per bungkus. Harga saran: <strong className="tabular">Rp14.000</strong>.
      </p>
    </div>
  );
}
