# TakarUntung

Aplikasi web untuk UMKM makanan-minuman: menghitung **HPP per produk** dari resep, tenaga, overhead, dan kemasan; menetapkan harga; dan melihat seketika produk mana yang berubah dari untung menjadi rugi saat harga bahan naik (**Efek Domino Harga**).

Karya untuk TECHCOMFEST 2027. Data contoh di aplikasi berlabel **DUMMY** (ilustrasi, bukan data pasar).

## Sub-tema dan SDG

Web Application Competition TECHCOMFEST 2027, **Sub-Tema 2: Economy & Digital Empowerment (UMKM/Ekonomi Kreatif)**, mendukung **SDG 8: Decent Work and Economic Growth**.

| Fokus sub-tema | Di TakarUntung |
|---|---|
| Meningkatkan efisiensi operasional | HPP per produk dihitung otomatis dari resep; satu catatan harga beli menghitung ulang semua produk (Efek Domino Harga). |
| Memperluas akses pasar | Katalog online dengan pemesanan lewat WhatsApp membuat UMKM bisa berjualan daring tanpa biaya marketplace. Biaya platform (potongan aplikasi pesan-antar/marketplace) masuk ke rumus laba dan harga saran, jadi produk aman dijual di kanal mana pun. |
| Pekerjaan layak | Menit kerja x tarif tenaga dihitung sebagai modal; halaman Pengaturan menampilkan padanan upah per jam dan per hari. |
| Pertumbuhan yang inklusif | Bahasa Indonesia, mobile-first (360 px), rumus terbuka, akun staf dengan akses terbatas. |

Masalah yang dijawab: pelaku UMKM sering hanya menghitung bahan baku, menahan harga jual saat bahan naik, dan tidak sadar sebagian produk sudah rugi.

## Tampilan

| Dashboard | Efek Domino Harga |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Dampak harga](docs/screenshots/dampak-harga.png) |
| **Resep & modal** | **Simulasi** |
| ![Detail produk](docs/screenshots/detail-produk.png) | ![Simulasi](docs/screenshots/simulasi.png) |
| **Landing** | **Ponsel (390 px)** |
| ![Landing](docs/screenshots/landing.png) | <img src="docs/screenshots/mobile-dashboard.png" alt="Dashboard ponsel" width="260"> |
| **Katalog online** | **Pesan via WhatsApp (ponsel)** |
| ![Katalog online](docs/screenshots/katalog.png) | <img src="docs/screenshots/katalog-pesanan-ponsel.png" alt="Rincian pesanan di ponsel" width="260"> |
| **Impor bahan dari CSV** | **Admin platform** |
| ![Impor CSV](docs/screenshots/impor-csv.png) | ![Admin](docs/screenshots/admin.png) |
| **Panduan pengguna baru** | **Mode offline (aplikasi terpasang)** |
| ![Panduan singkat](docs/screenshots/panduan.png) | <img src="docs/screenshots/offline-ponsel.png" alt="Data terakhir tetap tampil saat offline" width="260"> |
| **Mode gelap** | **Mode gelap di ponsel** |
| ![Mode gelap](docs/screenshots/mode-gelap.png) | <img src="docs/screenshots/mode-gelap-ponsel.png" alt="Dashboard mode gelap di ponsel" width="260"> |

Semua data pada tangkapan layar berlabel DUMMY.

## Isi monorepo

```
apps/
  api/    Go 1.26 + Gin + GORM, MySQL         REST API /api/v1, mesin hitung, migrasi, seeder
  web/    Next.js 16 + TypeScript + Tailwind  antarmuka pengguna
docs/     analisis sistem, design system, skrip demo
.github/  CI: vet + test API (MySQL), lint + typecheck + build web
```

## Menjalankan di Laragon (Windows)

