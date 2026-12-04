import { rupiah } from "./format";

export type Keranjang = Record<string, number>;

/** Alamat katalog publik untuk dibagikan pemilik. */
export function katalogUrl(slug: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/k/${slug}`;
}

/** Nomor 62xxx ditampilkan sebagai +62 812-3456-7890. */
export function formatWa(wa: string): string {
  const lokal = wa.replace(/^62/, "");
  return `+62 ${lokal.replace(/(\d{3})(\d{4})(\d+)/, "$1-$2-$3")}`;
}

/** Pesan pesanan untuk WhatsApp: rincian item, total, dan isian nama/alamat. */
export function pesanWhatsapp(
  usaha: string,
  items: { nama: string; harga_jual: number; jumlah: number }[],
  catatan?: string,
): string {
  const total = items.reduce((s, it) => s + it.harga_jual * it.jumlah, 0);
  const baris = items.map((it) => `• ${it.jumlah} x ${it.nama} @${rupiah(it.harga_jual)} = ${rupiah(it.harga_jual * it.jumlah)}`);
  return [
    `Halo ${usaha}, saya ingin memesan:`,
    ...baris,
    "",
    `Total: ${rupiah(total)}`,
    ...(catatan?.trim() ? ["", `Catatan: ${catatan.trim()}`] : []),
    "",
    "Nama:",
    "Alamat/ambil di tempat:",
  ].join("\n");
}

export function waLink(wa: string, pesan: string): string {
  return `https://wa.me/${wa}?text=${encodeURIComponent(pesan)}`;
}
