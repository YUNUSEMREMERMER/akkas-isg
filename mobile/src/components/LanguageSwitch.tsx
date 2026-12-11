import { Pressable, StyleSheet, Text, View } from "react-native";
import { LANGUAGES, useI18n } from "@/i18n";
import { colors, font, radius, spacing } from "@/theme";

/** Türkçe / English seçici. Seçim hemen uygulanır ve cihazda saklanır. */
export function LanguageSwitch({ compact }: { compact?: boolean }) {
  const { lang, t, setLang } = useI18n();
  return (
    <View style={[styles.wrap, compact && styles.compact]} accessibilityRole="radiogroup" accessibilityLabel={t("language.label")}>
      {LANGUAGES.map((l) => {
        const active = l === lang;
        return (
          <Pressable
            key={l}
            onPress={() => void setLang(l)}
            style={[styles.option, compact && styles.optionCompact, active && styles.active]}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            hitSlop={4}
          >
            <Text style={[styles.text, compact && styles.textCompact, active && styles.activeText]}>
              {compact ? l.toUpperCase() : t(`language.${l}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
    gap: 3,
  },
  compact: { alignSelf: "flex-end" },
  option: { flex: 1, minHeight: 40, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  optionCompact: { flex: 0, minHeight: 32, minWidth: 44, paddingHorizontal: spacing.sm },
  active: { backgroundColor: colors.primary },
  text: { fontSize: font.md, fontWeight: "600", color: colors.text },
  textCompact: { fontSize: font.sm },
  activeText: { color: colors.white },
});
