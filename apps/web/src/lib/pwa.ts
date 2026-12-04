"use client";

// PWA: pendaftaran service worker, status koneksi, dan tombol "Pasang aplikasi".

import { useEffect, useState, useSyncExternalStore } from "react";

const API_CACHE = "tu-api";

/** Didaftarkan hanya pada build produksi agar tidak mengganggu hot reload saat pengembangan. */
export function registerServiceWorker() {
  if (process.env.NODE_ENV !== "production") return;
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  const daftar = () => navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  if (document.readyState === "complete") daftar();
  else window.addEventListener("load", daftar, { once: true });
}

/** Hapus data API yang tersimpan untuk offline (dipanggil saat keluar dan masuk akun). */
export async function clearApiCache() {
  try {
    if (typeof caches !== "undefined") await caches.delete(API_CACHE);
  } catch {
    /* Cache Storage tidak tersedia */
  }
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** true bila peramban melaporkan perangkat sedang offline. */
export function useOffline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => !navigator.onLine,
    () => false,
  );
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/**
 * Status pemasangan aplikasi.
 * - "siap": peramban menyediakan dialog pasang (Chrome/Edge Android & desktop).
 * - "ios": Safari iPhone/iPad, dipasang lewat Bagikan > Tambahkan ke Layar Utama.
 * - "terpasang": sedang berjalan sebagai aplikasi.
 * - "manual": peramban lain; pasang lewat menu peramban.
 */
export function useInstallApp() {
  const [, setTick] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- status peramban baru diketahui setelah mount
    setMounted(true);
    const l = () => setTick((t) => t + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  let status: "siap" | "ios" | "terpasang" | "manual" | "memuat" = "memuat";
  if (mounted) {
    if (isStandalone()) status = "terpasang";
    else if (deferred) status = "siap";
    else if (isIos()) status = "ios";
    else status = "manual";
  }

  const pasang = async () => {
    if (!deferred) return false;
    const ev = deferred;
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    deferred = null;
    listeners.forEach((l) => l());
    return outcome === "accepted";
  };

  return { status, pasang };
}
