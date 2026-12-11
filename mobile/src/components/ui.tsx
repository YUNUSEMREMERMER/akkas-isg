import { forwardRef, useState, type ComponentProps, type ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { Glow } from "@/components/Glow";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, shadow, spacing, useTheme } from "@/theme";

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** Alttaki yüzen menünün kapladığı yükseklik; sekme ekranlarının içeriği bu kadar boşluk bırakır. */
export const TAB_BAR_SPACE = 112;

/** Dokunuşta hafif titreşim (desteklemeyen cihazlarda sessizce geçer). */
export function tapFeedback() {
  if (Platform.OS !== "web") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Kaydırılabilir, klavyeyle yukarı kayan ekran kabı. Sekme ekranlarında `tab` verilir. */
export function Screen({
  children,
  scroll = true,
  style,
  tab,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: ViewStyle;
  /** Sekme ekranı: üst güvenli alan ve alttaki yüzen menü için boşluk bırakılır */
  tab?: boolean;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const pad = tab ? { paddingTop: insets.top + spacing.lg, paddingBottom: TAB_BAR_SPACE + insets.bottom } : null;
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.screenContent, pad, style]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.screenContent, { flex: 1 }, pad, style]}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.safe} edges={tab ? ["left", "right"] : ["bottom", "left", "right"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {body}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Sekme ekranlarının büyük başlığı: üstte küçük bir satır, altında kalın başlık, sağda isteğe bağlı öğe. */
export function PageHeader({ overline, title, right }: { overline?: string; title: string; right?: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.pageHeader}>
      <View style={{ flex: 1, gap: 2 }}>
        {overline ? <Text style={styles.overline}>{overline}</Text> : null}
        <Text style={styles.pageTitle} accessibilityRole="header" numberOfLines={2}>
          {title}
        </Text>
      </View>
      {right}
    </View>
  );
}

/** Yuvarlak simge düğmesi (ör. başlıktaki "Yeni" düğmesi). */
export function IconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress(): void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.primaryShadow, { borderRadius: 16 }, pressed && { transform: [{ scale: 0.95 }] }]}
    >
      <LinearGradient
        colors={[colors.accent, colors.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ width: 46, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center" }}
      >
        <Ionicons name={icon} size={24} color={colors.white} />
      </LinearGradient>
    </Pressable>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return (
    <Text style={styles.title} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Subtitle({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <Text style={styles.subtitle}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Koyu yeşil degrade kart: sayfanın en önemli bilgisi için (ilerleme, firma kodu, sertifika). */
export function HeroCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.heroShadow, style]}>
      <LinearGradient
        colors={[colors.heroFrom, colors.heroMid, colors.heroTo]}
        locations={[0, 0.6, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <Glow size={260} color={colors.mint} opacity={0.38} style={{ right: -80, bottom: -110 }} />
        {children}
      </LinearGradient>
    </View>
  );
}

/** Tonlu zeminde simge kutusu. */
export function IconBox({
  name,
  tone = "neutral",
  size = 40,
}: {
  name: IconName;
  tone?: "neutral" | "success" | "warning" | "danger" | "primary";
  size?: number;
}) {
  const { colors } = useTheme();
  const [bg, fg] = {
    neutral: [colors.surfaceAlt, colors.tint],
    success: [colors.successBg, colors.success],
    warning: [colors.warningBg, colors.warning],
    danger: [colors.dangerBg, colors.danger],
    primary: [colors.primary, colors.white],
  }[tone];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.33,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={name} size={size * 0.5} color={fg} />
    </View>
  );
}

/** Ad soyadın baş harfleriyle degrade avatar. */
export function Avatar({ name, size = 46 }: { name: string; size?: number }) {
  const { colors } = useTheme();
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toLocaleUpperCase("tr-TR"))
    .join("");
  return (
    <LinearGradient
      colors={[colors.accent, colors.heroMid]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size * 0.35, alignItems: "center", justifyContent: "center" }}
    >
      <Text style={{ fontFamily: fonts.extrabold, fontSize: size * 0.33, color: colors.white }}>{initials}</Text>
    </LinearGradient>
  );
}

interface ButtonProps {
  title: string;
  onPress(): void;
  /** dangerSoft: açık kırmızı zeminde kırmızı yazı (ör. Çıkış Yap) */
  variant?: "primary" | "secondary" | "danger" | "dangerSoft";
  icon?: IconName;
  /** Simge yazının sağında (ör. ileri oku) */
  iconRight?: boolean;
  loading?: boolean;
  disabled?: boolean;
}

