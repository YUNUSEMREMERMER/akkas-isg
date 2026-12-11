import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, Centered } from "@/components/ui";
import { useI18n } from "@/i18n";
import { colors, font } from "@/theme";

/** Kayıttan sonra veya onay bekleyen hesapla giriş denenince gösterilir. */
export default function PendingScreen() {
  const { registered } = useLocalSearchParams<{ registered?: string }>();
  const { t } = useI18n();
  return (
    <Centered>
      <Ionicons name="time-outline" size={64} color={colors.accent} />
      <Text style={{ fontSize: font.xl, fontWeight: "700", color: colors.primary, textAlign: "center" }}>
        {registered ? t("auth.registered") : t("auth.awaitingApproval")}
      </Text>
      <Text style={{ fontSize: font.md, color: colors.textMuted, textAlign: "center", lineHeight: 22 }}>
        {t("auth.pendingText")}
      </Text>
      <Button title={t("auth.backToLogin")} onPress={() => router.dismissTo("/login")} />
    </Centered>
  );
}
