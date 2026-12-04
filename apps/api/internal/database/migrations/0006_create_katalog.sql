-- Katalog publik (KTL-01): etalase produk tanpa login dengan pemesanan lewat WhatsApp.
-- Hanya nama, deskripsi, dan harga jual yang ditampilkan; HPP dan margin tetap rahasia.
ALTER TABLE usaha
  ADD COLUMN katalog_aktif TINYINT(1) NOT NULL DEFAULT 0 AFTER onboarding_selesai,
  ADD COLUMN katalog_slug VARCHAR(40) NULL AFTER katalog_aktif,
  ADD COLUMN whatsapp VARCHAR(20) NULL AFTER katalog_slug,
  ADD COLUMN katalog_deskripsi VARCHAR(280) NULL AFTER whatsapp,
  ADD UNIQUE KEY uq_usaha_katalog_slug (katalog_slug);

ALTER TABLE produk
  ADD COLUMN tampil_katalog TINYINT(1) NOT NULL DEFAULT 1 AFTER aktif,
  ADD COLUMN deskripsi VARCHAR(280) NULL AFTER tampil_katalog;
