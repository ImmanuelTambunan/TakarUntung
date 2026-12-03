export type Role = "owner" | "staff" | "admin";
export type Status = "belum_ada_resep" | "sehat" | "tipis" | "rugi";
export type Tipe = "bahan" | "kemasan";
export type Satuan = "g" | "ml" | "pcs";
export type Basis = "per_batch" | "per_unit";

export interface User {
  id: string;
  nama: string;
  email: string;
  role: Role;
}

export interface Usaha {
  id: string;
  nama: string;
  jenis: string;
  kota: string | null;
  target_margin: number;
  tarif_tenaga_per_menit: number;
  biaya_tetap_bulanan: number;
  pembulatan_harga: number;
  onboarding_selesai: boolean;
  katalog_aktif: boolean;
  katalog_slug: string | null;
  whatsapp: string | null;
  katalog_deskripsi: string | null;
}

export interface AuthPayload {
  token: string;
  user: User;
  /** null untuk admin platform (ADM-01). */
  usaha: Usaha | null;
}

export interface Bahan {
  id: string;
  nama: string;
  tipe: Tipe;
  satuan_dasar: Satuan;
  harga_per_satuan: number | null;
  aktif: boolean;
  dipakai_produk: number;
  updated_at: string;
}

export interface HargaBahan {
  id: string;
  harga_beli: number;
  jumlah_beli: number;
  harga_per_satuan: number;
  tanggal: string;
  catatan: string | null;
  created_at: string;
}

export interface Produk {
  id: string;
  nama: string;
  unit_per_batch: number;
  harga_jual: number;
  biaya_platform_persen: number;
  target_margin: number | null;
  target_margin_efektif: number;
  menit_kerja_per_batch: number;
  overhead_per_batch: number;
  aktif: boolean;
  tampil_katalog: boolean;
  deskripsi: string | null;
  hpp: number | null;
  margin: number | null;
  laba_per_unit: number | null;
  status: Status;
  jumlah_bahan: number;
  updated_at: string;
}

export interface BahanDetail extends Bahan {
  produk_pemakai: Produk[];
  riwayat_harga: HargaBahan[];
}

export interface Rincian {
  bahan: number;
  tenaga: number;
  overhead: number;
  kemasan: number;
  platform: number;
}

export interface ItemBiaya {
  bahan_id: string;
  nama: string;
  tipe: Tipe;
  biaya_per_batch: number;
  biaya_per_unit: number;
  porsi_persen: number;
  harga_kosong: boolean;
}

export interface Hasil {
  ada_resep: boolean;
  hpp: number;
  laba_per_unit: number;
  margin: number;
  status: Status;
  target_margin: number;
  rincian: Rincian;
  items: ItemBiaya[];
  total_bahan_batch: number;
  tenaga_batch: number;
  harga_rekomendasi: number | null;
  harga_rekomendasi_mentah: number | null;
  rekomendasi_galat?: string;
  harga_kosong: string[];
}

export interface ResepRow {
  id: string;
  bahan_id: string;
  nama: string;
  tipe: Tipe;
  satuan: Satuan;
  takaran: number;
  basis: Basis;
  harga_per_satuan: number | null;
  aktif: boolean;
  biaya_per_batch: number;
  biaya_per_unit: number;
  porsi_persen: number;
}

export interface ProdukDetail extends Produk {
  resep: ResepRow[];
  hasil: Hasil;
  bep: { biaya_tetap_bulanan: number; unit_per_bulan: number | null; tercapai: boolean };
  tarif_tenaga_per_menit: number;
}

export interface DampakItem {
  produk_id: string;
  nama: string;
  hpp_lama: number | null;
  hpp_baru: number | null;
  margin_lama: number | null;
  margin_baru: number | null;
  status_lama: Status;
  status_baru: Status;
  harga_jual: number;
  harga_saran: number | null;
}

export interface Dampak {
  id: string;
  bahan: {
    id: string;
    nama: string;
    tipe: Tipe;
    satuan_dasar: Satuan;
    harga_lama: number | null;
    harga_baru: number;
    perubahan_persen: number | null;
  };
  jumlah_terdampak: number;
  produk_terdampak: DampakItem[];
  created_at: string;
}

export interface HppRiwayat {
  id: string;
  hpp: number;
  harga_jual: number;
  margin: number;
  status: Status;
  pemicu: "harga_bahan" | "resep" | "harga_jual" | "parameter";
  dihitung_pada: string;
}

