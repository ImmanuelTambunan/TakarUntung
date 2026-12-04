"use client";

import Link from "next/link";
import { TemaToggle } from "@/components/ui/tema-toggle";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Boxes,
  CircleHelp,
  CookingPot,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  Settings,
  Store,
  Waves,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import type { Notifikasi } from "@/lib/types";
import { tanggalWaktu } from "@/lib/format";
import { Wordmark, Logo } from "@/components/takar/logo";
import { Skeleton } from "@/components/ui/misc";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { Panduan, bukaPanduan } from "@/components/takar/panduan";

const NAV = [
  { href: "/dashboard", label: "Dashboard", short: "Beranda", icon: LayoutDashboard, owner: true },
  { href: "/produk", label: "Produk", short: "Produk", icon: CookingPot, owner: false },
  { href: "/bahan", label: "Bahan", short: "Bahan", icon: Boxes, owner: true },
  { href: "/dampak", label: "Dampak Harga", short: "Dampak", icon: Waves, owner: true },
  { href: "/penjualan", label: "Penjualan", short: "Penjualan", icon: ReceiptText, owner: false },
  { href: "/pengaturan", label: "Pengaturan", short: "Pengaturan", icon: Settings, owner: true },
];

/** Halaman yang boleh dibuka staf; sisanya diarahkan ke Penjualan (ALT-6). */
const STAFF_ALLOWED = ["/penjualan", "/produk", "/lainnya"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, user, usaha, isOwner } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isAdmin = user?.role === "admin";
  const staffBlocked =
    !!user && !isOwner && !isAdmin && !STAFF_ALLOWED.some((p) => pathname === p || (p !== "/produk" && pathname.startsWith(p + "/")));

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace(`/masuk?lanjut=${encodeURIComponent(pathname)}`);
    else if (isAdmin) router.replace("/admin");
    else if (staffBlocked) router.replace("/penjualan?ditolak=1");
    else if (isOwner && usaha && !usaha.onboarding_selesai && pathname === "/dashboard") router.replace("/onboarding");
  }, [ready, user, usaha, isOwner, isAdmin, staffBlocked, pathname, router]);

  if (!ready || !user || staffBlocked || isAdmin) {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Memuat">
        <Skeleton className="h-10 w-48" />
      </div>
    );
  }

  const nav = NAV.filter((n) => isOwner || !n.owner);
  const active = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <div className="min-h-dvh bg-buih-soft md:pl-20 lg:pl-64">
      {/* Sidebar: penuh di desktop, ikon saja di tablet */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-20 flex-col overflow-hidden bg-ocean text-white md:flex lg:w-64">
        <SidebarWaves />
        <div className="relative flex h-16 items-center px-5">
          <span className="hidden lg:block">
            <Wordmark inverted />
          </span>
          <span className="lg:hidden">
            <Logo inverted />
          </span>
        </div>
        <p className="relative mt-4 hidden px-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/40 lg:block">Menu</p>
        <nav className="relative mt-2 flex flex-1 flex-col gap-1 px-3" aria-label="Navigasi utama">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              title={n.label}
              className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                active(n.href)
                  ? "bg-white/12 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]"
                  : "text-white/65 hover:translate-x-0.5 hover:bg-white/6 hover:text-white"
              }`}
            >
              {active(n.href) && <span className="absolute -left-3 top-2 bottom-2 w-1 rounded-r-full bg-emas" aria-hidden />}
              <n.icon className={`h-5 w-5 shrink-0 transition-colors ${active(n.href) ? "text-emas" : "group-hover:text-white"}`} aria-hidden />
              <span className="hidden lg:inline">{n.label}</span>
            </Link>
          ))}
        </nav>
        <SidebarFooter />
      </aside>

      <TopBar />
      <OfflineBanner />

      <main id="konten" key={pathname} className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 animate-fade-up sm:px-6 md:pb-12 lg:px-8">
        {children}
      </main>

      <BottomNav isOwner={isOwner} active={active} />
      <Panduan />
    </div>
  );
}

function SidebarFooter() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  return (
    <div className="relative border-t border-white/10 p-3">
      <div className="mb-1 flex items-center gap-3 px-2 py-2 lg:rounded-xl lg:bg-white/6">
        <Avatar name={user?.nama ?? ""} />
        <div className="hidden min-w-0 lg:block">
          <p className="truncate text-sm font-semibold">{user?.nama}</p>
          <p className="truncate text-xs text-white/55">{user?.role === "owner" ? "Pemilik usaha" : "Staf"}</p>
        </div>
      </div>
      <button
        onClick={async () => {
          await signOut();
          router.replace("/masuk");
        }}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/65 transition-colors hover:bg-rugi/20 hover:text-white"
        title="Keluar"
      >
        <LogOut className="h-5 w-5" aria-hidden />
        <span className="hidden lg:inline">Keluar</span>
      </button>
    </div>
  );
}

function TopBar() {
  const { usaha, user, isOwner } = useAuth();
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-garis/70 bg-permukaan/75 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <span className="md:hidden">
          <Logo className="h-8 w-8" />
        </span>
        <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-arus-50 text-arus md:flex" aria-hidden>
          <Store className="h-4.5 w-4.5" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-display font-bold leading-tight text-laut">{usaha?.nama}</span>
          <span className="hidden text-xs text-teks-2 sm:block">{hariIni()}</span>
        </span>
      </div>
      <div className="flex items-center gap-2">
        <TemaToggle />
        <button
          onClick={bukaPanduan}
          className="rounded-xl border border-garis/70 bg-permukaan p-2 text-teks-2 shadow-sm transition-colors hover:border-arus/40 hover:text-laut"
          aria-label="Buka panduan singkat"
          title="Panduan singkat"
        >
          <CircleHelp className="h-5 w-5" aria-hidden />
        </button>
        {isOwner && <NotificationBell />}
        <span className="md:hidden">
          <Avatar name={user?.nama ?? ""} light />
        </span>
      </div>
    </header>
  );
}

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const router = useRouter();
  const { data } = useQuery({
    queryKey: ["notifikasi"],
    queryFn: () => api.get<{ data: Notifikasi[]; meta: { belum_dibaca: number } }>("/notifikasi"),
    refetchInterval: 60_000,
  });
  const baca = useMutation({
    mutationFn: (id: string) => api.patch(`/notifikasi/${id}/baca`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifikasi"] }),
  });
  const bacaSemua = useMutation({
    mutationFn: () => api.patch("/notifikasi/baca-semua"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifikasi"] }),
  });

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const unread = data?.meta.belum_dibaca ?? 0;
  const list = (data?.data ?? []).slice(0, 8);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-xl border border-garis/70 bg-permukaan p-2 text-teks-2 shadow-sm transition-colors hover:border-arus/40 hover:text-laut"
        aria-label={unread ? `Pemberitahuan, ${unread} belum dibaca` : "Pemberitahuan"}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rugi px-1 text-[10px] font-bold text-white ring-2 ring-permukaan">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 h-4.5 w-4.5 animate-ping rounded-full bg-rugi/40" aria-hidden />
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-garis bg-permukaan shadow-lift animate-rise">
          <div className="flex items-center justify-between border-b border-garis px-4 py-3">
            <p className="font-display font-semibold text-laut">Pemberitahuan</p>
            {unread > 0 && (
              <button className="text-xs font-medium text-arus hover:underline" onClick={() => bacaSemua.mutate()}>
                Tandai semua dibaca
              </button>
            )}
          </div>
          {list.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-teks-2">Belum ada pemberitahuan. Kami memberi tahu bila margin produk menipis atau rugi.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-garis overflow-y-auto">
              {list.map((n) => (
                <li key={n.id}>
                  <button
                    className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-buih ${n.dibaca_pada ? "opacity-60" : ""}`}
                    onClick={() => {
                      if (!n.dibaca_pada) baca.mutate(n.id);
                      setOpen(false);
                      router.push(`/produk/${n.produk_id}`);
                    }}
                  >
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.tipe === "margin_rugi" ? "bg-rugi" : "bg-tipis"}`} aria-hidden />
                    <span className="flex-1">
                      <span className="block text-sm text-teks">{n.pesan}</span>
                      <span className="mt-0.5 block text-xs text-teks-2">{tanggalWaktu(n.created_at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** Navigasi bawah ponsel: Beranda, Produk, Bahan, Dampak, Lainnya (Bab VI). */
function BottomNav({ isOwner, active }: { isOwner: boolean; active: (href: string) => boolean }) {
  const items = isOwner
    ? [NAV[0], NAV[1], NAV[2], NAV[3], { href: "/lainnya", short: "Lainnya", icon: Menu, label: "Lainnya", owner: false }]
    : [NAV[4], NAV[1], { href: "/lainnya", short: "Lainnya", icon: Menu, label: "Lainnya", owner: false }];
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-garis/70 bg-permukaan/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgb(11_42_67/0.15)] backdrop-blur-xl md:hidden"
      aria-label="Navigasi bawah"
    >
      <ul className="flex">
        {items.map((n) => {
          const on = active(n.href) || (n.href === "/lainnya" && (active("/penjualan") || active("/pengaturan")) && isOwner);
          return (
            <li key={n.href} className="flex-1">
              <Link
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold transition-colors ${on ? "text-arus" : "text-teks-2"}`}
              >
                <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-all ${on ? "bg-arus-50 scale-100" : "scale-90"}`}>
                  <n.icon className="h-5 w-5" aria-hidden />
                </span>
                {n.short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function hariIni() {
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

function Avatar({ name, light }: { name: string; light?: boolean }) {
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
        light ? "bg-dasar text-white" : "bg-gradient-to-br from-emas to-[#e89a2c] text-dasar shadow-[0_0_0_2px_rgb(255_255_255/0.15)]"
      }`}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/** Ornamen gelombang samar di sidebar. */
function SidebarWaves() {
  return (
    <svg className="pointer-events-none absolute inset-x-0 bottom-24 h-40 w-full opacity-[0.12]" viewBox="0 0 256 160" preserveAspectRatio="none" aria-hidden>
      <path d="M0 40 C40 24 80 56 128 40 S216 24 256 40" fill="none" stroke="white" strokeWidth="1.5" />
      <path d="M0 80 C40 64 80 96 128 80 S216 64 256 80" fill="none" stroke="white" strokeWidth="1.5" />
      <path d="M0 120 C40 104 80 136 128 120 S216 104 256 120" fill="none" stroke="#F2B84B" strokeWidth="1.5" strokeDasharray="4 6" />
    </svg>
  );
}
