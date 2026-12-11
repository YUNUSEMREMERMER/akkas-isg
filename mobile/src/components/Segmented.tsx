import { Pressable, Text, View } from "react-native";
import { font, fonts, makeStyles, radius, spacing } from "@/theme";

/** Birkaç seçenekten birini seçtiren bölmeli düğme (dil, görünüm). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  compact,
  onDark,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange(v: T): void;
  label: string;
  compact?: boolean;
  /** Koyu degrade zemin üzerinde (giriş ekranı) yarı saydam görünüm */
  onDark?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.wrap, compact && styles.compact, onDark && styles.wrapDark]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.option, compact && styles.optionCompact, active && (onDark ? styles.activeDark : styles.active)]}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            hitSlop={4}
          >
            <Text
              style={[
                styles.text,
                compact && styles.textCompact,
                onDark && styles.textDark,
                active && (onDark ? styles.activeTextDark : styles.activeText),
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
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
  text: { fontSize: font.md, fontFamily: fonts.semibold, color: colors.text },
  textCompact: { fontFamily: fonts.regular, fontSize: font.sm },
  activeText: { color: colors.white },
  wrapDark: { backgroundColor: "rgba(255,255,255,0.12)", borderColor: "rgba(255,255,255,0.2)", borderRadius: radius.pill },
  activeDark: { backgroundColor: colors.white, borderRadius: radius.pill },
  textDark: { color: "rgba(255,255,255,0.85)" },
  activeTextDark: { color: colors.heroMid },
}));
