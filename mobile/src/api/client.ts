import { API_URL } from "@/config";
import { tokenStore, type Tokens } from "./tokenStore";
import type { AuthResult, FieldError } from "./types";

/** Backend'in { error: { code, message, details } } yanıtları ve ağ hataları için tek hata tipi. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Doğrulama hatalarında alan bazında mesajlar: { username: "..." } */
  get fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {};
    const out: Record<string, string> = {};
    for (const d of this.details as FieldError[]) {
      if (d && typeof d.field === "string" && !out[d.field]) out[d.field] = d.message;
    }
    return out;
  }
}

export const NETWORK_ERROR_MESSAGE = "Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RequestOptions {
  method?: Method;
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  /** false ise Authorization başlığı eklenmez (giriş, kayıt, yenileme) */
  auth?: boolean;
}

/** Oturum tamamen düştüğünde (yenileme de başarısız) çağrılır; AuthProvider bağlar. */
let onSessionExpired: () => void = () => {};
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const qs = query
    ? Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== "")
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join("&")
    : "";
  return `${API_URL}/api/v1${path}${qs ? `?${qs}` : ""}`;
}

async function send(path: string, opts: RequestOptions, accessToken?: string): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  // FormData (dosya yükleme) gönderilirken Content-Type'ı sistem belirler
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  try {
    return await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? "GET",
      headers,
      body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
    });
  } catch (err) {
    // Asıl hata geliştirme konsolunda görünsün (ör. desteklenmeyen istek gövdesi)
    console.warn(`İstek gönderilemedi: ${opts.method ?? "GET"} ${path}`, err);
    throw new ApiError(0, "NETWORK_ERROR", NETWORK_ERROR_MESSAGE);
  }
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (res.ok) return data as T;
  const err = (data as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
  throw new ApiError(
    res.status,
    err?.code ?? "UNKNOWN_ERROR",
    err?.message ?? "Beklenmeyen bir hata oluştu.",
    err?.details,
  );
}

// Aynı anda gelen birden çok 401 tek bir yenileme isteğini bekler
let refreshing: Promise<Tokens | null> | null = null;

async function refreshTokens(): Promise<Tokens | null> {
  const tokens = tokenStore.get();
  if (!tokens) return null;
  try {
    const res = await send("/auth/refresh", { method: "POST", body: { refreshToken: tokens.refreshToken } });
    const result = await parse<AuthResult>(res);
    const next = { accessToken: result.accessToken, refreshToken: result.refreshToken };
    await tokenStore.save(next);
    return next;
  } catch (err) {
    // Ağ hatasında oturumu silmeyiz; yalnızca sunucu anahtarı reddettiyse çıkış yapılır
    if (err instanceof ApiError && err.status === 401) {
      await tokenStore.clear();
      onSessionExpired();
      return null;
    }
    throw err;
  }
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const useAuth = opts.auth !== false;
  let res = await send(path, opts, useAuth ? tokenStore.get()?.accessToken : undefined);

  // Erişim anahtarının süresi dolduysa bir kez yenileyip tekrar dene
  if (useAuth && res.status === 401 && tokenStore.get()) {
    const body = (await res
      .clone()
      .json()
      .catch(() => null)) as { error?: { code?: string } } | null;
    if (body?.error?.code === "TOKEN_INVALID") {
      refreshing ??= refreshTokens().finally(() => {
        refreshing = null;
      });
      const next = await refreshing;
      if (!next) throw new ApiError(401, "SESSION_EXPIRED", "Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.");
      res = await send(path, opts, next.accessToken);
    } else if (body?.error?.code === "ACCOUNT_INACTIVE") {
      await tokenStore.clear();
      onSessionExpired();
    }
  }
  return parse<T>(res);
}

/** Backend göreli medya bağlantısı döndürürse (PUBLIC_BASE_URL boşsa) başına sunucu adresi eklenir. */
export function absoluteUrl(url: string): string {
  return /^https?:\/\//.test(url) ? url : `${API_URL}${url}`;
}
