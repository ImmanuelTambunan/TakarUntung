"use client";

import { useEffect, useState } from "react";

/** Menunda nilai sampai pengguna berhenti mengubahnya (dipakai simulasi, jeda 300 ms). */
export function useDebounced<T>(value: T, delay = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}
