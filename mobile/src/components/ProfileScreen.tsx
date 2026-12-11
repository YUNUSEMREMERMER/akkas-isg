import { Text, View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { Button, Card, Screen } from "@/components/ui";
import { useI18n } from "@/i18n";
import { font, makeStyles } from "@/theme";

function Row({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

/** Üç rolün de profil sekmesi: kullanıcı ve firma bilgileri, dil, şifre değiştirme, çıkış. */
export function ProfileScreen() {
  const styles = useStyles();
  const { user, signOut } = useAuth();
  const { t } = useI18n();
  if (!user) return null;
  return (
    <Screen>
      <Card>
        <Text style={styles.name}>
          {user.firstName} {user.lastName}
        </Text>
        <Row label={t("common.username")} value={user.username} />
        <Row label={t("profile.role")} value={t(`roles.${user.role}`)} />
      </Card>
      {user.company ? (
        <Card>
          <Text style={styles.section}>{t("profile.companyInfo")}</Text>
          <Row label={t("common.companyName")} value={user.company.name} />
          <Row label={t("common.companyCode")} value={user.company.code} />
        </Card>
      ) : null}
      <Card>
        <Text style={styles.section}>{t("language.label")}</Text>
        <LanguageSwitch />
        <Text style={styles.section}>{t("theme.label")}</Text>
        <ThemeSwitch />
      </Card>
      <Button title={t("profile.changePassword")} variant="secondary" onPress={() => router.push("/change-password")} />
      <Button title={t("profile.signOut")} variant="danger" onPress={() => void signOut()} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  name: { fontSize: font.xl, fontWeight: "700", color: colors.tint },
  section: { fontSize: font.lg, fontWeight: "700", color: colors.tint },
  row: { gap: 2 },
  rowLabel: { fontSize: font.sm, color: colors.textMuted },
  rowValue: { fontSize: font.md, color: colors.text, fontWeight: "500" },
}));