Kebutuhan: [Laragon](https://laragon.org) (MySQL 8), [Go 1.26+](https://go.dev/dl/), [Node.js 22+](https://nodejs.org).

1. **Nyalakan MySQL.** Buka Laragon, klik **Start All**. MySQL bawaan Laragon memakai user `root` tanpa kata sandi di port `3306`.
2. **Buat basis data.** Klik **Database** di Laragon (HeidiSQL), lalu jalankan:
   ```sql
   CREATE DATABASE takaruntung CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
   Atau dari Terminal Laragon: `mysql -u root -e "CREATE DATABASE takaruntung CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"`
3. **Jalankan API.**
   ```bash
   cd apps/api
   copy .env.example .env        # macOS/Linux: cp .env.example .env
   go run ./cmd/seed fresh       # migrasi + data demo DUMMY
   go run ./cmd/server           # http://localhost:8080/api/v1
   ```
   Cek: buka http://localhost:8080/api/v1/health, harus berisi `"status":"ok"`.
4. **Jalankan web** (terminal kedua).
   ```bash
   cd apps/web
   copy .env.example .env.local  # macOS/Linux: cp .env.example .env.local
   npm install
   npm run dev                   # http://localhost:3000
   ```
5. Masuk dengan akun demo.

| Peran | Email | Kata sandi |
|---|---|---|
| Pemilik | `sari@contoh.id` | `rahasia123` |
| Staf | `dimas@contoh.id` | `rahasia123` |
| Admin platform | `admin@takaruntung.id` | `rahasia123` |

Bila MySQL Laragon Anda memakai kata sandi atau port lain, ubah `DB_*` di `apps/api/.env`.

### Perintah berguna

| Perintah (di `apps/api`) | Fungsi |
|---|---|
| `go run ./cmd/migrate` | Jalankan migrasi yang belum dijalankan |
| `go run ./cmd/migrate fresh` | Hapus semua tabel lalu migrasi ulang |
| `go run ./cmd/seed` | Buat ulang usaha demo (tanpa menghapus usaha lain) |
| `go test ./internal/costing/` | Uji unit mesin hitung (tanpa basis data) |
| `TEST_DB_DATABASE=takaruntung_test go test ./...` | Uji unit + integrasi API (basis data uji dihapus dan dibuat ulang) |

| Perintah (di `apps/web`) | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build && npm start` | Build dan jalankan produksi |
| `npm run lint` / `npm run typecheck` | Pemeriksaan kode |

## Fitur

Semua 13 fitur Must Have PRD, semua Should Have (penjualan, laba aktual, insight, titik impas, notifikasi, akun staf), dan semua Could Have (ekspor CSV, impor CSV, admin).

- **Resep dan HPP lengkap**: bahan, tenaga (menit × tarif), overhead, kemasan, biaya platform, dengan rincian per komponen.
- **Harga saran**: `HPP / (1 − target margin − biaya platform)`, dibulatkan ke atas ke kelipatan Rp500.
- **Efek Domino Harga**: mencatat harga beli baru langsung menghitung ulang semua produk yang memakainya; produk yang berubah menjadi rugi tampil paling atas.
- **Simulasi bagaimana-kalau**: penggeser persen harga bahan tanpa mengubah data.
- **Dashboard satu pesan**: begitu dibuka, pemilik langsung membaca satu kalimat ("2 produk untungnya tipis"), dua angka 30 hari, dan daftar **Perlu dicek** dalam bahasa sehari-hari. Grafik, untung bersih, dan dampak harga ada di **Tampilkan rincian**.
- **Bahasa sederhana, rincian bertahap**: istilah teknis diganti kata sehari-hari (modal, untung, sekali masak); resep tampil ringkas dan baru jadi formulir saat **Ubah resep** ditekan; pengaturan lanjutan (upah per menit, biaya tetap, pembulatan) disembunyikan di balik satu tombol. Indikator Kedalaman Margin tetap ada di daftar dan detail produk.
- **Katalog online + pesan via WhatsApp**: halaman jualan publik `/k/{alamat}` tanpa login. Pembeli memilih produk dan jumlah, lalu pesanan terkirim ke WhatsApp usaha. Harga yang tampil adalah harga yang sudah dihitung; modal dan margin tetap rahasia. Demo: `/k/keripik-bu-sari`.
- **Bisa dipasang di ponsel (PWA)**: manifes, ikon, dan service worker membuat TakarUntung bisa ditambahkan ke layar utama. Saat sinyal hilang, halaman dan data terakhir yang pernah dibuka tetap tampil dengan penanda offline; menyimpan perubahan menunggu koneksi. Data tersimpan dihapus saat keluar akun. Service worker hanya aktif pada build produksi (`npm run build && npm start`).
- **Impor bahan dari CSV**: unggah daftar belanja dari Excel atau Google Sheets (koma atau titik koma, angka `36.000` atau `36000`). Pratinjau menandai bahan baru, harga baru, yang dilewati, dan baris bergalat sebelum apa pun disimpan; harga baru untuk bahan yang sudah ada menjalankan Efek Domino. Contoh berkas: `apps/web/public/contoh-impor-bahan.csv`.
- **Admin platform dan template resep**: akun admin melihat statistik agregat (usaha aktif, kesehatan margin seluruh UMKM, jenis usaha), menangguhkan atau membuka kembali usaha, serta mengelola template resep. Pemilik membuat produk lewat **Tambah produk → Pakai contoh resep**; bahan yang belum ada dibuat otomatis. Admin tidak dapat membuka HPP, resep, atau penjualan usaha mana pun.
- **Mode gelap dan terang**: tombol matahari/bulan di bilah atas setiap halaman (juga katalog publik), bawaan mengikuti pengaturan HP/laptop, pilihan tersimpan di perangkat. Bisa juga dipilih di Pengaturan → Akun & tampilan.
- **Panduan pengguna baru**: tur singkat muncul sekali setelah onboarding (pemilik: Bahan, Resep, Efek Domino, Simulasi, Katalog; staf: Penjualan), bisa dibuka lagi lewat tombol **?** di bilah atas.

Rumus dan pemetaan fitur ke kode ada di [docs/analisis-sistem.md](docs/analisis-sistem.md). Token warna dan komponen ada di [docs/design-system.md](docs/design-system.md). Alur demo ada di [docs/skrip-demo.md](docs/skrip-demo.md).

## API ringkas

Base URL `/api/v1`, JSON, token `Authorization: Bearer <token>`. Sukses `{"data": ..., "meta": ...}`, galat `{"message", "code", "errors"}`. Mengakses data usaha lain selalu 404.

`POST /auth/register` · `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` · `GET,PUT /usaha` · `GET,POST /bahan` · `POST /bahan/impor` · `GET,PUT,DELETE /bahan/{id}` · `GET,POST /bahan/{id}/harga` · `GET,POST /produk` · `GET,PUT,DELETE /produk/{id}` · `PUT /produk/{id}/resep` · `GET /produk/{id}/rekomendasi-harga` · `POST /produk/{id}/simulasi` · `GET /produk/{id}/hpp-riwayat` · `GET /dampak` · `GET,POST /penjualan` · `DELETE /penjualan/{id}` · `GET /dashboard/ringkasan` · `GET /dashboard/insight` · `GET /notifikasi` · `PATCH /notifikasi/{id}/baca` · `GET,POST /staf` · `DELETE /staf/{id}` · `GET /laporan/produk.csv` · `DELETE /akun` · `GET /template-resep` · `POST /template-resep/{id}/pakai` · admin: `GET /admin/ringkasan` · `GET /admin/usaha` · `PATCH /admin/usaha/{id}` · `GET,POST /admin/template-resep` · `PUT,DELETE /admin/template-resep/{id}` · publik tanpa token: `GET /publik/katalog/{slug}`

## Produksi

- API: set `APP_ENV=production`, `CORS_ORIGINS=https://domain-frontend-anda`, dan kredensial `DB_*` lewat variabel lingkungan. Build: `go build -o takaruntung-api ./cmd/server`. Migrasi berjalan otomatis saat server mulai.
- Web: set `NEXT_PUBLIC_API_URL=https://domain-api-anda/api/v1` sebelum `npm run build`.

## Aset dan lisensi

- Logo, ilustrasi dasar laut, dan indikator Kedalaman Margin dibuat sendiri oleh tim (SVG di kode).
- Ikon: [Lucide](https://lucide.dev) (lisensi ISC).
- Huruf: Inter dan Plus Jakarta Sans melalui Fontsource (SIL Open Font License).
- Grafik: Recharts (MIT). Tidak memakai template situs atau website builder.

## Tim

| Anggota | Peran |
|---|---|
| Immanuel Tambunan | Project Manager, Full Stack: struktur proyek, integrasi, dokumentasi |
| Josua | System Analyst, Backend: skema basis data, API Go, analisis sistem |
| Silvia | UI/UX Designer, Frontend: design system, komponen, halaman |
