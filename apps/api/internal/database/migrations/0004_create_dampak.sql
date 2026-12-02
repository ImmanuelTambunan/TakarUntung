-- Tabel dampak_harga + dampak_produk: menyimpan setiap peristiwa Efek Domino Harga (DMP-01)
-- agar halaman Dampak Harga (GET /dampak) dapat menampilkan riwayat kartu dampak
-- lengkap dengan nilai sebelum dan sesudah tanpa menghitung ulang.
CREATE TABLE dampak_harga (
  id CHAR(36) NOT NULL PRIMARY KEY,
  usaha_id CHAR(36) NOT NULL,
  bahan_id CHAR(36) NOT NULL,
  harga_bahan_id CHAR(36) NOT NULL,
  harga_lama DECIMAL(14,4) NULL,
  harga_baru DECIMAL(14,4) NOT NULL,
  perubahan_persen DECIMAL(9,2) NULL,
  jumlah_terdampak INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL,
  KEY idx_dampak_usaha (usaha_id, created_at DESC),
  CONSTRAINT fk_dampak_usaha FOREIGN KEY (usaha_id) REFERENCES usaha(id) ON DELETE CASCADE,
  CONSTRAINT fk_dampak_bahan FOREIGN KEY (bahan_id) REFERENCES bahan(id) ON DELETE CASCADE,
  CONSTRAINT fk_dampak_harga FOREIGN KEY (harga_bahan_id) REFERENCES harga_bahan(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE dampak_produk (
  id CHAR(36) NOT NULL PRIMARY KEY,
  dampak_id CHAR(36) NOT NULL,
  produk_id CHAR(36) NOT NULL,
  hpp_lama DECIMAL(14,4) NULL,
  hpp_baru DECIMAL(14,4) NULL,
  margin_lama DECIMAL(12,4) NULL,
  margin_baru DECIMAL(12,4) NULL,
  status_lama VARCHAR(16) NOT NULL,
  status_baru VARCHAR(16) NOT NULL,
  harga_jual DECIMAL(14,2) NOT NULL,
  harga_saran DECIMAL(14,2) NULL,
  KEY idx_dampak_produk (dampak_id),
  CONSTRAINT fk_dp_dampak FOREIGN KEY (dampak_id) REFERENCES dampak_harga(id) ON DELETE CASCADE,
  CONSTRAINT fk_dp_produk FOREIGN KEY (produk_id) REFERENCES produk(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
