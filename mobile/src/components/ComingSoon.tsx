import { Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Centered } from "@/components/ui";
import { colors, font } from "@/theme";

/** Henüz yazılmamış ekranlar için geçici içerik. */
export function ComingSoon({ title }: { title: string }) {
  return (
    <Centered>
      <Ionicons name="construct-outline" size={48} color={colors.accent} />
      <Text style={{ fontSize: font.lg, fontWeight: "600", color: colors.primary }}>{title}</Text>
      <Text style={{ fontSize: font.md, color: colors.textMuted, textAlign: "center" }}>
        Bu ekran bir sonraki adımda eklenecek.
      </Text>
    </Centered>
  );
}
