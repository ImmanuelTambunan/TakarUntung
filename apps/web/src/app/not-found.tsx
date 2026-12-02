import { ButtonLink } from "@/components/ui/button";
import { SeabedArt } from "@/components/ui/misc";

export default function NotFound() {
  return (
    <main id="konten" className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <SeabedArt className="h-28 w-48" />
      <h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1>
      <p className="max-w-sm text-teks-2">Halaman ini mungkin sudah dipindah atau tautannya salah ketik.</p>
      <ButtonLink href="/dashboard">Kembali ke dashboard</ButtonLink>
    </main>
  );
}
