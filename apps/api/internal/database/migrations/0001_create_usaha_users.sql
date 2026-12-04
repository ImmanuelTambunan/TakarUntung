-- Tabel usaha: ruang data tiap UMKM beserta parameter kalkulasi (AUTH-01, USH-01, AUTH-04)
CREATE TABLE usaha (
  id CHAR(36) NOT NULL PRIMARY KEY,
  nama VARCHAR(120) NOT NULL,
  jenis VARCHAR(20) NOT NULL,
  kota VARCHAR(80) NULL,
  target_margin DECIMAL(5,2) NOT NULL DEFAULT 30,
  tarif_tenaga_per_menit DECIMAL(12,2) NOT NULL DEFAULT 0,
  biaya_tetap_bulanan DECIMAL(14,2) NOT NULL DEFAULT 0,
  pembulatan_harga INT NOT NULL DEFAULT 500,
  onboarding_selesai TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  CONSTRAINT chk_usaha_jenis CHECK (jenis IN ('camilan','kue','minuman','makanan_berat','katering','lainnya')),
  CONSTRAINT chk_usaha_target CHECK (target_margin >= 1 AND target_margin <= 90),
  CONSTRAINT chk_usaha_tarif CHECK (tarif_tenaga_per_menit >= 0),
  CONSTRAINT chk_usaha_biaya CHECK (biaya_tetap_bulanan >= 0),
  CONSTRAINT chk_usaha_pembulatan CHECK (pembulatan_harga >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabel users: akun pemilik dan staf (AUTH-01 s.d. AUTH-03)
CREATE TABLE users (
  id CHAR(36) NOT NULL PRIMARY KEY,
  usaha_id CHAR(36) NOT NULL,
  nama VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(10) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_usaha (usaha_id),
  CONSTRAINT fk_users_usaha FOREIGN KEY (usaha_id) REFERENCES usaha(id) ON DELETE CASCADE,
  CONSTRAINT chk_users_role CHECK (role IN ('owner','staff'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Token akses Bearer (pengganti personal access token Sanctum). Hanya hash SHA-256 yang disimpan.
CREATE TABLE access_tokens (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  last_used_at DATETIME(3) NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_tokens_hash (token_hash),
  KEY idx_tokens_user (user_id),
  CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
