"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AuthProvider } from "@/lib/auth";
import { ToastProvider } from "./ui/toast";
import { ApiError } from "@/lib/api";
import { registerServiceWorker } from "@/lib/pwa";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
            // Tetap mencoba sekali saat offline agar service worker bisa menyajikan data terakhir.
            networkMode: "offlineFirst",
          },
          // Simpan perubahan langsung gagal dengan pesan jelas saat offline, bukan menggantung.
          mutations: { networkMode: "always" },
        },
      }),
  );
  useEffect(() => registerServiceWorker(), []);
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ToastProvider>{children}</ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
