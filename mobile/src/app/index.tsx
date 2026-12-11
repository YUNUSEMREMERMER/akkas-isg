import { ActivityIndicator, Text } from "react-native";
import { Redirect } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { Button, Centered } from "@/components/ui";
import { useI18n } from "@/i18n";
import { font, fonts, useTheme } from "@/theme";

/** Giriş noktası: oturuma ve role göre doğru ekrana yönlendirir. */
export default function Index() {
  const { colors } = useTheme();
  const { status, user, retry } = useAuth();
  const { t } = useI18n();

  if (status === "loading") {
    return (
      <Centered>
        <ActivityIndicator color={colors.tint} />
      </Centered>
    );
  }

  if (status === "offline") {
    return (
      <Centered>
        <Text style={{ fontFamily: fonts.regular, fontSize: font.lg, color: colors.text, textAlign: "center" }}>{t("common.networkError")}</Text>
        <Button title={t("common.retry")} onPress={retry} />
      </Centered>
    );
  }

  if (!user) return <Redirect href="/login" />;
  if (user.mustChangePassword) return <Redirect href="/set-password" />;
  if (user.role === "ADMIN") return <Redirect href="/admin" />;
  if (user.role === "COMPANY_MANAGER") return <Redirect href="/manager" />;
  return <Redirect href="/employee" />;
}
