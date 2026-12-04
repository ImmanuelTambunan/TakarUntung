import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { Providers } from "@/components/providers";
import { skripTema } from "@/lib/tema";

export const metadata: Metadata = {
  title: { default: "TakarUntung — Tahu laba tiap produk", template: "%s · TakarUntung" },
  description:
    "Aplikasi web untuk UMKM makanan-minuman: hitung HPP per produk, tetapkan harga, dan lihat seketika produk mana yang berubah dari untung menjadi rugi saat harga bahan naik.",
  applicationName: "TakarUntung",
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "TakarUntung", statusBarStyle: "default" },
  // Karya lomba: jangan diindeks mesin pencari selama masa penjurian.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0B2A43" },
    { media: "(prefers-color-scheme: dark)", color: "#0A1824" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: skripTema }} />
      </head>
      <body>
        <a
          href="#konten"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-permukaan focus:px-4 focus:py-2 focus:text-laut focus:shadow"
        >
          Lompat ke konten
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
