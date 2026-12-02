-- Tabel produk: produk jadi, harga jual, dan cache hasil hitung terkini (PRD-01, KAL-01, DSH-01)
CREATE TABLE produk (
  id CHAR(36) NOT NULL PRIMARY KEY,
  usaha_id CHAR(36) NOT NULL,
  nama VARCHAR(120) NOT NULL,
  unit_per_batch INT NOT NULL,
  harga_jual DECIMAL(14,2) NOT NULL,
  biaya_platform_persen DECIMAL(5,2) NOT NULL DEFAULT 0,
  target_margin DECIMAL(5,2) NULL,
  menit_kerja_per_batch INT NOT NULL DEFAULT 0,
  overhead_per_batch DECIMAL(14,2) NOT NULL DEFAULT 0,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  hpp_terkini DECIMAL(14,4) NULL,
  margin_terkini DECIMAL(12,4) NULL,
  status_margin VARCHAR(16) NOT NULL DEFAULT 'belum_ada_resep',
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_produk_nama (usaha_id, nama),
  KEY idx_produk_status (usaha_id, status_margin),
  CONSTRAINT fk_produk_usaha FOREIGN KEY (usaha_id) REFERENCES usaha(id) ON DELETE CASCADE,
  CONSTRAINT chk_produk_unit CHECK (unit_per_batch >= 1),
  CONSTRAINT chk_produk_harga CHECK (harga_jual > 0),
  CONSTRAINT chk_produk_platform CHECK (biaya_platform_persen >= 0 AND biaya_platform_persen < 100),
  CONSTRAINT chk_produk_menit CHECK (menit_kerja_per_batch >= 0),
  CONSTRAINT chk_produk_overhead CHECK (overhead_per_batch >= 0),
  CONSTRAINT chk_produk_status CHECK (status_margin IN ('belum_ada_resep','sehat','tipis','rugi'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabel resep_item: relasi M:N produk-bahan dengan takaran dan basis (PRD-02)
CREATE TABLE resep_item (
  id CHAR(36) NOT NULL PRIMARY KEY,
  produk_id CHAR(36) NOT NULL,
  bahan_id CHAR(36) NOT NULL,
  takaran DECIMAL(14,3) NOT NULL,
  basis VARCHAR(10) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_resep_produk_bahan (produk_id, bahan_id),
  KEY idx_resep_bahan (bahan_id),
  CONSTRAINT fk_resep_produk FOREIGN KEY (produk_id) REFERENCES produk(id) ON DELETE CASCADE,
  CONSTRAINT fk_resep_bahan FOREIGN KEY (bahan_id) REFERENCES bahan(id) ON DELETE RESTRICT,
  CONSTRAINT chk_resep_takaran CHECK (takaran > 0),
  CONSTRAINT chk_resep_basis CHECK (basis IN ('per_batch','per_unit'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabel hpp_riwayat: jejak HPP dan margin tiap perubahan (DMP-01, grafik tren, PNJ-02)
CREATE TABLE hpp_riwayat (
  id CHAR(36) NOT NULL PRIMARY KEY,
  produk_id CHAR(36) NOT NULL,
  hpp DECIMAL(14,4) NOT NULL,
  harga_jual DECIMAL(14,2) NOT NULL,
  margin DECIMAL(12,4) NOT NULL,
  status VARCHAR(16) NOT NULL,
  pemicu VARCHAR(16) NOT NULL,
  bahan_id CHAR(36) NULL,
  dihitung_pada DATETIME(3) NOT NULL,
  KEY idx_hpp_riwayat_produk (produk_id, dihitung_pada DESC),
  CONSTRAINT fk_hpp_produk FOREIGN KEY (produk_id) REFERENCES produk(id) ON DELETE CASCADE,
  CONSTRAINT fk_hpp_bahan FOREIGN KEY (bahan_id) REFERENCES bahan(id) ON DELETE SET NULL,
  CONSTRAINT chk_hpp_pemicu CHECK (pemicu IN ('harga_bahan','resep','harga_jual','parameter'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
