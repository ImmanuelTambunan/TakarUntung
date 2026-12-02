// Format angka sesuai Bab VI PRD: Rp7.675, persen 1-2 desimal, tanggal 26 Nov 2026.
import type { Satuan, Status } from "./types";

const rp = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const rpDetail = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

export function rupiah(n: number | null | undefined, opts?: { detail?: boolean; sign?: boolean }): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "–";
  const fmt = opts?.detail ? rpDetail : rp;
  const abs = fmt.format(Math.abs(opts?.detail ? n : Math.round(n)));
  const neg = n < 0 && (opts?.detail ? n : Math.round(n)) !== 0;
  if (neg) return `-Rp${abs}`;
  return `${opts?.sign && n > 0 ? "+" : ""}Rp${abs}`;
}

export function angka(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined) return "–";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: digits }).format(n);
}

export function persen(n: number | null | undefined, digits = 2, sign = false): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "–";
  const s = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: digits }).format(n);
  return `${sign && n > 0 ? "+" : ""}${s}%`;
}

const bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function tanggal(s: string | null | undefined): string {
  if (!s) return "–";
  const d = s.length === 10 ? new Date(s + "T00:00:00") : new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return `${d.getDate()} ${bulan[d.getMonth()]} ${d.getFullYear()}`;
}

export function tanggalWaktu(s: string): string {
  const d = new Date(s);
  const jam = `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
  return `${tanggal(s)}, ${jam}`;
}

export function hariIni(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function tanggalLalu(hari: number): string {
  const d = new Date();
  d.setDate(d.getDate() - hari);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const satuanLabel: Record<Satuan, string> = { g: "gram", ml: "ml", pcs: "pcs" };

/** Pilihan satuan beli yang dapat dikonversi ke satuan dasar. */
export const satuanBeli: Record<Satuan, { value: string; label: string }[]> = {
  g: [
    { value: "kg", label: "kg" },
    { value: "g", label: "gram" },
  ],
  ml: [
    { value: "l", label: "liter" },
    { value: "ml", label: "ml" },
  ],
  pcs: [
    { value: "pcs", label: "pcs" },
    { value: "lusin", label: "lusin" },
  ],
};

export const statusLabel: Record<Status, string> = {
  belum_ada_resep: "Belum ada resep",
  sehat: "Sehat",
  tipis: "Tipis",
  rugi: "Rugi",
};

export const pemicuLabel: Record<string, string> = {
  harga_bahan: "Harga bahan",
  resep: "Resep",
  harga_jual: "Harga jual",
  parameter: "Parameter usaha",
};
