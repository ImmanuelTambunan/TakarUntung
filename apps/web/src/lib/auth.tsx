"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, getToken, setToken } from "./api";
import { clearApiCache } from "./pwa";
import type { AuthPayload, User, Usaha } from "./types";

interface AuthState {
  ready: boolean;
  user: User | null;
  usaha: Usaha | null;
  isOwner: boolean;
  signIn: (payload: AuthPayload) => void;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  setUsaha: (u: Usaha) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [usaha, setUsaha] = useState<Usaha | null>(null);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setUsaha(null);
      setReady(true);
      return;
    }
    try {
      const res = await api.get<{ data: { user: User; usaha: Usaha } }>("/auth/me");
      setUser(res.data.user);
      setUsaha(res.data.usaha);
    } catch {
      setUser(null);
      setUsaha(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memuat sesi sekali saat aplikasi dibuka
    refresh();
  }, [refresh]);

  const signIn = useCallback(
    (p: AuthPayload) => {
      qc.clear();
      void clearApiCache();
      setToken(p.token);
      setUser(p.user);
      setUsaha(p.usaha);
      setReady(true);
    },
    [qc],
  );

  const signOut = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      /* token mungkin sudah kedaluwarsa */
    }
    setToken(null);
    setUser(null);
    setUsaha(null);
    qc.clear();
    await clearApiCache();
  }, [qc]);

  const value = useMemo<AuthState>(
    () => ({ ready, user, usaha, isOwner: user?.role === "owner", signIn, signOut, refresh, setUsaha }),
    [ready, user, usaha, signIn, signOut, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}
