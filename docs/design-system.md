# Design System TakarUntung

Arah desain: **"menyelam ke dalam angka"**. Antarmuka tenang seperti laut dalam; satu warna emas hanya muncul pada hal yang berhubungan dengan laba. Semua token didefinisikan di `apps/web/src/app/globals.css` (`@theme` Tailwind CSS 4). Tidak ada template halaman atau pustaka komponen siap pakai; seluruh komponen dibuat sendiri.

## Warna

| Token | Hex | Pemakaian |
|---|---|---|
| `laut` | `#0B2A43` | Sidebar, judul, teks penting |
| `arus` | `#0E7C86` | Aksi utama, tautan, fokus |
| `buih` | `#F4F8FA` | Latar halaman |
| `emas` | `#F2B84B` | Penanda target margin, tombol "Terapkan harga saran". Tidak untuk teks kecil |
| `sehat` | `#1B8F5A` | Status Sehat |
| `tipis` | `#B7791F` | Status Tipis |
| `rugi` | `#C73E3E` | Status Rugi, galat |
| `teks` / `teks-2` | `#12202D` / `#4A5B6B` | Teks utama / sekunder |
| `permukaan` | `#FFFFFF` | Latar kartu, panel, input, modal |
| `dasar` | `#0B2A43` | Isian biru laut yang tetap gelap di kedua mode: toast, tooltip, teks di atas emas |

### Mode gelap

Kelas `.dark` di `<html>` menukar nilai token yang sama, jadi komponen tidak perlu kelas khusus. Contoh: `buih` `#0A1824`, `permukaan` `#10222F`, `garis` `#233B4D`, `laut` (judul) `#EEF5FA`, `teks` `#E3ECF2`, `teks-2` `#9DB2C3`, warna status sedikit lebih terang. Skrip kecil di `<head>` (`lib/tema.ts`) memasang kelas sebelum halaman tampil sehingga tidak berkedip. Bawaan mengikuti pengaturan HP/laptop; tombol matahari/bulan di bilah atas (aplikasi, admin, landing, masuk, katalog) dan pilihan Terang/Gelap/Ikuti HP di Pengaturan menyimpan pilihan di `localStorage` (`takaruntung.tema`). Grafik Recharts membaca palet lewat `useTema()` karena SVG tidak memakai variabel CSS. Saat berganti, warna baru menyebar sebagai lingkaran dari tombol yang ditekan (View Transitions API, 650 ms) dan ikon matahari/bulan berputar; peramban tanpa dukungan memakai crossfade warna 400 ms, dan pengaturan "kurangi gerak" mematikan animasi.

Status selalu ditampilkan dengan ikon dan teks (`StatusBadge`), tidak hanya warna.

## Tipografi

- Judul: Plus Jakarta Sans 600-700 (`font-display`)
- Isi: Inter 400-500
- Angka: `tabular` (tabular-nums) agar kolom rupiah sejajar
- Skala: 12, 14, 16, 20, 24, 32 px

Font dipasang lewat paket `@fontsource-variable/*`, jadi tidak bergantung pada CDN.

## Format

Rupiah `Rp7.675`, persen satu-dua desimal dengan koma (`4,72%`), tanggal `26 Nov 2026`. Lihat `src/lib/format.ts`.

## Tata letak

- Desktop ≥ 1024 px: sidebar kiri penuh (Dashboard, Produk, Bahan, Dampak Harga, Penjualan, Pengaturan), bilah atas berisi nama usaha dan pemberitahuan.
- Tablet 768-1023 px: sidebar ikon saja.
- Ponsel < 768 px: navigasi bawah lima tombol (Beranda, Produk, Bahan, Dampak, Lainnya); tombol simpan resep menempel di bawah.
- Jarak kelipatan 8 px, radius kartu 12 px.

## Kedalaman dan gerak

- **Bayangan**: `shadow-card` untuk kartu biasa, `shadow-lift` saat kartu yang dapat diklik disorot (`card-hover`, naik 2 px), `shadow-glow` untuk tombol utama.
- **Latar**: `bg-ocean` (gradien Laut Dalam dengan rona Arus dan Emas) untuk sidebar, hero dashboard, dan panel ajakan; `bg-buih-soft` untuk latar halaman aplikasi.
- **Sudut**: kartu 16 px, tombol dan input 12 px, hero 24 px.
- **Gerak**: halaman muncul dengan `animate-fade-up`, daftar dengan `stagger` (jeda 60 ms per item), batang progres dengan `animate-grow-x`, skeleton dengan shimmer. Tombol mengecil 3% saat ditekan. Semua gerak dimatikan bila pengguna memilih `prefers-reduced-motion`.

## Komponen khas

| Komponen | Berkas | Perilaku |
|---|---|---|
| Indikator Kedalaman Margin | `components/takar/margin-depth.tsx` | Kolom air vertikal: makin dalam dan gelap saat margin menipis, garis emas pada target, masuk "palung" merah bila rugi. Punya label teks untuk pembaca layar |
| Pembangun Resep | `components/takar/recipe-builder.tsx` | Baris bahan, takaran, basis; biaya per batch menjumlah saat mengetik; galat di bawah kolom |
| Panel Rincian HPP | `components/takar/cost-panel.tsx` | Modal per komponen, laba, margin, harga saran (target dapat diubah), titik impas |
| Kartu Dampak | `components/takar/impact-card.tsx` | HPP dan margin lama ke baru, perubahan status, harga saran, tombol terapkan |
| Penggeser Simulasi | `components/takar/simulation.tsx` | Persen perubahan tiap bahan, hasil diperbarui setelah jeda 300 ms |
| Kartu Ringkasan | `components/takar/summary-cards.tsx` | Jumlah Sehat/Tipis/Rugi, dapat diklik ke daftar terfilter |

- **Hero dashboard**: sapaan sesuai jam, batang komposisi status (Sehat, Tipis, Rugi, Belum ada resep), laba kotor dan omzet 30 hari, serta dua aksi cepat.
- **Batang margin** (`MarginBar`): margin produk sebagai batang horizontal berwarna status dengan penanda emas di posisi target.
- **Grafik laba per produk**: batang horizontal laba kotor 30 hari dengan label nilai.

## Keadaan layar

- **Kosong**: ilustrasi dasar laut buatan sendiri, satu kalimat, satu tombol langkah berikutnya.
- **Memuat**: skeleton mengikuti bentuk konten; tombol berputar dan nonaktif agar tidak terkirim ganda.
- **Galat**: pesan dengan penyebab dan tindakan; galat form di kolom terkait; galat jaringan dengan tombol "Coba lagi".
- **Sukses**: toast yang menyebut hasil, mis. "Harga minyak goreng disimpan. 3 produk terdampak."

## Aksesibilitas

Label form terhubung ke input (`Field`), tautan "Lompat ke konten", fokus terlihat (`outline` arus), dialog memakai `<dialog>` bawaan (Esc dan fokus tertangani), animasi dimatikan bila `prefers-reduced-motion`.
