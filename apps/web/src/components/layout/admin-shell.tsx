"use client";

import Link from "next/link";
import { TemaToggle } from "@/components/ui/tema-toggle";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { BookOpenCheck, LayoutGrid, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Wordmark } from "@/components/takar/logo";
import { Skeleton } from "@/components/ui/misc";

const NAV = [
  { href: "/admin", label: "Ringkasan & usaha", icon: LayoutGrid },
  { href: "/admin/template", label: "Template resep", icon: BookOpenCheck },
];

/** Kerangka halaman admin platform (ADM-01): terpisah dari aplikasi UMKM. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const { ready, user, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace(`/masuk?lanjut=${encodeURIComponent(pathname)}`);
    else if (!isAdmin) router.replace(user.role === "staff" ? "/penjualan" : "/dashboard");
  }, [ready, user, isAdmin, pathname, router]);

  if (!ready || !isAdmin) {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Memuat">
        <Skeleton className="h-10 w-48" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-buih-soft">
      <header className="bg-ocean text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Wordmark inverted />
            <span className="inline-flex items-center gap-1 rounded-full bg-emas/15 px-2.5 py-0.5 text-xs font-semibold text-emas ring-1 ring-emas/30">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Admin
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-white/70 sm:block">{user?.nama}</span>
            <TemaToggle onDark />
            <button
              onClick={async () => {
                await signOut();
                router.replace("/masuk");
              }}
              className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-white/75 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" aria-hidden /> Keluar
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8" aria-label="Navigasi admin">
          {NAV.map((n) => {
            const on = pathname === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`inline-flex shrink-0 items-center gap-2 rounded-t-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                  on ? "bg-buih text-laut" : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <n.icon className="h-4 w-4" aria-hidden /> {n.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main id="konten" key={pathname} className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 animate-fade-up sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
