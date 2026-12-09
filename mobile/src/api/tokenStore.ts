import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/**
 * Oturum anahtarları cihazın güvenli deposunda (iOS Keychain / Android Keystore) saklanır.
 * Bellekte de bir kopyası tutulur; her istekte depoya gidilmez.
 * Web'de (yalnızca geliştirme sırasında tarayıcıda denemek için) localStorage kullanılır.
 */
const ACCESS_KEY = "akkas.accessToken";
const REFRESH_KEY = "akkas.refreshToken";

const storage =
  Platform.OS === "web"
    ? {
        getItemAsync: async (k: string) => globalThis.localStorage?.getItem(k) ?? null,
        setItemAsync: async (k: string, v: string) => globalThis.localStorage?.setItem(k, v),
        deleteItemAsync: async (k: string) => globalThis.localStorage?.removeItem(k),
      }
    : SecureStore;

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
