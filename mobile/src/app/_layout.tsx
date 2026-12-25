import { useMemo, type ReactNode } from "react";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/auth/AuthProvider";
import { ApiError } from "@/api/client";
import { BrandSplash } from "@/components/BrandSplash";
import { PreferencesGate } from "@/components/PreferencesGate";
import { useStackScreenOptions } from "@/components/stackOptions";
import { useI18n } from "@/i18n";
import { useTheme } from "@/theme";

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // 4xx hataları (yetki, bulunamadı vb.) tekrar denenmez; ağ/sunucu hataları 2 kez denenir
      retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
    },
  },
});

export default function RootLayout() {
  return (
    <PreferencesGate>
      <NavigationTheme>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ThemedStatusBar />
            <RootNavigator />
            {/* Açılış ekranı en üstte çizilir */}
            <SplashController />
          </AuthProvider>
        </QueryClientProvider>
      </NavigationTheme>
    </PreferencesGate>
  );
}

/** Saat ve pil simgeleri: açık temada koyu, koyu temada açık (üst çubuklar sayfa zemininde). */
function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === "dark" ? "light" : "dark"} />;
}

/** Gezinme çubukları ve ekran geçişlerinin zemini uygulamanın temasına uyar. */
function NavigationTheme({ children }: { children: ReactNode }) {
  const { scheme, colors } = useTheme();
  const theme = useMemo(() => {
    const base = scheme === "dark" ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.tint,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.accent,
      },
    };
  }, [scheme, colors]);
  return <ThemeProvider value={theme}>{children}</ThemeProvider>;
}

/** Oturum durumu belli olunca uygulamanın kendi açılış ekranı kaybolur. */
function SplashController() {
  const { status } = useAuth();
  return <BrandSplash ready={status !== "loading"} />;
}

/**
 * Hangi ekranların açılabileceği oturum durumuna ve role göre belirlenir.
 * Bir ekranın koşulu değişince (giriş, çıkış, şifre belirleme) kullanıcı index'e döner;
 * index de onu doğru ana sayfaya yönlendirir. Asıl yetki kontrolü backend'dedir.
 */
function RootNavigator() {
  const screenOptions = useStackScreenOptions();
  const { status, user } = useAuth();
  const { t } = useI18n();
  const signedIn = status === "signedIn" && !!user;
  const mustChangePassword = signedIn && user.mustChangePassword;
  const ready = signedIn && !user.mustChangePassword;

  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ headerShown: false }} />

      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="register" options={{ title: t("auth.registerTitle") }} />
        <Stack.Screen name="pending" options={{ title: t("auth.pendingTitle"), headerBackVisible: false }} />
      </Stack.Protected>

      <Stack.Protected guard={mustChangePassword}>
        <Stack.Screen
          name="set-password"
          options={{ title: t("auth.setPasswordTitle"), headerBackVisible: false, gestureEnabled: false }}
        />
      </Stack.Protected>

      <Stack.Protected guard={ready && user.role === "ADMIN"}>
        <Stack.Screen name="admin" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={ready && user.role === "COMPANY_MANAGER"}>
        <Stack.Screen name="manager" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={ready && user.role === "EMPLOYEE"}>
        <Stack.Screen name="employee" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={ready}>
        <Stack.Screen name="change-password" options={{ title: t("auth.changePasswordTitle") }} />
        <Stack.Screen name="delete-account" options={{ title: t("account.title") }} />
      </Stack.Protected>
    </Stack>
  );
}
