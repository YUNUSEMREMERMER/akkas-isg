import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, Centered } from "@/components/ui";
import { useI18n } from "@/i18n";
import { font, fonts, useTheme } from "@/theme";

/** Kayıttan sonra veya onay bekleyen hesapla giriş denenince gösterilir. */
export default function PendingScreen() {
  const { colors } = useTheme();
  const { registered, manager } = useLocalSearchParams<{ registered?: string; manager?: string }>();
  const { t } = useI18n();
  return (
    <Centered>
      <Ionicons name="time-outline" size={64} color={colors.accent} />
      <Text style={{ fontSize: font.xl, fontFamily: fonts.bold, color: colors.tint, textAlign: "center" }}>
        {registered ? t("auth.registered") : t("auth.awaitingApproval")}
      </Text>
      <Text style={{ fontFamily: fonts.regular, fontSize: font.md, color: colors.textMuted, textAlign: "center", lineHeight: 22 }}>
        {manager ? t("auth.pendingTextManager", { name: manager }) : t("auth.pendingText")}
      </Text>
      <Button title={t("auth.backToLogin")} onPress={() => router.dismissTo("/login")} />
    </Centered>
  );
}
