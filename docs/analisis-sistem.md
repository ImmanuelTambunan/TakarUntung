# Analisis Sistem TakarUntung

Dokumen ini memetakan PRD (TECHCOMFEST 2027) ke implementasi di repositori ini: fitur, basis data, API, aturan bisnis, dan pengujian. Seluruh data contoh berlabel **DUMMY** (ilustrasi, bukan data pasar).

## 1. Penyesuaian terhadap PRD

PRD menulis stack baseline React + Laravel + PostgreSQL. Tim memutuskan memakai stack berikut; fungsi dan aturan bisnis tetap sama.

| PRD | Implementasi | Alasan |
|---|---|---|
| React SPA (Vite) | Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 | Routing berbasis berkas, build produksi siap pakai |
| Laravel REST API | Go 1.26 + Gin + GORM | Satu biner kecil, cepat, mudah di-hosting |
| PostgreSQL | MySQL 8 (Laragon untuk lokal) | Tersedia bawaan di Laragon |
| Laravel Sanctum | Token Bearer acak, disimpan sebagai hash SHA-256 di `access_tokens` | Setara personal access token Sanctum: dapat dicabut saat logout |
| FormRequest | Validator manual per handler (`internal/httpx/validate.go`) | Pesan galat per kolom dalam bahasa Indonesia |
| UUID `uuid` | `CHAR(36)` | MySQL tidak punya tipe uuid |
| `UNIQUE (usaha_id, lower(nama))` | `UNIQUE (usaha_id, nama)` dengan collation `utf8mb4_unicode_ci` | Collation tersebut tidak membedakan huruf besar/kecil |
| `timestamptz` | `DATETIME(3)` | Zona waktu mengikuti server |

Tambahan di luar 9 tabel PRD:

- `dampak_harga` dan `dampak_produk`: menyimpan setiap peristiwa Efek Domino beserta nilai sebelum dan sesudah, agar halaman Dampak Harga (`GET /dampak`) tidak perlu menghitung ulang.
- `access_tokens`: pengganti tabel token Sanctum.
- `usaha.pembulatan_harga` (bawaan 500) untuk aturan "dibulatkan ke atas ke kelipatan Rp500 (dapat diubah)", dan `usaha.onboarding_selesai` untuk alur onboarding.
- `margin_terkini` memakai `DECIMAL(12,4)` (PRD: 7,4) agar margin sangat negatif tidak meluap.

Keputusan otorisasi: `GET /produk/{id}` (detail dan resep) hanya untuk pemilik, sehingga TC-023 (staf membuka halaman resep mendapat 403) terpenuhi di API, bukan hanya di UI. Staf tetap dapat membaca daftar produk dan mencatat penjualan.

## 2. Rumus inti

Sumber kebenaran: `apps/api/internal/costing/costing.go` (fungsi murni, diuji unit).

```
HPP   = (B + T + O) / Y + K          Laba = H × (1 − f) − HPP        M = Laba / H
H_rek = HPP / (1 − m − f)  → dibulatkan ke atas ke kelipatan Rp500    BEP = F / Laba
```

Status: **Rugi** bila laba < 0; **Sehat** bila M ≥ target; selain itu **Tipis**; **Belum ada resep** bila resep kosong. Perhitungan memakai desimal presisi (`shopspring/decimal`), dibulatkan hanya saat ditampilkan.

## 3. Pemetaan fitur

