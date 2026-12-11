import { useEffect } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/auth/AuthProvider";
import { ApiError } from "@/api/client";
import { I18nGate, useI18n } from "@/i18n";
import { colors } from "@/theme";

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
    <I18nGate>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="light" />
          <SplashController />
          <RootNavigator />
        </AuthProvider>
      </QueryClientProvider>
    </I18nGate>
  );
}

function SplashController() {
  const { status } = useAuth();
  useEffect(() => {
    if (status !== "loading") void SplashScreen.hideAsync();
  }, [status]);
  return null;
}

/**
 * Hangi ekranların açılabileceği oturum durumuna ve role göre belirlenir.
 * Bir ekranın koşulu değişince (giriş, çıkış, şifre belirleme) kullanıcı index'e döner;
 * index de onu doğru ana sayfaya yönlendirir. Asıl yetki kontrolü backend'dedir.
 */
function RootNavigator() {
  const { status, user } = useAuth();
  const { t } = useI18n();
  const signedIn = status === "signedIn" && !!user;
  const mustChangePassword = signedIn && user.mustChangePassword;
  const ready = signedIn && !user.mustChangePassword;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: "600" },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.background },
      }}
    >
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
      </Stack.Protected>
    </Stack>
  );
}
