import { Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/auth/AuthProvider";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { Avatar, Button, Card, HeroCard, IconBox, LinkText, PageHeader, Screen, type IconName } from "@/components/ui";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, spacing } from "@/theme";

function Row({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <IconBox name={icon} size={38} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

/** Üç rolün de profil sekmesi: kullanıcı ve firma bilgileri, dil, görünüm, şifre değiştirme, çıkış. */
export function ProfileScreen() {
  const styles = useStyles();
  const { user, signOut } = useAuth();
  const { t } = useI18n();
  if (!user) return null;
  const fullName = `${user.firstName} ${user.lastName}`;
  return (
    <Screen tab>
      <PageHeader title={t("common.profile")} />
      <HeroCard>
        <View style={styles.identity}>
          <View style={styles.avatarRing}>
            <Avatar name={fullName} size={56} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.name}>{fullName}</Text>
            <Text style={styles.username}>@{user.username}</Text>
          </View>
        </View>
        <View style={styles.roleChip}>
          <Ionicons name="shield-checkmark-outline" size={14} color="#FFFFFF" />
          <Text style={styles.roleText}>{t(`roles.${user.role}`)}</Text>
        </View>
      </HeroCard>

      {user.company ? (
        <Card>
          <Text style={styles.section}>{t("profile.companyInfo")}</Text>
          <Row icon="business-outline" label={t("common.companyName")} value={user.company.name} />
          <Row icon="key-outline" label={t("common.companyCode")} value={user.company.code} />
          {user.role === "EMPLOYEE" && user.company.manager ? (
            <Row
              icon="person-outline"
              label={t("profile.companyManager")}
              value={`${user.company.manager.firstName} ${user.company.manager.lastName}`}
            />
          ) : null}
        </Card>
      ) : null}

      <Card>
        <Text style={styles.section}>{t("language.label")}</Text>
        <LanguageSwitch />
        <Text style={[styles.section, { marginTop: spacing.xs }]}>{t("theme.label")}</Text>
        <ThemeSwitch />
      </Card>

      <Button
        title={t("profile.changePassword")}
        icon="lock-closed-outline"
        variant="secondary"
        onPress={() => router.push("/change-password")}
      />
      <Button title={t("profile.signOut")} icon="log-out-outline" variant="dangerSoft" onPress={() => void signOut()} />
      {user.role === "EMPLOYEE" ? (
        <LinkText onPress={() => router.push("/delete-account")}>{t("account.title")}</LinkText>
      ) : (
        <Text style={styles.deleteNote}>{t("account.contactToDelete")}</Text>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  deleteNote: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted, textAlign: "center" },
  identity: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  avatarRing: { padding: 3, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.18)" },
  name: { fontFamily: fonts.extrabold, fontSize: font.xl, color: colors.white },
  username: { fontFamily: fonts.medium, fontSize: font.sm, color: "rgba(255,255,255,0.75)" },
  roleChip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  roleText: { fontFamily: fonts.bold, fontSize: font.xs + 1, color: colors.white },
  section: { fontFamily: fonts.extrabold, fontSize: font.md + 1, color: colors.text },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  rowLabel: { fontFamily: fonts.regular, fontSize: font.xs + 1, color: colors.textMuted },
  rowValue: { fontFamily: fonts.bold, fontSize: font.md, color: colors.text },
}));
