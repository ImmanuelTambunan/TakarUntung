# Skrip Demo (± 5,5 menit)

Semua angka memakai data **DUMMY** Bab VII PRD. Siapkan data dengan `go run ./cmd/seed` di `apps/api` sebelum merekam, lalu masuk sebagai `sari@contoh.id` / `rahasia123`.

| Waktu | Adegan | Langkah di layar | Angka yang harus tampil |
|---|---|---|---|
| 0:00-0:30 | Masalah | Beranda publik, bagian "Harga bahan naik, harga jual ditahan" | Kutipan bersumber |
| 0:30-1:00 | Solusi | Beranda, cuplikan Efek Domino | – |
| 1:00-1:40 | Mulai | `/daftar` → onboarding (usaha, bahan pertama dengan konversi liter ke ml) | Rp36.000 / 2 liter = Rp18 per ml |
| 1:40-2:30 | Hitung HPP | Masuk akun demo (panduan singkat muncul; tunjukkan 1-2 langkah lalu Lewati) → Produk → Keripik Tempe Original | HPP Rp7.675, margin 4,72% Tipis, harga saran Rp13.000, titik impas 1.412 |
| 2:30-3:40 | Efek Domino | Bahan → Minyak goreng → catat Rp42.000 / 2 liter | HPP Rp7.900, margin 2,22%, saran Rp13.500 |
| | | Bahan → Kantong standing pouch → catat Rp91.000 / 100 pcs | HPP Rp8.110, laba -Rp10, Rugi paling atas, lonceng notifikasi |
| 3:40-4:10 | Simulasi | Produk → tab Coba harga, geser harga | Saat ini vs simulasi berdampingan, data tidak berubah |
| 4:10-4:30 | Dashboard dan penjualan | Dashboard (satu kalimat status + Perlu dicek), Penjualan | Untung tercatat memakai snapshot modal saat itu |
| 4:30-5:00 | Katalog online | Pengaturan → Katalog online → Buka; di ponsel pilih 2 Keripik Original + 1 Pedas → Pesan via WhatsApp | Pesan berisi rincian dan total Rp31.500; peringatan bila produk Rugi masih tampil |
| 5:00-5:10 | Bisa dipasang dan offline | Ponsel: Lainnya → Pasang; matikan data seluler, buka Dashboard | Bilah "Mode offline", angka terakhir tetap tampil |
| 5:10-5:20 | Penutup | Dampak SDG 8 dan arsitektur: Next.js, Go, MySQL | – |

Ulangi `go run ./cmd/seed` untuk mengembalikan data demo (kurang dari 5 detik).
