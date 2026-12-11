import { forwardRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useI18n } from "@/i18n";
import { font, makeStyles, radius, spacing, useTheme } from "@/theme";

/** Kaydırılabilir, klavyeyle yukarı kayan ekran kabı. */
export function Screen({ children, scroll = true, style }: { children: ReactNode; scroll?: boolean; style?: ViewStyle }) {
  const styles = useStyles();
  const body = scroll ? (
    <ScrollView contentContainerStyle={[styles.screenContent, style]} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.screenContent, { flex: 1 }, style]}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {body}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <Text style={styles.title}>{children}</Text>;
}

export function Subtitle({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <Text style={styles.subtitle}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const styles = useStyles();
  return <View style={[styles.card, style]}>{children}</View>;
}

interface ButtonProps {
  title: string;
  onPress(): void;
  variant?: "primary" | "secondary" | "danger";
  loading?: boolean;
  disabled?: boolean;
}

export function Button({ title, onPress, variant = "primary", loading, disabled }: ButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        variant === "primary" && styles.buttonPrimary,
        variant === "secondary" && styles.buttonSecondary,
        variant === "danger" && styles.buttonDanger,
        (pressed || inactive) && { opacity: 0.7 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "secondary" ? colors.tint : colors.white} />
      ) : (
        <Text style={[styles.buttonText, variant === "secondary" && { color: colors.tint }]}>{title}</Text>
      )}
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
  password?: boolean;
}

/** Etiketli metin alanı; şifre alanlarında göster/gizle düğmesi vardır. */
export const TextField = forwardRef<TextInputInstance, FieldProps>(function TextField(
  { label, error, hint, password, style, ...props },
  ref,
) {
  const { colors, scheme } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const [hidden, setHidden] = useState(true);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, error ? { borderColor: colors.danger } : null]}>
        <TextInput
          ref={ref}
          style={[styles.input, style]}
          placeholderTextColor={colors.textMuted}
          keyboardAppearance={scheme}
          autoCorrect={false}
          secureTextEntry={password && hidden}
          accessibilityLabel={label}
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
  const palette = {
    error: [colors.dangerBg, colors.danger],
    success: [colors.successBg, colors.success],
    warning: [colors.warningBg, colors.warning],
    info: [colors.infoBg, colors.tint],
  }[kind];
  return (
    <View style={[styles.banner, { backgroundColor: palette[0] }]} accessibilityRole="alert">
      <Text style={{ color: palette[1], fontSize: font.md }}>{children}</Text>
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
  screenContent: { padding: spacing.xl, gap: spacing.lg },
  title: { fontSize: font.xxl, fontWeight: "700", color: colors.tint },
  subtitle: { fontSize: font.md, color: colors.textMuted, lineHeight: 21 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  button: {
    minHeight: 48,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonSecondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.tint },
  buttonDanger: { backgroundColor: colors.dangerFill },
  buttonText: { color: colors.white, fontSize: font.md, fontWeight: "600" },
  field: { gap: spacing.xs },
  label: { fontSize: font.sm, fontWeight: "600", color: colors.text },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  input: { flex: 1, minHeight: 48, fontSize: font.md, color: colors.text },
  fieldError: { fontSize: font.sm, color: colors.danger },
  hint: { fontSize: font.sm, color: colors.textMuted },
  banner: { borderRadius: radius.md, padding: spacing.md },
  link: { color: colors.tint, fontSize: font.md, fontWeight: "600", textAlign: "center" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.lg },
}));
