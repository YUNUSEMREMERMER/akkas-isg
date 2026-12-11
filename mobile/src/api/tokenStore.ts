import { storage } from "@/lib/storage";

/**
 * Oturum anahtarları cihazın güvenli deposunda (iOS Keychain / Android Keystore) saklanır.
 * Bellekte de bir kopyası tutulur; her istekte depoya gidilmez.
 */
const ACCESS_KEY = "akkas.accessToken";
const REFRESH_KEY = "akkas.refreshToken";

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

let current: Tokens | null = null;

export const tokenStore = {
  get(): Tokens | null {
    return current;
  },

  async load(): Promise<Tokens | null> {
    const [accessToken, refreshToken] = await Promise.all([
      storage.getItemAsync(ACCESS_KEY),
      storage.getItemAsync(REFRESH_KEY),
    ]);
    current = accessToken && refreshToken ? { accessToken, refreshToken } : null;
    return current;
  },

  async save(tokens: Tokens): Promise<void> {
    current = tokens;
    await Promise.all([
      storage.setItemAsync(ACCESS_KEY, tokens.accessToken),
      storage.setItemAsync(REFRESH_KEY, tokens.refreshToken),
    ]);
  },

  async clear(): Promise<void> {
    current = null;
    await Promise.all([storage.deleteItemAsync(ACCESS_KEY), storage.deleteItemAsync(REFRESH_KEY)]);
  },
};