export function Button({ title, onPress, variant = "primary", icon, iconRight, loading, disabled }: ButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const inactive = disabled || loading;
  const fg = variant === "secondary" ? colors.tint : variant === "dangerSoft" ? colors.danger : colors.white;
  const content = loading ? (
    <ActivityIndicator color={fg} />
  ) : (
    <>
      {icon && !iconRight ? <Ionicons name={icon} size={20} color={fg} /> : null}
      <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
      {icon && iconRight ? <Ionicons name={icon} size={19} color={fg} /> : null}
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      disabled={inactive}
      style={({ pressed }) => [
        variant === "primary" && styles.primaryShadow,
        { borderRadius: radius.lg - 4 },
        pressed && { transform: [{ scale: 0.98 }] },
        inactive && { opacity: 0.6 },
      ]}
    >
      {variant === "primary" ? (
        <LinearGradient
          colors={[colors.accent, colors.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.button}
        >
          {content}
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.button,
            variant === "secondary" && styles.buttonSecondary,
            variant === "danger" && styles.buttonDanger,
            variant === "dangerSoft" && { backgroundColor: colors.dangerBg },
          ]}
        >
          {content}
        </View>
      )}
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
  password?: boolean;
  icon?: IconName;
}

/** Etiketli metin alanı; şifre alanlarında göster/gizle düğmesi vardır. Odaklanınca kenarı yeşillenir. */
export const TextField = forwardRef<TextInputInstance, FieldProps>(function TextField(
  { label, error, hint, password, icon, style, onFocus, onBlur, ...props },
  ref,
) {
  const { colors, scheme } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.tint : colors.border;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, { borderColor }]}>
        {icon ? <Ionicons name={icon} size={20} color={focused ? colors.tint : colors.textMuted} /> : null}
        <TextInput
          ref={ref}
          style={[styles.input, style]}
          placeholderTextColor={colors.textMuted}
          keyboardAppearance={scheme}
          autoCorrect={false}
          secureTextEntry={password && hidden}
          accessibilityLabel={label}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
        {password ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? t("common.showPassword") : t("common.hidePassword")}
          >
            <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
});

export function Banner({ kind = "error", children }: { kind?: "error" | "success" | "warning" | "info"; children: ReactNode }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [bg, fg, icon] = {
    error: [colors.dangerBg, colors.danger, "alert-circle"],
    success: [colors.successBg, colors.success, "checkmark-circle"],
    warning: [colors.warningBg, colors.warning, "time"],
    info: [colors.infoBg, colors.tint, "information-circle"],
  }[kind] as [string, string, IconName];
  return (
    <View style={[styles.banner, { backgroundColor: bg }]} accessibilityRole="alert">
      <Ionicons name={icon} size={20} color={fg} />
      <Text style={[styles.bannerText, { color: fg }]}>{children}</Text>
    </View>
  );
}

export function LinkText({ children, onPress }: { children: ReactNode; onPress(): void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="link">
      <Text style={styles.link}>{children}</Text>
    </Pressable>
  );
}

export function Centered({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.centered}>{children}</View>;
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.background },
  screenContent: { padding: spacing.xl - 4, gap: spacing.lg },
  pageHeader: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.xs },
  overline: { fontFamily: fonts.semibold, fontSize: font.sm, color: colors.textMuted },
  pageTitle: { fontFamily: fonts.extrabold, fontSize: font.xxl, letterSpacing: -0.4, color: colors.text },
  title: { fontFamily: fonts.extrabold, fontSize: font.xxl, letterSpacing: -0.4, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: font.md, color: colors.textMuted, lineHeight: 22 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow(colors, 1),
    // Koyu temada gölge görünmez; kartı ince bir kenar ayırır
    borderWidth: colors.shadow === "#000000" ? 1 : 0,
    borderColor: colors.border,
  },
  // Gölgeli katmanların düz zemini: iOS gölgeyi verimli hesaplasın diye (degrade üstünü kaplar)
  heroShadow: { borderRadius: radius.xl - 2, backgroundColor: colors.heroMid, ...shadow(colors, 3) },
  hero: { borderRadius: radius.xl - 2, padding: spacing.xl - 2, overflow: "hidden", gap: spacing.md },
  primaryShadow: {
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 12,
    shadowOpacity: 0.3,
    elevation: 6,
  },
  button: {
    minHeight: 54,
    borderRadius: radius.lg - 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  buttonSecondary: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  buttonDanger: { backgroundColor: colors.dangerFill },
  buttonText: { fontFamily: fonts.bold, fontSize: font.md + 1 },
  field: { gap: spacing.sm - 2 },
  label: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.text },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
  },
  input: { fontFamily: fonts.semibold, flex: 1, minHeight: 52, fontSize: font.md, color: colors.text },
  fieldError: { fontFamily: fonts.medium, fontSize: font.sm, color: colors.danger },
  hint: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  banner: { borderRadius: radius.md, padding: spacing.md + 2, flexDirection: "row", gap: spacing.sm + 2, alignItems: "flex-start" },
  bannerText: { flex: 1, fontFamily: fonts.medium, fontSize: font.md - 1, lineHeight: 20 },
  link: { fontFamily: fonts.bold, color: colors.tint, fontSize: font.md, textAlign: "center" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.lg },
}));
