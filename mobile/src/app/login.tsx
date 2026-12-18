import { useRef, useState } from "react";
import { Image, KeyboardAvoidingView, Pressable, ScrollView, Text, View, type TextInputInstance } from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/auth/AuthProvider";
import { ApiError } from "@/api/client";
import { Glow } from "@/components/Glow";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Banner, Button, TextField } from "@/components/ui";
import { useI18n } from "@/i18n";
import { collectErrors, required } from "@/lib/validation";
import { font, fonts, makeStyles, radius, shadow, spacing, useTheme } from "@/theme";

export default function LoginScreen() {
  const { colors } = useTheme();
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
        const manager = (err.details as { manager?: { firstName: string; lastName: string } | null } | undefined)?.manager;
        router.push({ pathname: "/pending", params: manager ? { manager: `${manager.firstName} ${manager.lastName}` } : {} });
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
    <View style={styles.root}>
      {/* Üst kısım her temada koyu yeşil degrade; saat ve pil simgeleri açık */}
      <StatusBar style="light" />
      <LinearGradient
        colors={[colors.heroFrom, colors.heroMid, colors.heroTo]}
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        <Glow size={340} color={colors.mint} opacity={0.4} style={{ right: -110, top: -90 }} />
      </LinearGradient>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {/* Kaydırma alanı durum çubuğunun altında başlar: kaydırılan içerik saatin altına girmez,
            durum çubuğunun arkasında arka plandaki yeşil geçiş görünür */}
        <ScrollView
          style={{ marginTop: insets.top }}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.header, { paddingTop: spacing.md }]}>
            <LanguageSwitch compact onDark />
            <Image
              source={require("../../assets/logo-dark.png")}
              style={styles.logo}
              resizeMode="contain"
              accessibilityRole="image"
              accessibilityLabel="AKKAŞ İSG"
            />
            <Text style={styles.heroText}>{t("auth.heroText")}</Text>
          </View>

          <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.xl }]}>
            <View style={{ gap: 4 }}>
              <Text style={styles.title} accessibilityRole="header">
                {t("auth.welcomeBack")}
              </Text>
              <Text style={styles.subtitle}>{t("auth.signInSubtitle")}</Text>
            </View>
            {formError ? <Banner>{formError}</Banner> : null}
            <TextField
              label={t("common.username")}
              icon="person-outline"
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
              icon="lock-closed-outline"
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
            <Button title={t("auth.signIn")} icon="arrow-forward" iconRight onPress={submit} loading={loading} />
            <Text style={styles.note}>{t("auth.forgotPassword")}</Text>

            <Pressable
              onPress={() => router.push("/register")}
              accessibilityRole="link"
              style={({ pressed }) => [styles.register, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.registerIcon}>
                <Ionicons name="business-outline" size={22} color={colors.tint} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.registerTitle}>{t("auth.areYouEmployee")}</Text>
                <Text style={styles.registerLink}>{t("auth.registerWithCode")} →</Text>
              </View>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.surface },
  gradient: { position: "absolute", left: 0, right: 0, top: 0, height: 440, overflow: "hidden" },
  header: { paddingHorizontal: spacing.xl, gap: spacing.xl - 2, paddingBottom: spacing.xxl + 4 },
  // logo-dark.png: 960 × 347
  logo: { width: 196, height: 71 },
  heroText: { fontFamily: fonts.medium, color: "rgba(255,255,255,0.8)", fontSize: font.md, lineHeight: 22, maxWidth: 300 },
  sheet: {
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl + 2,
    borderTopRightRadius: radius.xl + 2,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl + 6,
    gap: spacing.lg + 2,
    ...shadow(colors, 3),
  },
  title: { fontFamily: fonts.extrabold, fontSize: font.xxl, letterSpacing: -0.4, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: font.md - 1, color: colors.textMuted },
  note: { fontFamily: fonts.regular, color: colors.textMuted, fontSize: font.sm, textAlign: "center" },
  register: {
    marginTop: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md + 2,
    padding: spacing.lg,
    borderRadius: radius.lg - 4,
    backgroundColor: colors.surfaceAlt,
  },
  registerIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  registerTitle: { fontFamily: fonts.bold, fontSize: font.md - 1, color: colors.text },
  registerLink: { fontFamily: fonts.semibold, fontSize: font.sm, color: colors.tint },
}));
