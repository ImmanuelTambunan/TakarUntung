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

export function setTema(p: PilihanTema) {
  try {
    if (p === "sistem") localStorage.removeItem(KUNCI);
    else localStorage.setItem(KUNCI, p);
  } catch {
    /* penyimpanan diblokir: tetap berlaku sampai halaman dimuat ulang */
  }
  terapkan();
  window.dispatchEvent(new Event(EVENT));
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
