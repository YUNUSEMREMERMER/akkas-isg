import { useRef, useState } from "react";
import { Image, StyleSheet, Text, View, type TextInputInstance } from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/auth/AuthProvider";
import { ApiError } from "@/api/client";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Banner, Button, LinkText, Screen, TextField } from "@/components/ui";
import { useI18n } from "@/i18n";
import { collectErrors, required } from "@/lib/validation";
import { font, makeStyles, spacing, useTheme } from "@/theme";

export default function LoginScreen() {
  const { colors, scheme } = useTheme();
  const styles = useStyles();
  const { signIn } = useAuth();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const passwordRef = useRef<TextInputInstance>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [loading, setLoading] = useState(false);

  async function submit() {
    const found = collectErrors({
      username: required(username, t("common.username")),
      password: required(password, t("common.password")),
    });
    setErrors(found);
    setFormError(undefined);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      await signIn(username.trim(), password);
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiError && err.code === "ACCOUNT_PENDING") {
        router.push("/pending");
      } else if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setFormError(err.message);
      } else {
        setFormError(t("common.unexpectedError"));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Bu ekranın üst kısmı başlık çubuğu yerine açık/koyu zemin; saat ve pil simgeleri ona göre */}
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <View style={[styles.hero, { paddingTop: insets.top + spacing.md }]}>
        <LanguageSwitch compact />
        <Image
          source={scheme === "dark" ? require("../../assets/logo-dark.png") : require("../../assets/logo.png")}
          style={styles.logo}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="AKKAŞ İSG"
        />
        <Text style={styles.tagline}>{t("auth.tagline")}</Text>
      </View>
      <Screen>
        {formError ? <Banner>{formError}</Banner> : null}
        <TextField
          label={t("common.username")}
          value={username}
          onChangeText={setUsername}
          error={errors.username}
          autoCapitalize="none"
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <TextField
          ref={passwordRef}
          label={t("common.password")}
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          password
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        <Button title={t("auth.signIn")} onPress={submit} loading={loading} />
        <Text style={styles.note}>{t("auth.forgotPassword")}</Text>
        <View style={styles.divider} />
        <Text style={styles.note}>{t("auth.areYouEmployee")}</Text>
        <LinkText onPress={() => router.push("/register")}>{t("auth.registerWithCode")}</LinkText>
      </Screen>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  hero: {
    backgroundColor: colors.surface,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.xl,
    alignItems: "center",
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  // logo.png: 960 × 347
  logo: { width: 240, height: 87 },
  tagline: { color: colors.textMuted, fontSize: font.md, fontWeight: "600" },
  note: { color: colors.textMuted, fontSize: font.sm, textAlign: "center" },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.sm },
}));
