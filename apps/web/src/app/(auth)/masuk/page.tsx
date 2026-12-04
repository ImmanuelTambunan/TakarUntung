"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AuthPayload } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export default function MasukPage() {
  return (
    <Suspense>
      <MasukForm />
    </Suspense>
  );
}

function MasukForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const login = useMutation({
    mutationFn: () => api.post<{ data: AuthPayload }>("/auth/login", { email, password }),
    onSuccess: (res) => {
      signIn(res.data);
      const lanjut = params.get("lanjut");
      if (res.data.user.role === "admin") router.replace("/admin");
      else if (res.data.user.role === "staff") router.replace("/penjualan");
      else if (!res.data.usaha?.onboarding_selesai) router.replace("/onboarding");
      else router.replace(lanjut && lanjut.startsWith("/") ? lanjut : "/dashboard");
    },
  });
  const err = login.error instanceof ApiError ? login.error : null;

  return (
    <div>
      <h1 className="text-3xl font-bold">Masuk</h1>
      <p className="mt-2 text-teks-2">Lanjutkan memantau laba tiap produk usaha Anda.</p>
      {params.get("sesi") === "habis" && (
        <p className="mt-4 rounded-lg bg-tipis-50 px-3 py-2 text-sm text-tipis" role="status">
          Sesi Anda berakhir. Silakan masuk kembali.
        </p>
      )}
      {params.get("sesi") === "ditangguhkan" && (
        <p className="mt-4 rounded-lg bg-rugi-50 px-3 py-2 text-sm text-rugi" role="status">
          Akun usaha ini sedang ditangguhkan oleh pengelola TakarUntung. Hubungi pengelola untuk membukanya kembali.
        </p>
      )}
      <form
        className="mt-8 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          login.mutate();
        }}
        noValidate
      >
        <Field label="Email" error={err?.field("email")}>
          {(p) => (
            <Input {...p} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          )}
        </Field>
        <Field label="Kata sandi" error={err?.field("password")}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          )}
        </Field>
        {err && !err.field("email") && !err.field("password") && (
          <p className="rounded-lg bg-rugi-50 px-3 py-2 text-sm text-rugi" role="alert">
            {err.message}
          </p>
        )}
        <Button type="submit" size="lg" loading={login.isPending}>
          Masuk
        </Button>
      </form>
      <div className="mt-6 rounded-xl border border-dashed border-garis bg-permukaan p-4 text-sm text-teks-2">
        <p className="font-medium text-laut">Akun demo untuk juri (data DUMMY)</p>
        <p className="mt-1">
          Pemilik: <code className="text-laut">sari@contoh.id</code> · Staf: <code className="text-laut">dimas@contoh.id</code>
          <br />
          Admin: <code className="text-laut">admin@takaruntung.id</code>
          <br />
          Kata sandi semuanya: <code className="text-laut">rahasia123</code>
        </p>
        <button
          type="button"
          className="mt-2 font-medium text-arus hover:underline"
          onClick={() => {
            setEmail("sari@contoh.id");
            setPassword("rahasia123");
          }}
        >
          Isi akun pemilik demo
        </button>
      </div>
      <p className="mt-6 text-sm text-teks-2">
        Belum punya akun?{" "}
        <Link href="/daftar" className="font-medium text-arus hover:underline">
          Daftarkan usaha
        </Link>
      </p>
    </div>
  );
}
