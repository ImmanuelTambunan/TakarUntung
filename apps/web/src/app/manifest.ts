import type { MetadataRoute } from "next";

// Manifes PWA: TakarUntung bisa dipasang di layar utama ponsel dan dibuka seperti aplikasi.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "TakarUntung",
    short_name: "TakarUntung",
    description: "Hitung HPP, tetapkan harga, dan lihat seketika produk yang berubah rugi saat harga bahan naik.",
    lang: "id",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F4F8FA",
    theme_color: "#0B2A43",
    categories: ["business", "finance", "productivity"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Catat penjualan", url: "/penjualan", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Dampak harga bahan", url: "/dampak", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
