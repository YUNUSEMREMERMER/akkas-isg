import { useState } from "react";
import { Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Button, Card } from "@/components/ui";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, spacing, useTheme } from "@/theme";

/**
 * Sistemin ürettiği geçici şifre yalnızca bir kez gösterilir; sunucuda düz metin olarak saklanmaz.
 * Yönetici bu bilgiyi kullanıcıya iletir; kullanıcı ilk girişte kendi şifresini belirler.
 */
export function TemporaryPasswordCard({ username, password }: { username: string; password: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  async function copy() {
    await Clipboard.setStringAsync(t("tempPassword.clipboard", { username, password }));
    setCopied(true);
  }
  return (
    <Card style={{ borderColor: colors.accent, borderWidth: 1 }}>
      <Text style={styles.title}>{t("tempPassword.title")}</Text>
      <View style={styles.row}>
        <Text style={styles.label}>{t("common.username")}</Text>
        <Text style={styles.value} selectable>
          {username}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>{t("common.temporaryPassword")}</Text>
        <Text style={[styles.value, styles.password]} selectable>
          {password}
        </Text>
      </View>
      <Text style={styles.note}>{t("tempPassword.note")}</Text>
      <Button title={copied ? t("tempPassword.copied") : t("tempPassword.copy")} variant="secondary" onPress={copy} />
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  title: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.tint },
  row: { gap: 2 },
  label: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  value: { fontSize: font.lg, color: colors.text, fontFamily: fonts.semibold },
  password: {
    fontFamily: "monospace",
    letterSpacing: 1,
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    alignSelf: "flex-start",
  },
  note: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted, lineHeight: 19 },
}));
