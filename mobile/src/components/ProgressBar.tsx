import { View } from "react-native";
import { makeStyles, useTheme } from "@/theme";

/** İlerleme çubuğu; renk verilmezse temanın ana rengi kullanılır. */
export function ProgressBar({ percent, color }: { percent: number; color?: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const value = Math.max(0, Math.min(100, percent));
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: value }}
    >
      <View style={[styles.fill, { width: `${value}%`, backgroundColor: color ?? colors.primary }]} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 3 },
}));
