-- Tabel penjualan: catatan penjualan dengan snapshot harga dan HPP (PNJ-01, PNJ-02, BEP-01)
CREATE TABLE penjualan (
  id CHAR(36) NOT NULL PRIMARY KEY,
  usaha_id CHAR(36) NOT NULL,
  produk_id CHAR(36) NOT NULL,
  tanggal DATE NOT NULL,
  jumlah INT NOT NULL,
  harga_jual_snapshot DECIMAL(14,2) NOT NULL,
  biaya_platform_persen_snapshot DECIMAL(5,2) NOT NULL,
  hpp_snapshot DECIMAL(14,4) NOT NULL,
  dibuat_oleh CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL,
  KEY idx_penjualan_tanggal (usaha_id, tanggal DESC),
  KEY idx_penjualan_produk (produk_id, tanggal),
  CONSTRAINT fk_penjualan_usaha FOREIGN KEY (usaha_id) REFERENCES usaha(id) ON DELETE CASCADE,
  CONSTRAINT fk_penjualan_produk FOREIGN KEY (produk_id) REFERENCES produk(id) ON DELETE RESTRICT,
  CONSTRAINT fk_penjualan_user FOREIGN KEY (dibuat_oleh) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_penjualan_jumlah CHECK (jumlah >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabel notifikasi: peringatan margin di dalam aplikasi (NTF-01)
CREATE TABLE notifikasi (
  id CHAR(36) NOT NULL PRIMARY KEY,
  usaha_id CHAR(36) NOT NULL,
  tipe VARCHAR(16) NOT NULL,
  produk_id CHAR(36) NOT NULL,
  bahan_id CHAR(36) NULL,
  pesan VARCHAR(255) NOT NULL,
  dibaca_pada DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL,
  KEY idx_notifikasi_baca (usaha_id, dibaca_pada),
  CONSTRAINT fk_notif_usaha FOREIGN KEY (usaha_id) REFERENCES usaha(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_produk FOREIGN KEY (produk_id) REFERENCES produk(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_bahan FOREIGN KEY (bahan_id) REFERENCES bahan(id) ON DELETE SET NULL,
  CONSTRAINT chk_notif_tipe CHECK (tipe IN ('margin_tipis','margin_rugi'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
