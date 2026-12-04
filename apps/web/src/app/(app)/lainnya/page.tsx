"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, CircleHelp, LogOut, ReceiptText, Settings, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/ui/misc";
import { InstallCard } from "@/components/pwa/install-card";
import { bukaPanduan } from "@/components/takar/panduan";

/** Menu "Lainnya" pada navigasi bawah ponsel. */
export default function LainnyaPage() {
  const { user, isOwner, signOut } = useAuth();
  const router = useRouter();
  const items = [
    { href: "/penjualan", label: "Penjualan", icon: ReceiptText, show: true },
    { href: "/pengaturan", label: "Pengaturan usaha", icon: Settings, show: isOwner },
    { href: "/privasi", label: "Kebijakan privasi", icon: ShieldCheck, show: true },
  ].filter((i) => i.show);
  return (
    <>
      <PageHeader title="Lainnya" description={`${user?.nama} · ${isOwner ? "Pemilik usaha" : "Staf"}`} />
      <div className="mb-4">
        <InstallCard />
      </div>
      <ul className="card divide-y divide-garis">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="flex items-center gap-3 px-4 py-4 hover:bg-buih">
              <i.icon className="h-5 w-5 text-arus" aria-hidden />
              <span className="flex-1 font-medium text-laut">{i.label}</span>
              <ChevronRight className="h-4 w-4 text-teks-2" aria-hidden />
            </Link>
          </li>
        ))}
        <li>
          <button className="flex w-full items-center gap-3 px-4 py-4 text-left hover:bg-buih" onClick={bukaPanduan}>
            <CircleHelp className="h-5 w-5 text-arus" aria-hidden />
            <span className="flex-1 font-medium text-laut">Panduan singkat</span>
            <ChevronRight className="h-4 w-4 text-teks-2" aria-hidden />
          </button>
        </li>
        <li>
          <button
            className="flex w-full items-center gap-3 px-4 py-4 text-left hover:bg-buih"
            onClick={async () => {
              await signOut();
              router.replace("/masuk");
            }}
          >
            <LogOut className="h-5 w-5 text-rugi" aria-hidden />
            <span className="flex-1 font-medium text-rugi">Keluar</span>
          </button>
        </li>
      </ul>
    </>
  );
}
