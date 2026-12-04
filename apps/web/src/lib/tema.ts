"use client";

import { useSyncExternalStore } from "react";

export type PilihanTema = "terang" | "gelap" | "sistem";

const KUNCI = "takaruntung.tema";
const EVENT = "takaruntung:tema";

/** Skrip kecil di <head>: memasang kelas .dark sebelum halaman tampil agar tidak berkedip. */
export const skripTema = `(function(){try{var t=localStorage.getItem("${KUNCI}");var d=t==="gelap"||(t!=="terang"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

function bacaPilihan(): PilihanTema {
  try {
    const t = localStorage.getItem(KUNCI);
    return t === "terang" || t === "gelap" ? t : "sistem";
  } catch {
    return "sistem";
  }
}

const mq = () => window.matchMedia("(prefers-color-scheme: dark)");

function terapkan() {
  const p = bacaPilihan();
  const gelap = p === "gelap" || (p === "sistem" && mq().matches);
  document.documentElement.classList.toggle("dark", gelap);
  document.querySelector('meta[name="theme-color"]:not([media])')?.setAttribute("content", gelap ? "#0A1824" : "#0B2A43");
}

/**
 * Simpan pilihan lalu terapkan dengan transisi halus: lingkaran warna baru menyebar dari titik
 * yang diklik (View Transitions API). Peramban tanpa dukungan memakai crossfade warna singkat;
 * pengguna yang memilih "kurangi gerak" langsung berganti tanpa animasi.
 */
export function setTema(p: PilihanTema, asal?: { x: number; y: number }) {
  try {
    if (p === "sistem") localStorage.removeItem(KUNCI);
    else localStorage.setItem(KUNCI, p);
  } catch {
    /* penyimpanan diblokir: tetap berlaku sampai halaman dimuat ulang */
  }
  const ganti = () => {
    terapkan();
    window.dispatchEvent(new Event(EVENT));
  };
  const html = document.documentElement;
  const akanGelap = p === "gelap" || (p === "sistem" && mq().matches);
  if (akanGelap === html.classList.contains("dark") || matchMedia("(prefers-reduced-motion: reduce)").matches) return ganti();

  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  if (!doc.startViewTransition) {
    html.classList.add("tema-beralih");
    ganti();
    window.setTimeout(() => html.classList.remove("tema-beralih"), 450);
    return;
  }
  const x = asal?.x ?? window.innerWidth / 2;
  const y = asal?.y ?? 0;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const t = doc.startViewTransition(() => {
    // tanpa React render di dalam callback: kelas dan state langsung berubah sinkron
    ganti();
  });
  t.ready
    .then(() => {
      html.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
}

/** Titik tengah elemen yang diklik, untuk pusat lingkaran transisi. */
export function titikDari(el: Element) {
  const b = el.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
}

function subscribe(cb: () => void) {
  const onSistem = () => {
    terapkan();
    cb();
  };
  const m = mq();
  m.addEventListener("change", onSistem);
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onSistem);
  return () => {
    m.removeEventListener("change", onSistem);
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onSistem);
  };
}

/** Pilihan tema pengguna dan apakah layar sedang gelap. */
export function useTema() {
  const pilihan = useSyncExternalStore(subscribe, bacaPilihan, () => "sistem" as PilihanTema);
  const gelap = useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
  return { pilihan, gelap };
}
