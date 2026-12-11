import { useEffect, useState, type ReactNode } from "react";
import { loadLang } from "@/i18n";
import { loadThemePreference } from "@/theme";

/**
 * Kayıtlı dil ve tema tercihleri yüklenene kadar uygulamayı bekletir.
 * Bu kısa sürede açılış ekranı görünür kalır; böylece yanlış dil/tema bir an bile görünmez.
 */
export function PreferencesGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.all([loadLang(), loadThemePreference()]).finally(() => setReady(true));
  }, []);
  return ready ? <>{children}</> : null;
}
