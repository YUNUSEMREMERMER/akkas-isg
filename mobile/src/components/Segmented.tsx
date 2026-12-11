import { Pressable, Text, View } from "react-native";
import { font, makeStyles, radius, spacing } from "@/theme";

/** Birkaç seçenekten birini seçtiren bölmeli düğme (dil, görünüm). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  compact,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange(v: T): void;
  label: string;
  compact?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.wrap, compact && styles.compact]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.option, compact && styles.optionCompact, active && styles.active]}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            hitSlop={4}
          >
            <Text style={[styles.text, compact && styles.textCompact, active && styles.activeText]}>{o.label}</Text>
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
  text: { fontSize: font.md, fontWeight: "600", color: colors.text },
  textCompact: { fontSize: font.sm },
  activeText: { color: colors.white },
}));
