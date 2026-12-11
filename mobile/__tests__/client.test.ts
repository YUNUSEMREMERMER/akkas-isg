import { ApiError, absoluteUrl, request, setSessionExpiredHandler } from "@/api/client";
import { tokenStore } from "@/api/tokenStore";
import { setLang } from "@/i18n";

jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (k: string) => store.get(k) ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => void store.set(k, v)),
    deleteItemAsync: jest.fn(async (k: string) => void store.delete(k)),
  };
});

const json = (status: number, body: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

beforeEach(async () => {
  fetchMock.mockReset();
  await tokenStore.clear();
  await setLang("tr");
});

describe("API istemcisi", () => {
  it("başarılı yanıtı döner, Authorization başlığını ekler", async () => {
    await tokenStore.save({ accessToken: "A1", refreshToken: "R1" });
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }));
    await expect(request("/my/videos", { query: { page: 2, search: undefined } })).resolves.toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:3000/api/v1/my/videos?page=2");
    expect(init.headers.Authorization).toBe("Bearer A1");
    expect(init.headers["Accept-Language"]).toBe("tr");
  });

  it("sunucudan mesajları uygulamanın dilinde ister", async () => {
    await setLang("en");
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    await expect(request("/auth/me", { auth: false })).rejects.toMatchObject({
      message: "Could not reach the server. Please check your internet connection.",
    });
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }));
    await request("/auth/me", { auth: false });
    expect(fetchMock.mock.calls[1][1].headers["Accept-Language"]).toBe("en");
  });

  it("backend hatasını ApiError'a çevirir; alan hatalarını ayırır", async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, {
        error: {
          code: "VALIDATION_ERROR",
          message: "Gönderilen bilgiler geçersiz.",
          details: [{ field: "username", message: "Kullanıcı adı zorunlu." }],
        },
      }),
    );
    const err = (await request("/auth/login", { method: "POST", body: {}, auth: false }).catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe("VALIDATION_ERROR");
    expect(err.fieldErrors).toEqual({ username: "Kullanıcı adı zorunlu." });
  });

  it("ağ hatasında anlaşılır mesaj verir", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    await expect(request("/auth/me")).rejects.toMatchObject({ code: "NETWORK_ERROR" });
  });

  it("erişim anahtarı dolunca bir kez yeniler ve isteği tekrarlar; eşzamanlı istekler tek yenileme bekler", async () => {
    await tokenStore.save({ accessToken: "OLD", refreshToken: "R1" });
    fetchMock.mockImplementation(async (url: string, init: { headers: Record<string, string> }) => {
      if (url.endsWith("/auth/refresh")) {
        return json(200, { accessToken: "NEW", refreshToken: "R2", user: {} });
      }
      return init.headers.Authorization === "Bearer NEW"
        ? json(200, { ok: true })
        : json(401, { error: { code: "TOKEN_INVALID", message: "x" } });
    });

    const results = await Promise.all([request("/a"), request("/b"), request("/c")]);
    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    const refreshCalls = fetchMock.mock.calls.filter(([u]: [string]) => String(u).endsWith("/auth/refresh"));
    expect(refreshCalls).toHaveLength(1);
    expect(tokenStore.get()).toEqual({ accessToken: "NEW", refreshToken: "R2" });
  });

  it("yenileme reddedilirse oturum kapanır", async () => {
    const expired = jest.fn();
    setSessionExpiredHandler(expired);
    await tokenStore.save({ accessToken: "OLD", refreshToken: "R1" });
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/auth/refresh")
        ? json(401, { error: { code: "REFRESH_INVALID", message: "x" } })
        : json(401, { error: { code: "TOKEN_INVALID", message: "x" } }),
    );
    await expect(request("/a")).rejects.toMatchObject({ code: "SESSION_EXPIRED" });
    expect(expired).toHaveBeenCalled();
    expect(tokenStore.get()).toBeNull();
  });

  it("göreli medya bağlantısına sunucu adresini ekler", () => {
    expect(absoluteUrl("/media/x.mp4?sig=1")).toBe("http://localhost:3000/media/x.mp4?sig=1");
    expect(absoluteUrl("https://cdn.example.com/x")).toBe("https://cdn.example.com/x");
  });
});
