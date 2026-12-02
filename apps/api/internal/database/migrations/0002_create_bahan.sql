-- Tabel bahan: bahan baku dan kemasan dengan harga per satuan dasar terkini (BHN-01)
-- Collation utf8mb4_unicode_ci tidak membedakan huruf besar/kecil,
-- sehingga UNIQUE (usaha_id, nama) setara dengan UNIQUE (usaha_id, lower(nama)).
CREATE TABLE bahan (
  id CHAR(36) NOT NULL PRIMARY KEY,
  usaha_id CHAR(36) NOT NULL,
  nama VARCHAR(120) NOT NULL,
  tipe VARCHAR(10) NOT NULL,
  satuan_dasar VARCHAR(5) NOT NULL,
  harga_per_satuan DECIMAL(14,4) NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_bahan_nama (usaha_id, nama),
  CONSTRAINT fk_bahan_usaha FOREIGN KEY (usaha_id) REFERENCES usaha(id) ON DELETE CASCADE,
  CONSTRAINT chk_bahan_tipe CHECK (tipe IN ('bahan','kemasan')),
  CONSTRAINT chk_bahan_satuan CHECK (satuan_dasar IN ('g','ml','pcs'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabel harga_bahan: riwayat pembelian dan harga (BHN-02, DMP-01)
CREATE TABLE harga_bahan (
  id CHAR(36) NOT NULL PRIMARY KEY,
  bahan_id CHAR(36) NOT NULL,
  harga_beli DECIMAL(14,2) NOT NULL,
  jumlah_beli DECIMAL(14,3) NOT NULL,
  harga_per_satuan DECIMAL(14,4) NOT NULL,
  tanggal DATE NOT NULL,
  catatan VARCHAR(200) NULL,
  dibuat_oleh CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL,
  KEY idx_harga_bahan_tanggal (bahan_id, tanggal DESC),
  CONSTRAINT fk_harga_bahan FOREIGN KEY (bahan_id) REFERENCES bahan(id) ON DELETE CASCADE,
  CONSTRAINT fk_harga_user FOREIGN KEY (dibuat_oleh) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_harga_beli CHECK (harga_beli > 0),
  CONSTRAINT chk_jumlah_beli CHECK (jumlah_beli > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
