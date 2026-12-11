import { useEffect, useState, type ReactNode } from "react";
import { useFonts } from "expo-font";
import { PlusJakartaSans_400Regular } from "@expo-google-fonts/plus-jakarta-sans/400Regular";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_600SemiBold } from "@expo-google-fonts/plus-jakarta-sans/600SemiBold";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { PlusJakartaSans_800ExtraBold } from "@expo-google-fonts/plus-jakarta-sans/800ExtraBold";
import { loadLang } from "@/i18n";
import { loadThemePreference } from "@/theme";

/**
 * Yazı tipleri ile kayıtlı dil ve tema tercihleri yüklenene kadar uygulamayı bekletir.
 * Bu kısa sürede açılış ekranı görünür kalır; böylece yanlış dil, tema veya yazı tipi bir an bile görünmez.
 * Yazı tipi yüklenemezse (ör. bozuk dosya) uygulama sistem yazı tipiyle açılır.
 */
export function PreferencesGate({ children }: { children: ReactNode }) {
  const [prefsReady, setPrefsReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  useEffect(() => {
    void Promise.all([loadLang(), loadThemePreference()]).finally(() => setPrefsReady(true));
  }, []);
  return prefsReady && (fontsLoaded || fontError) ? <>{children}</> : null;
}