| ID | Fitur | Backend | Frontend |
|---|---|---|---|
| AUTH-01 | Registrasi usaha dan pemilik | `POST /auth/register` (transaksi usaha + user) | `/daftar` → `/onboarding` |
| AUTH-02 | Login, logout, batas 5x/menit | `POST /auth/login`, `/auth/logout`, `LoginLimiter` | `/masuk` |
| AUTH-03 | Akun staf | `GET/POST/DELETE /staf`, `OwnerOnly` | `/pengaturan` |
| AUTH-04 | Isolasi data per usaha | semua query `WHERE usaha_id = ?` → 404 | – |
| USH-01 | Parameter usaha | `GET/PUT /usaha` (ubah tarif/target → hitung ulang semua produk) | `/onboarding`, `/pengaturan` |
| BHN-01 | Bahan dan kemasan | `GET/POST/PUT/DELETE /bahan` (409 bila dipakai resep) | `/bahan` |
| BHN-02 | Harga beli dan riwayat | `POST /bahan/{id}/harga` (konversi kg/l/lusin) | `/bahan/{id}` + grafik |
| PRD-01 | Produk | `GET/POST/PUT/DELETE /produk` | `/produk` |
| PRD-02 | Resep | `PUT /produk/{id}/resep` | Pembangun Resep |
| KAL-01 | HPP, laba, margin | `costing.Hitung` | Panel rincian HPP |
| KAL-02 | Rekomendasi harga | `GET /produk/{id}/rekomendasi-harga` | Kartu Harga saran |
| DMP-01 | Efek Domino Harga | `services.TerapkanHargaBaru` | Kartu Dampak, `/dampak` |
| SIM-01 | Simulasi | `POST /produk/{id}/simulasi` (tanpa menulis) | Tab Simulasi (jeda 300 ms) |
| DSH-01 | Dashboard | `GET /dashboard/ringkasan` | `/dashboard` |
| PNJ-01 | Penjualan | `GET/POST/DELETE /penjualan` (snapshot harga, platform, HPP) | `/penjualan` |
| PNJ-02 | Laba aktual dan insight | `GET /dashboard/insight` | Panel Insight |
| BEP-01 | Titik impas | `costing.BEP` | Kartu Titik impas |
| NTF-01 | Notifikasi margin | dibuat saat status memburuk ke Tipis/Rugi | Lonceng di bilah atas |
| EXP-01 | Ekspor CSV | `GET /laporan/produk.csv` | `/pengaturan` |
| KTL-01 | Katalog online + pesan via WhatsApp (tambahan untuk Sub-Tema 2: akses pasar) | `GET /publik/katalog/{slug}` tanpa token, batas 120 permintaan/menit per IP; isian katalog lewat `PUT /usaha`, `tampil_katalog` dan `deskripsi` lewat `PUT /produk/{id}` | `/k/{slug}`, kartu Katalog online di `/pengaturan` |
| PWA-01 | Bisa dipasang dan tetap terbuka saat offline (tambahan: UMKM sering bersinyal lemah) | Tidak ada endpoint baru; `GET` ber-token di-cache oleh service worker | `public/sw.js`, `app/manifest.ts`, `/offline`, penanda offline, kartu Pasang aplikasi di `/lainnya` dan `/pengaturan` |
| PND-01 | Panduan singkat pengguna baru | – | `components/takar/panduan.tsx`, tombol ? di bilah atas, menu Lainnya |
| IMP-01 | Impor bahan dari CSV | `POST /bahan/impor` (`simpan:false` pratinjau, `simpan:true` simpan) | `/bahan/impor`, tombol Impor CSV di `/bahan` |
| ADM-01 | Template resep dan kelola pengguna | `/admin/*` (peran `admin`), `GET /template-resep`, `POST /template-resep/{id}/pakai` | `/admin`, `/admin/template`, pilihan Pakai contoh resep di dialog Tambah produk `/produk` |

Aturan IMP-01:

- Kolom: `nama`, `satuan` (wajib), `tipe`, `jumlah_beli`, `harga_beli`. Judul kolom tidak peka huruf besar dan punya alias (`harga`, `jumlah`, `nama bahan`). Pemisah koma atau titik koma dideteksi otomatis; angka menerima `36000`, `36.000`, `Rp 36.000`, `1,5`.
- Satuan beli menentukan satuan dasar: g/kg → g, ml/liter → ml, pcs/lusin → pcs.
- Bahan yang namanya sudah ada tidak dibuat ulang. Harga berbeda dicatat sebagai harga baru dan menjalankan Efek Domino; harga sama dilewati; satuan yang tidak cocok menjadi galat.
- Simpan berjalan dalam satu transaksi dan ditolak bila masih ada baris bergalat. Maksimal 300 baris dan 200 KB.

Aturan ADM-01:

- Admin adalah pengguna dengan peran `admin` dan `usaha_id` NULL. Ia tidak dapat memanggil rute data usaha (403), dan pemilik/staf tidak dapat memanggil `/admin` (403).
- Statistik admin hanya angka agregat. Daftar usaha memuat nama, jenis, kota, identitas pemilik, jumlah produk/staf, dan waktu aktif terakhir, tanpa HPP, harga, margin, resep, atau penjualan (diuji di `impor_admin_test.go`).
- Usaha yang ditangguhkan: token yang masih berlaku ditolak dengan kode `usaha_ditangguhkan`, login ditolak, dan katalog publiknya 404. Data tidak dihapus dan bisa dibuka kembali.
- Template resep menyimpan nama bahan, satuan dasar, takaran, dan basis. Saat dipakai, bahan dicocokkan dengan nama milik usaha; yang belum ada dibuat tanpa harga lalu dilaporkan. Resep disalin, jadi mengubah atau menghapus template tidak mengubah produk yang sudah dibuat.

Aturan KTL-01:

