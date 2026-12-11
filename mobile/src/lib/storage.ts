import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/**
 * Cihazda küçük değerler saklamak için ortak depo: iOS Keychain / Android Keystore.
 * Web'de (yalnızca geliştirme sırasında tarayıcıda denemek için) localStorage kullanılır.
 */
export const storage =
  Platform.OS === "web"
    ? {
        getItemAsync: async (k: string) => globalThis.localStorage?.getItem(k) ?? null,
        setItemAsync: async (k: string, v: string) => globalThis.localStorage?.setItem(k, v),
        deleteItemAsync: async (k: string) => globalThis.localStorage?.removeItem(k),
      }
    : SecureStore;
