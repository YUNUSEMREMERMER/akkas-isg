import { useState } from "react";
import { Alert, Text } from "react-native";
import { authApi } from "@/api/auth";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Banner, Button, Card, Screen, TextField } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, spacing } from "@/theme";

/**
 * Çalışanın kendi hesabını kalıcı olarak silmesi. Silmeden önce neyin silinip neyin kaldığı
 * açıkça söylenir ve şifre istenir; ardından cihazdaki oturum kapatılır.
 */
export default function DeleteAccountScreen() {
  const styles = useStyles();
  const { t } = useI18n();
  const { user, signOut } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!password) {
      setError(t("account.passwordRequired"));
      return;
    }
    const ok = await confirm({
      title: t("account.confirmTitle"),
      message: t("account.confirmText"),
      confirmText: t("account.deleteButton"),
      destructive: true,
    });
    if (!ok) return;
    setLoading(true);
    setError(undefined);
    try {
      await authApi.deleteAccount(password);
      await signOut();
      Alert.alert(t("account.deleted"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("common.unexpectedError"));
      setLoading(false);
    }
  }

  if (user?.role !== "EMPLOYEE") {
    return (
      <Screen>
        <Banner kind="info">{t("account.contactToDelete")}</Banner>
      </Screen>
    );
  }

  return (
    <Screen>
      <Card>
        <Text style={styles.title}>{t("account.whatIsDeleted")}</Text>
        <Text style={styles.text}>{t("account.deletedList")}</Text>
        <Text style={[styles.title, { marginTop: spacing.sm }]}>{t("account.whatRemains")}</Text>
        <Text style={styles.text}>{t("account.remainsText")}</Text>
      </Card>
      <Banner kind="warning">{t("account.irreversible")}</Banner>
      {error ? <Banner>{error}</Banner> : null}
      <TextField
        label={t("account.passwordLabel")}
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          setError(undefined);
        }}
        password
        autoCapitalize="none"
      />
      <Button title={t("account.deleteButton")} icon="trash-outline" variant="danger" onPress={() => void submit()} loading={loading} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  title: { fontSize: font.md, fontFamily: fonts.bold, color: colors.text },
  text: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted, lineHeight: 20 },
}));