- Respons publik hanya berisi nama usaha, kota, deskripsi, nomor WhatsApp, serta nama, deskripsi, dan harga jual produk aktif yang ditandai tampil. HPP, margin, resep, dan id usaha tidak pernah dikirim (diuji di `katalog_test.go`).
- Alamat katalog unik, 3-40 karakter huruf kecil/angka/tanda hubung; beberapa kata dicadangkan.
- Nomor WhatsApp dinormalisasi ke format `62...` (menerima `08...`, `+62 ...`, `8...`).
- Katalog hanya dapat diaktifkan bila alamat dan nomor WhatsApp terisi. Katalog nonaktif atau alamat salah memberi 404.
- Pesanan tidak disimpan di server: pembeli memilih jumlah, lalu tautan `wa.me` membuka WhatsApp berisi rincian, total, dan catatan. Pembayaran disepakati langsung dengan penjual.
- Pemilik diperingatkan bila produk berstatus Rugi masih tampil di katalog.

Aturan PWA-01:

- Berkas statis Next (nama ber-hash) memakai cache-first; halaman dan data API memakai network-first, jadi saat online selalu data terbaru dan cache hanya dipakai saat jaringan gagal.
- Hanya permintaan `GET` yang membawa token yang disimpan. Katalog publik, login, dan semua perubahan data tidak pernah di-cache.
- Cache data API dihapus saat masuk dan keluar akun agar data satu usaha tidak terlihat oleh akun lain di perangkat yang sama.
- Saat offline, perubahan langsung gagal dengan pesan "Tidak dapat terhubung ke server" (tidak diantrekan diam-diam), dan bilah kuning menjelaskan bahwa data yang tampil adalah salinan terakhir.
- Halaman yang belum pernah dibuka menampilkan `/offline`.

## 4. Alur Efek Domino (DMP-01)

```mermaid
sequenceDiagram
  participant P as Pemilik
  participant W as Web
  participant A as API
  participant D as MySQL
  P->>W: Catat harga minyak Rp42.000 / 2 liter
  W->>A: POST /bahan/{id}/harga
  A->>D: BEGIN; INSERT harga_bahan
  A->>D: UPDATE bahan.harga_per_satuan (catatan tanggal terbaru)
  A->>D: SELECT produk aktif yang memakai bahan
  loop setiap produk
    A->>A: costing.Hitung (sebelum vs sesudah)
    A->>D: UPDATE produk cache, INSERT hpp_riwayat, dampak_produk
    A->>D: INSERT notifikasi bila status memburuk
  end
  A->>D: COMMIT
  A-->>W: 201 harga + daftar dampak (Rugi teratas)
```

## 5. ERD

```mermaid
erDiagram
  usaha ||--o{ users : punya
  usaha ||--o{ bahan : punya
  usaha ||--o{ produk : punya
  usaha ||--o{ penjualan : mencatat
  usaha ||--o{ notifikasi : menerima
  usaha ||--o{ dampak_harga : mencatat
  users ||--o{ access_tokens : memakai
  bahan ||--o{ harga_bahan : riwayat
  produk ||--o{ resep_item : resep
  bahan ||--o{ resep_item : dipakai
  produk ||--o{ hpp_riwayat : jejak
  produk ||--o{ penjualan : terjual
  dampak_harga ||--o{ dampak_produk : berisi
  produk ||--o{ dampak_produk : terdampak
```

Kolom katalog (migrasi `0006`): `usaha.katalog_aktif`, `usaha.katalog_slug` (unik), `usaha.whatsapp`, `usaha.katalog_deskripsi`, `produk.tampil_katalog`, `produk.deskripsi`.

Skema lengkap dengan CHECK constraint dan indeks ada di `apps/api/internal/database/migrations/`.

## 6. Pengujian

| Jenis | Lokasi | Cakupan |
|---|---|---|
| Unit mesin hitung | `internal/costing/costing_test.go` | TC-009, 010, 012, 013, 014, 015, 016, 018, 021, 022; cakupan baris > 90% |
| Integrasi API (MySQL nyata) | `internal/router/api_test.go` | TC-001 s.d. TC-023, ALT-5, USH-01, logout, format galat |
| Integrasi katalog | `internal/router/katalog_test.go` | KTL-01: tanpa bocor HPP/margin, produk tersembunyi, validasi slug/WA, slug unik, katalog nonaktif 404, normalisasi nomor |
| Asap UI | manual / Playwright | alur demo Bab XII, lebar 360 dan 1440 px tanpa gulir horizontal |
| Impor dan admin | `internal/router/impor_admin_test.go` | IMP-01: pembacaan angka dan CSV, pratinjau, tolak galat, simpan + Efek Domino; ADM-01: isolasi peran, statistik tanpa data rahasia, penangguhan, CRUD template, pakai template |
| PWA dan panduan | Playwright (mode offline peramban) | service worker aktif, dashboard/produk/detail produk tampil saat offline, halaman baru jatuh ke `/offline`, simpan saat offline memberi pesan, cache API terhapus saat keluar, panduan muncul sekali dan bisa dibuka lagi |

Menjalankan uji integrasi (basis data uji dihapus dan dibuat ulang):

```bash
cd apps/api
TEST_DB_DATABASE=takaruntung_test go test ./...
```
