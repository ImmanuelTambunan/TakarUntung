-- ADM-01: peran admin platform, penangguhan usaha, dan template resep.
-- Admin tidak terikat usaha mana pun, jadi usaha_id boleh NULL khusus untuk peran admin.
ALTER TABLE users MODIFY usaha_id CHAR(36) NULL;
ALTER TABLE users DROP CONSTRAINT chk_users_role;
ALTER TABLE users ADD CONSTRAINT chk_users_role CHECK (role IN ('owner','staff','admin'));

-- Usaha yang ditangguhkan admin tidak dapat masuk; datanya tetap utuh.
ALTER TABLE usaha ADD COLUMN ditangguhkan_pada DATETIME(3) NULL AFTER onboarding_selesai;

-- Template resep yang dikelola admin; pemilik dapat memakainya untuk membuat produk baru.
CREATE TABLE template_resep (
  id CHAR(36) NOT NULL PRIMARY KEY,
  nama VARCHAR(120) NOT NULL,
  jenis VARCHAR(20) NOT NULL,
  deskripsi VARCHAR(280) NULL,
  unit_per_batch INT NOT NULL,
  menit_kerja_per_batch INT NOT NULL DEFAULT 0,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_template_nama (nama),
  CONSTRAINT chk_template_jenis CHECK (jenis IN ('camilan','kue','minuman','makanan_berat','katering','lainnya')),
  CONSTRAINT chk_template_unit CHECK (unit_per_batch >= 1),
  CONSTRAINT chk_template_menit CHECK (menit_kerja_per_batch >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE template_resep_item (
  id CHAR(36) NOT NULL PRIMARY KEY,
  template_id CHAR(36) NOT NULL,
  nama_bahan VARCHAR(120) NOT NULL,
  tipe VARCHAR(10) NOT NULL,
  satuan_dasar VARCHAR(5) NOT NULL,
  takaran DECIMAL(14,3) NOT NULL,
  basis VARCHAR(10) NOT NULL,
  urutan INT NOT NULL DEFAULT 0,
  KEY idx_template_item (template_id),
  CONSTRAINT fk_template_item FOREIGN KEY (template_id) REFERENCES template_resep(id) ON DELETE CASCADE,
  CONSTRAINT chk_template_item_tipe CHECK (tipe IN ('bahan','kemasan')),
  CONSTRAINT chk_template_item_satuan CHECK (satuan_dasar IN ('g','ml','pcs')),
  CONSTRAINT chk_template_item_takaran CHECK (takaran > 0),
  CONSTRAINT chk_template_item_basis CHECK (basis IN ('per_batch','per_unit'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
