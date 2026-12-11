import { Image, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { absoluteUrl } from "@/api/client";

/** Kapak görseli olmayan videolar için seçilen degradeler (videonun numarasına göre hep aynısı). */
const GRADIENTS: [string, string][] = [
  ["#2E8B57", "#14472A"],
  ["#F59E0B", "#B45309"],
  ["#E5484D", "#9F1239"],
  ["#3B82F6", "#1E3A8A"],
  ["#8B5CF6", "#4C1D95"],
  ["#14B8A6", "#115E59"],
];

function pick(id: string): [string, string] {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length]!;
}

/** Video kapağı: görsel varsa o, yoksa videoya özgü degrade ve oynat simgesi. */
export function VideoCover({
  id,
  coverUrl,
  style,
  iconSize = 28,
  children,
}: {
  id: string;
  coverUrl?: string | null;
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
  children?: React.ReactNode;
}) {
  return (
    <View style={[{ overflow: "hidden" }, style]}>
      {coverUrl ? (
        <Image source={{ uri: absoluteUrl(coverUrl) }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
      ) : (
        <LinearGradient
          colors={pick(id)}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="play-circle-outline" size={iconSize} color="rgba(255,255,255,0.92)" />
        </LinearGradient>
      )}
      {children}
    </View>
  );
}
