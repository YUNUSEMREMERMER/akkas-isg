import { useMemo, type ComponentProps } from "react";
import type { ColorValue } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FloatingTabBar, type BottomTabBarProps } from "@/components/FloatingTabBar";
import { useTheme } from "@/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

/**
 * Rol sekmelerinin ortak görünümü. Sekme ekranları kendi büyük başlığını çizer (PageHeader),
 * bu yüzden üst başlık çubuğu gizlidir; menü ekranın altında yüzer.
 */
export function useTabScreenOptions() {
  const { colors } = useTheme();
  return useMemo(
    () => ({
      headerShown: false,
      sceneStyle: { backgroundColor: colors.background },
    }),
    [colors],
  );
}

/** <Tabs tabBar={renderTabBar}> */
export const renderTabBar = (props: BottomTabBarProps) => <FloatingTabBar {...props} />;

export function tabIcon(name: IconName) {
  return ({ color, size }: { color: ColorValue; size: number }) => (
    <Ionicons name={name} color={typeof color === "string" ? color : undefined} size={size} />
  );
}
