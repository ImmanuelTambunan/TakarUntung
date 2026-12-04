import Link from "next/link";
import { TemaToggle } from "@/components/ui/tema-toggle";
import { ArrowRight, Calculator, ChefHat, Gauge, HandCoins, Smartphone, Store, Waves, SlidersHorizontal } from "lucide-react";
import { Wordmark } from "@/components/takar/logo";
import { ButtonLink } from "@/components/ui/button";
import { DummyTag, StatusBadge } from "@/components/ui/misc";
import { MarginDepth } from "@/components/takar/margin-depth";

export default function Beranda() {
  return (
    <div className="min-h-dvh bg-permukaan">
      <header className="sticky top-0 z-30 border-b border-transparent bg-permukaan/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Wordmark />
        <nav className="flex items-center gap-2" aria-label="Akun">
          <TemaToggle />
          <ButtonLink href="/masuk" variant="ghost">
            Masuk
          </ButtonLink>
          <ButtonLink href="/daftar">Daftar</ButtonLink>
        </nav>
        </div>
      </header>

      <main id="konten">
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute -left-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-arus/10 blur-3xl" aria-hidden />
          <div className="pointer-events-none absolute -right-32 top-20 h-[28rem] w-[28rem] rounded-full bg-emas/15 blur-3xl" aria-hidden />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:radial-gradient(#0b2a4314_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
            aria-hidden
          />
          <div className="relative mx-auto grid max-w-6xl gap-12 px-4 pb-20 pt-8 sm:px-6 lg:grid-cols-2 lg:items-center lg:pt-16">
            <div className="animate-fade-up">
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-arus/20 bg-permukaan/80 px-3 py-1 text-sm font-semibold text-arus-700 shadow-sm">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-arus opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-arus" />
                </span>
                Untuk UMKM makanan dan minuman
              </p>
              <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">
                Tahu laba tiap produk, dan tahu <span className="text-gradient-arus">kapan harus menaikkan harga.</span>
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
              <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-garis pt-6">
                <HeroStat value="4" label="komponen modal dihitung" />
                <HeroStat value="1 klik" label="semua produk dihitung ulang" />
                <HeroStat value="0" label="rumus tersembunyi" />
              </dl>
            </div>
            <div className="relative animate-fade-up [animation-delay:120ms]">
              <div className="absolute -inset-4 -z-0 rounded-[2rem] bg-gradient-to-br from-arus/20 via-transparent to-emas/25 blur-2xl" aria-hidden />
              <div className="relative animate-float">
                <DominoPreview />
              </div>
            </div>
          </div>
        </section>

        <section className="bg-buih-soft py-20" aria-labelledby="masalah">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-rugi">Masalahnya</p>
            <h2 id="masalah" className="max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">
              Harga bahan naik, harga jual ditahan, laba hilang diam-diam.
            </h2>
            <div className="stagger mt-10 grid gap-4 md:grid-cols-3">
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

        <section className="py-20" aria-labelledby="cara">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-arus">Solusinya</p>
            <h2 id="cara" className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Cara kerjanya
            </h2>
            <ol className="stagger mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
              <Step n={1} icon={ChefHat} title="Susun resep" text="Takaran bahan dan kemasan, menit kerja, dan overhead per batch." />
              <Step n={2} icon={Calculator} title="Lihat HPP lengkap" text="Modal per unit dirinci per komponen, lengkap dengan laba dan margin." />
              <Step n={3} icon={Waves} title="Efek Domino Harga" text="Catat harga beli baru, semua produk yang memakainya dihitung ulang seketika." />
              <Step n={4} icon={SlidersHorizontal} title="Simulasikan" text="Coba kenaikan harga bahan atau harga jual baru tanpa mengubah data." />
              <Step n={5} icon={Store} title="Jual lewat katalog" text="Bagikan tautan katalog. Pembeli memesan lewat WhatsApp dengan harga yang sudah aman." />
            </ol>
          </div>
        </section>

        <section className="bg-buih-soft py-20" aria-labelledby="dampak">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-tipis">Economy &amp; Digital Empowerment · SDG 8</p>
            <h2 id="dampak" className="max-w-3xl text-3xl font-extrabold tracking-tight sm:text-4xl">
              Menyelam ke inti angka usaha, supaya UMKM tumbuh dengan laba yang nyata.
            </h2>
            <p className="mt-3 max-w-2xl text-teks-2">
              TakarUntung mendigitalkan pekerjaan yang selama ini dikira-kira di buku tulis: menghitung modal, menetapkan harga, dan memantau dampak kenaikan
              harga bahan. Hasilnya mendukung pekerjaan layak dan pertumbuhan ekonomi lokal.
            </p>
            <ul className="stagger mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Pillar
                icon={Gauge}
                title="Efisiensi operasional"
                text="Modal per unit dihitung otomatis dari resep. Satu catatan harga beli memperbarui semua produk tanpa hitung ulang manual."
              />
              <Pillar
                icon={Store}
                title="Akses pasar yang aman"
                text="Katalog online dengan tombol pesan via WhatsApp, plus biaya platform pesan-antar yang ikut dihitung. Jualan daring tanpa diam-diam rugi."
              />
              <Pillar
                icon={HandCoins}
                title="Pekerjaan layak"
                text="Menit kerja dan tarif tenaga masuk ke modal. Upah pemilik dan staf ikut tertutup harga jual, bukan dikorbankan."
              />
              <Pillar
                icon={Smartphone}
                title="Inklusif"
                text="Berbahasa Indonesia, nyaman di ponsel murah, rumus terbuka, dan dapat dipakai bersama staf dengan akses terbatas."
              />
            </ul>
          </div>
        </section>

        <section className="px-4 pb-20 sm:px-6">
          <div className="relative mx-auto flex max-w-6xl flex-col items-start gap-6 overflow-hidden rounded-3xl bg-ocean px-6 py-12 text-white shadow-lift sm:px-10 md:flex-row md:items-center md:justify-between">
            <div className="relative">
              <h2 className="text-2xl font-extrabold text-white sm:text-3xl">Rumusnya terbuka, bukan kotak hitam.</h2>
              <p className="mt-3 max-w-2xl rounded-xl border border-white/10 bg-white/5 px-4 py-3 font-mono text-sm leading-relaxed text-white/85">
                HPP = (bahan + tenaga + overhead) ÷ unit per batch + kemasan · Harga saran = HPP ÷ (1 − target margin − biaya platform)
              </p>
            </div>
            <ButtonLink href="/daftar" variant="gold" size="lg" className="relative shrink-0">
              Mulai menghitung <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-col gap-2 border-t border-garis px-4 py-8 text-sm text-teks-2 sm:flex-row sm:justify-between sm:px-6">
        <p>TakarUntung · Web Application Competition TECHCOMFEST 2027 · Sub-Tema Economy &amp; Digital Empowerment</p>
        <Link href="/privasi" className="hover:text-laut">
          Kebijakan privasi
        </Link>
      </footer>
    </div>
  );
}

function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dt className="sr-only">{label}</dt>
      <dd className="font-display text-2xl font-extrabold text-laut">{value}</dd>
      <dd className="text-xs leading-snug text-teks-2">{label}</dd>
    </div>
  );
}

