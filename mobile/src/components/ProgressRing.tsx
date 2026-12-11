import { Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { fonts } from "@/theme";

/** Dairesel ilerleme göstergesi; ortasında kısa bir metin (ör. "1/3"). */
export function ProgressRing({
  value,
  size = 92,
  stroke = 9,
  color,
  trackColor,
  label,
  labelColor,
  accessibilityLabel,
}: {
  /** 0–1 arası */
  value: number;
  size?: number;
  stroke?: number;
  color: string;
  trackColor: string;
  label?: string;
  labelColor: string;
  accessibilityLabel: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={trackColor} strokeWidth={stroke} fill="none" />
        {v > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c * v} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      {label ? (
        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: fonts.extrabold, fontSize: size * 0.22, color: labelColor }}>{label}</Text>
        </View>
      ) : null}
    </View>
  );
}
