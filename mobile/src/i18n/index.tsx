import { Fragment, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Text } from "react-native";
import { getLocales } from "expo-localization";
import { storage } from "@/lib/storage";
import { en } from "./en";
import { tr } from "./tr";
import type { Lang, Message, Messages, TKey, TParams } from "./types";

export type { Lang, TKey } from "./types";

/**
 * Uygulama dili. İlk açılışta telefonun diline göre seçilir (Türkçe değilse İngilizce);
 * kullanıcı giriş ekranından veya Profil'den değiştirebilir, seçim cihazda saklanır.
 */
const LANG_KEY = "akkas.language";
const dictionaries: Record<Lang, Messages> = { tr, en };
export const LANGUAGES: Lang[] = ["tr", "en"];

function deviceLang(): Lang {
  try {
    return getLocales()[0]?.languageCode === "tr" ? "tr" : "en";
  } catch {
    return "tr";
  }
}

let current: Lang = deviceLang();
const listeners = new Set<() => void>();

export function getLang(): Lang {
  return current;
}

/** Tarih ve sayı biçimleri için yerel ayar. */
export function getLocale(): string {
  return current === "tr" ? "tr-TR" : "en-GB";
}

export async function setLang(lang: Lang): Promise<void> {
  if (lang !== current) {
    current = lang;
    listeners.forEach((l) => l());
  }
  await storage.setItemAsync(LANG_KEY, lang).catch(() => {});
}

/** Açılışta kayıtlı dil seçimini yükler. */
export async function loadLang(): Promise<void> {
  const saved = await storage.getItemAsync(LANG_KEY).catch(() => null);
  if (saved === "tr" || saved === "en") current = saved;
}

function lookup(dict: Messages, key: TKey): Message | undefined {
  let node: unknown = dict;
  for (const part of key.split(".")) node = (node as Record<string, unknown> | undefined)?.[part];
  return node as Message | undefined;
}

/** Çeviri: t("auth.signIn"), t("manager.hello", { name: "Ali" }), t("admin.people", { count: 3 }) */
export function t(key: TKey, params?: TParams): string {
  const msg = lookup(dictionaries[current], key) ?? lookup(tr, key) ?? key;
  const text = typeof msg === "string" ? msg : params?.count === 1 ? msg.one : msg.other;
  return params ? text.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m)) : text;
}

/**
 * Değerleri kalın yazılan çeviri: "Firma kodu {code}." → ["Firma kodu ", <Text bold>X</Text>, "."]
 * Bir <Text> içinde kullanılır.
 */
export function tBold(key: TKey, params: TParams): ReactNode[] {
  const raw = t(key);
  return raw.split(/(\{\w+\})/g).map((part, i) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];
    if (name && name in params) {
      return (
        <Text key={i} style={{ fontWeight: "700" }}>
          {String(params[name])}
        </Text>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Dil değişince bileşeni yeniden çizer. Metin gösteren her bileşen bunu çağırmalıdır;
 * böylece dil değiştiğinde açık ekranlar ve gezinme durumu korunarak metinler güncellenir.
 */
export function useI18n() {
  const lang = useSyncExternalStore(subscribe, getLang, getLang);
  return { lang, t, setLang };
}

/** Kayıtlı dil yüklenene kadar uygulamayı bekletir (açılış ekranı bu sürede görünür kalır). */
export function I18nGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void loadLang().finally(() => setReady(true));
  }, []);
  return ready ? <>{children}</> : null;
}