export interface Penjualan {
  id: string;
  produk_id: string;
  produk_nama: string;
  tanggal: string;
  jumlah: number;
  harga_jual_snapshot: number;
  biaya_platform_persen_snapshot: number;
  hpp_snapshot: number;
  omzet: number;
  laba: number;
  created_at: string;
}

export interface Notifikasi {
  id: string;
  tipe: "margin_tipis" | "margin_rugi";
  produk_id: string;
  bahan_id: string | null;
  pesan: string;
  dibaca_pada: string | null;
  created_at: string;
}

export interface Ringkasan {
  usaha: Usaha;
  jumlah_produk: number;
  status: Record<Status, number>;
  margin_terendah: Produk[];
  dampak_terbaru: Dampak[];
  jumlah_bahan: number;
  bahan_tanpa_harga: number;
  notifikasi_belum_baca: number;
  langkah: { punya_bahan: boolean; punya_produk: boolean; punya_resep: boolean };
}

export interface Insight {
  tipe: "terlaris_margin_tipis" | "margin_turun" | "bahan_dominan";
  judul: string;
  pesan: string;
  produk_id: string;
  bahan_id?: string;
}

export interface InsightResponse {
  periode_hari: number;
  dari: string;
  total: {
    jumlah: number;
    omzet: number;
    laba: number;
    biaya_tetap_periode: number;
    laba_bersih: number;
  };
  per_produk: { produk_id: string; nama: string; jumlah: number; omzet: number; laba: number }[];
  insight: Insight[];
  bep: { produk_id: string; nama: string; laba_per_unit: number | null; unit_per_bulan: number | null; tercapai: boolean }[];
  biaya_tetap_bulanan: number;
}

export interface ListMeta {
  page: number;
  per_page: number;
  total: number;
  last_page?: number;
}

export interface Paged<T> {
  data: T[];
  meta: ListMeta;
}

/** Respons GET /publik/katalog/{slug}: tanpa HPP, margin, atau resep. */
export interface KatalogPublik {
  usaha: {
    nama: string;
    jenis: string;
    kota: string | null;
    deskripsi: string | null;
    whatsapp: string | null;
    slug: string;
  };
  produk: { id: string; nama: string; deskripsi: string | null; harga_jual: number }[];
}

// IMP-01: impor bahan dari CSV
export type AksiImpor = "baru" | "perbarui_harga" | "lewati" | "galat";

export interface BarisImpor {
  baris: number;
  nama: string;
  tipe: Tipe | "";
  satuan_dasar: Satuan | "";
  satuan_beli: string;
  jumlah_beli: number | null;
  harga_beli: number | null;
  harga_per_satuan: number | null;
  aksi: AksiImpor;
  pesan: string;
}

export interface HasilImpor {
  baris: BarisImpor[];
  ringkasan: Record<AksiImpor, number>;
  disimpan: boolean;
}

// ADM-01: template resep dan admin platform
export interface TemplateItem {
  nama_bahan: string;
  tipe: Tipe;
  satuan_dasar: Satuan;
  takaran: number;
  basis: Basis;
  tersedia?: boolean;
  ada_harga?: boolean;
}

export interface TemplateResep {
  id: string;
  nama: string;
  jenis: string;
  jenis_label: string;
  deskripsi: string | null;
  unit_per_batch: number;
  menit_kerja_per_batch: number;
  aktif?: boolean;
  cocok_jenis?: boolean;
  items: TemplateItem[];
  updated_at: string;
}

export interface AdminRingkasan {
  usaha_total: number;
  usaha_baru_30_hari: number;
  usaha_aktif_7_hari: number;
  usaha_ditangguhkan: number;
  katalog_aktif: number;
  pengguna: { pemilik: number; staf: number };
  produk_aktif: number;
  status_margin: Record<Status, number>;
  penjualan_30_hari: number;
  perubahan_harga_30_hari: number;
  template_aktif: number;
  jenis_usaha: Record<string, number>;
}

export interface AdminUsaha {
  id: string;
  nama: string;
  jenis: string;
  kota: string | null;
  pemilik: { nama: string | null; email: string | null };
  jumlah_staf: number;
  jumlah_produk: number;
  produk_rugi: number;
  katalog_aktif: boolean;
  terakhir_aktif: string | null;
  ditangguhkan_pada: string | null;
  created_at: string;
}