function Pillar({ icon: Icon, title, text }: { icon: React.ElementType; title: string; text: string }) {
  return (
    <li className="card card-hover p-6">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emas-50 text-tipis ring-1 ring-inset ring-emas/30">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <h3 className="mt-4 text-lg font-bold">{title}</h3>
      <p className="mt-1 text-sm text-teks-2">{text}</p>
    </li>
  );
}

function Fact({ text, source }: { text: string; source: string }) {
  return (
    <figure className="card card-hover relative p-6">
      <span className="absolute left-6 top-0 h-1 w-10 rounded-b-full bg-rugi/70" aria-hidden />
      <blockquote className="text-teks">{text}</blockquote>
      <figcaption className="mt-3 text-xs text-teks-2">{source}</figcaption>
    </figure>
  );
}

function Step({ n, icon: Icon, title, text }: { n: number; icon: React.ElementType; title: string; text: string }) {
  return (
    <li className="card card-hover group relative overflow-hidden p-6">
      <span className="pointer-events-none absolute -right-3 -top-6 font-display text-8xl font-extrabold text-laut/[0.04]" aria-hidden>
        {n}
      </span>
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-arus to-dasar text-white shadow-glow transition-transform group-hover:-rotate-6 group-hover:scale-105">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-arus">Langkah {n}</p>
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
    <div className="card relative p-5 !shadow-lift sm:p-6">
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
