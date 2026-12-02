import Link from "next/link";
import type { Metadata } from "next";
import { Wordmark } from "@/components/takar/logo";

export const metadata: Metadata = { title: "Kebijakan privasi" };

export default function PrivasiPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link href="/">
        <Wordmark />
      </Link>
      <main id="konten" className="mt-10">
        <h1 className="text-3xl font-bold">Kebijakan privasi</h1>
        <div className="mt-6 flex flex-col gap-4 text-teks">
          <p>TakarUntung menyimpan data seminimal mungkin agar perhitungan modal dan laba usaha Anda berjalan.</p>
          <h2 className="text-xl font-semibold">Data yang kami simpan</h2>
          <ul className="list-disc pl-5">
            <li>Data pribadi: hanya nama dan email pemilik serta staf.</li>
            <li>Data usaha: bahan, harga beli, resep, produk, dan penjualan yang Anda masukkan.</li>
            <li>Kata sandi disimpan dalam bentuk hash bcrypt, tidak pernah dalam bentuk asli.</li>
          </ul>
          <h2 className="text-xl font-semibold">Penggunaan</h2>
          <p>Data usaha hanya dipakai untuk menghitung HPP, margin, dan dampak harga bagi usaha Anda sendiri. Data tidak dibagikan ke pihak lain dan tidak dapat dibaca usaha lain.</p>
          <h2 className="text-xl font-semibold">Hak Anda</h2>
          <p>
            Pemilik dapat menghapus akun beserta seluruh data usaha kapan saja melalui Pengaturan, bagian Data dan privasi. Kebijakan ini disusun dengan merujuk UU
            No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.
          </p>
        </div>
      </main>
    </div>
  );
}
