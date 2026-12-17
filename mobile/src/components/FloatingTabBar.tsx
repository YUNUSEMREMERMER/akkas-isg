import type { ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tapFeedback } from "@/components/ui";
import { font, fonts, makeStyles, radius, shadow, spacing, useTheme } from "@/theme";

export type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

/**
 * Ekranın altında yüzen hap biçimli menü. Aktif sekme yeşil zeminde adıyla, diğerleri yalnızca simgeyle görünür.
 * Sekme ekranlarının içeriği altta TAB_BAR_SPACE kadar boşluk bırakır (Screen/PagedList `tab`).
 *
 * Menünün biraz üstünden başlayan yumuşak bir geçiş, arkasından kayan içeriği zemin rengine karıştırarak
 * gizler: içerik menüye yaklaştıkça kaybolur, menünün çevresinde görünmez.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, spacing.md) + spacing.xs;
  const height = FADE + BAR_HEIGHT + bottom;
  return (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={[withAlpha(colors.background, 0), withAlpha(colors.background, 0.92), colors.background]}
        locations={[0, FADE / height, 1]}
        style={[styles.fade, { height }]}
      />
      <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
        <View style={styles.bar} accessibilityRole="tablist">
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key]!;
            const focused = state.index === index;
            const label =
              typeof options.tabBarLabel === "string" ? options.tabBarLabel : (options.title ?? route.name);
            const color = focused ? colors.white : colors.textMuted;
            const badge = options.tabBarBadge;
            const onPress = () => {
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                tapFeedback();
                navigateToTab(route.key);
              }
            };
            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={badge ? `${label}, ${badge}` : label}
                style={[styles.item, focused && styles.itemActive]}
              >
                <View>
                  {options.tabBarIcon?.({ focused, color, size: 22 })}
                  {badge !== undefined && !focused ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{badge}</Text>
                    </View>
                  ) : null}
                </View>
                {focused ? (
                  <Text style={styles.label} numberOfLines={1}>
                    {label}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    </>
  );
}

const BAR_HEIGHT = 66;
/** Menünün üst kenarının üstünde içeriğin solduğu yükseklik */
const FADE = 40;

/** "#RRGGBB" rengini verilen saydamlıkla rgba() olarak döner. */
function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

const useStyles = makeStyles((colors) => ({
  fade: { position: "absolute", left: 0, right: 0, bottom: 0 },
  wrap: { position: "absolute", left: spacing.lg + 4, right: spacing.lg + 4, alignItems: "stretch" },
  bar: {
    height: BAR_HEIGHT,
    borderRadius: radius.lg + 2,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: spacing.sm,
    ...shadow(colors, 2),
    borderWidth: colors.shadow === "#000000" ? 1 : 0,
    borderColor: colors.border,
  },
  item: {
    minWidth: 48,
    height: 48,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  itemActive: { backgroundColor: colors.primary, paddingHorizontal: spacing.lg - 2 },
  label: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.white, maxWidth: 120 },
  badge: {
    position: "absolute",
    top: -6,
    right: -10,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.surface,
  },
  badgeText: { fontFamily: fonts.extrabold, fontSize: 10, color: colors.white },
}));
