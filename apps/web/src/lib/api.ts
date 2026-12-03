// Klien API: semua permintaan JSON ke backend Go membawa token Bearer.

const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1").replace(/\/$/, "");
const TOKEN_KEY = "takaruntung.token";

export class ApiError extends Error {
  status: number;
  code: string;
  errors: Record<string, string[]>;
  body: Record<string, unknown>;

  constructor(status: number, body: Record<string, unknown>) {
    super((body.message as string) || "Terjadi galat.");
    this.status = status;
    this.code = (body.code as string) || "error";
    this.errors = (body.errors as Record<string, string[]>) || {};
    this.body = body;
  }

  /** Pesan pertama untuk kolom tertentu. */
  field(name: string): string | undefined {
    return this.errors[name]?.[0];
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* penyimpanan diblokir: sesi hanya berlaku di tab ini */
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(BASE_URL + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, {
      message: "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.",
      code: "network_error",
    });
  }

  if (res.status === 204) return undefined as T;
  let json: Record<string, unknown> = {};
  try {
    json = await res.json();
  } catch {
    /* respons kosong */
  }

  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith("/auth/login")) {
      setToken(null);
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/masuk")) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- di luar komponen React
        window.location.href = "/masuk?sesi=habis";
      }
    }
    // Usaha ditangguhkan admin (ADM-01): token tidak lagi berlaku.
    if (res.status === 403 && json.code === "usaha_ditangguhkan" && token) {
      setToken(null);
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/masuk")) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- di luar komponen React
        window.location.href = "/masuk?sesi=ditangguhkan";
      }
    }
    throw new ApiError(res.status, json);
  }
  return json as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body ?? {}),
  del: <T = void>(path: string) => request<T>("DELETE", path),
  /** Mengunduh berkas (mis. CSV) dengan token. */
  async download(path: string, filename: string) {
    const res = await fetch(BASE_URL + path, { headers: { Authorization: `Bearer ${getToken() ?? ""}` } });
    if (!res.ok) throw new ApiError(res.status, { message: "Gagal mengunduh berkas." });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },
};

/** Membuat query string dari objek, mengabaikan nilai kosong. */
export function qs(params: Record<string, string | number | boolean | undefined | null>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}
