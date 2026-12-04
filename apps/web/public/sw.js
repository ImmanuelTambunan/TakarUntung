/* Service worker TakarUntung: aplikasi bisa dipasang dan tetap terbuka saat offline.
 *
 * - Berkas statis Next (/_next/static, ikon, huruf) : cache-first, namanya sudah ber-hash.
 * - Halaman (navigasi dan muatan RSC)               : network-first, jatuh ke cache, lalu /offline.
 * - GET ke API yang membawa token                   : network-first, jatuh ke cache (data terakhir).
 * - Selain itu (POST/PUT/PATCH/DELETE, katalog publik) tidak disentuh.
 *
 * Cache API dihapus saat keluar/masuk akun (lihat src/lib/pwa.ts) agar data
 * satu pengguna tidak terlihat oleh pengguna lain di perangkat yang sama.
 */

const VERSI = "v1";
const STATIS = `tu-statis-${VERSI}`;
const HALAMAN = `tu-halaman-${VERSI}`;
const API = "tu-api";

const HALAMAN_AWAL = [
  "/",
  "/offline",
  "/masuk",
  "/dashboard",
  "/produk",
  "/bahan",
  "/dampak",
  "/penjualan",
  "/pengaturan",
  "/lainnya",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const halaman = await caches.open(HALAMAN);
      const statis = await caches.open(STATIS);
      const aset = new Set(["/icon.svg", "/icon-192.png", "/icon-512.png"]);
      await Promise.all(
        HALAMAN_AWAL.map(async (url) => {
          try {
            const res = await fetch(url, { cache: "no-store" });
            if (!res.ok) return;
            const html = await res.clone().text();
            // Ambil juga skrip dan CSS yang dipakai halaman agar bisa dibuka tanpa jaringan.
            for (const m of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) aset.add(m[0]);
            await halaman.put(url, res);
          } catch {
            /* halaman gagal diambil: dicoba lagi saat dikunjungi */
          }
        }),
      );
      await Promise.all(
        [...aset].map((url) => statis.add(url).catch(() => undefined)),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const pakai = new Set([STATIS, HALAMAN, API]);
      for (const nama of await caches.keys()) if (!pakai.has(nama)) await caches.delete(nama);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "hapus-cache-api") event.waitUntil(caches.delete(API));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|ico|woff2?)$/.test(url.pathname)) {
      event.respondWith(cacheDulu(req));
      return;
    }
    if (req.mode === "navigate") {
      event.respondWith(halaman(req));
      return;
    }
    // Muatan RSC dari navigasi klien (prefetch dilewati agar cache tidak membengkak).
    if ((url.searchParams.has("_rsc") || req.headers.get("RSC") === "1") && !req.headers.has("Next-Router-Prefetch")) {
      event.respondWith(jaringanDulu(req, HALAMAN));
    }
    return;
  }

  // Permintaan GET ke API Go milik pengguna yang masuk (membawa token), termasuk /auth/me
  // agar sesi tetap terbaca saat offline.
  if (url.pathname.includes("/api/") && req.headers.has("Authorization")) {
    event.respondWith(jaringanDulu(req, API));
  }
});

async function cacheDulu(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(STATIS)).put(req, res.clone());
  return res;
}

async function jaringanDulu(req, nama) {
  const cache = await caches.open(nama);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw err;
  }
}

async function halaman(req) {
  const cache = await caches.open(HALAMAN);
  const url = new URL(req.url);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(url.pathname, res.clone());
    return res;
  } catch {
    return (
      (await cache.match(url.pathname)) ||
      (await cache.match("/offline")) ||
      new Response("Sedang offline.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } })
    );
  }
}
