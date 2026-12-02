"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AuthPayload } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";

export default function DaftarPage() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [form, setForm] = useState({ nama: "", email: "", password: "", nama_usaha: "", jenis_usaha: "" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const jenis = useQuery({
    queryKey: ["jenis-usaha"],
    queryFn: () => api.get<{ data: { value: string; label: string }[] }>("/meta/jenis-usaha"),
    staleTime: Infinity,
  });

  const reg = useMutation({
    mutationFn: () => api.post<{ data: AuthPayload }>("/auth/register", form),
    onSuccess: (res) => {
      signIn(res.data);
      router.replace("/onboarding");
    },
  });
  const err = reg.error instanceof ApiError ? reg.error : null;

  return (
    <div>
      <h1 className="text-3xl font-bold">Daftarkan usaha</h1>
      <p className="mt-2 text-teks-2">Gratis. Cukup nama, email, dan nama usaha. Data usaha Anda tidak dibagikan.</p>
      <form
        className="mt-8 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          reg.mutate();
        }}
        noValidate
      >
        <Field label="Nama Anda" error={err?.field("nama")}>
          {(p) => <Input {...p} autoComplete="name" value={form.nama} onChange={set("nama")} />}
        </Field>
        <Field label="Email" error={err?.field("email")}>
          {(p) => <Input {...p} type="email" autoComplete="email" value={form.email} onChange={set("email")} />}
        </Field>
        <Field label="Kata sandi" error={err?.field("password")} help="Minimal 8 karakter.">
          {(p) => <Input {...p} type="password" autoComplete="new-password" value={form.password} onChange={set("password")} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama usaha" error={err?.field("nama_usaha")}>
            {(p) => <Input {...p} value={form.nama_usaha} onChange={set("nama_usaha")} placeholder="mis. Keripik Bu Sari" />}
          </Field>
          <Field label="Jenis usaha" error={err?.field("jenis_usaha")}>
            {(p) => (
              <Select {...p} value={form.jenis_usaha} onChange={set("jenis_usaha")}>
                <option value="">Pilih jenis</option>
                {jenis.data?.data.map((j) => (
                  <option key={j.value} value={j.value}>
                    {j.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {err && Object.keys(err.errors).length === 0 && (
          <p className="rounded-lg bg-rugi-50 px-3 py-2 text-sm text-rugi" role="alert">
            {err.message}
          </p>
        )}
        <Button type="submit" size="lg" loading={reg.isPending}>
          Daftar dan mulai
        </Button>
        <p className="text-xs text-teks-2">
          Dengan mendaftar Anda menyetujui{" "}
          <Link href="/privasi" className="underline">
            kebijakan privasi
          </Link>{" "}
          kami.
        </p>
      </form>
      <p className="mt-6 text-sm text-teks-2">
        Sudah punya akun?{" "}
        <Link href="/masuk" className="font-medium text-arus hover:underline">
          Masuk
        </Link>
      </p>
    </div>
  );
}
