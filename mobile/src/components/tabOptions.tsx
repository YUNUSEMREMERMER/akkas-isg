import { useMemo, type ComponentProps } from "react";
import type { ColorValue } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

/** Rol sekmelerinin ortak görünümü; temaya göre renklenir. */
export function useTabScreenOptions() {
  const { colors } = useTheme();
  return useMemo(
    () => ({
      headerStyle: { backgroundColor: colors.header },
      headerTintColor: colors.white,
      headerTitleStyle: { fontWeight: "600" as const },
      tabBarActiveTintColor: colors.tint,
      tabBarInactiveTintColor: colors.textMuted,
      tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      sceneStyle: { backgroundColor: colors.background },
    }),
    [colors],
  );
}

export function tabIcon(name: IconName) {
  return ({ color, size }: { color: ColorValue; size: number }) => (
    <Ionicons name={name} color={typeof color === "string" ? color : undefined} size={size} />
  );
}
