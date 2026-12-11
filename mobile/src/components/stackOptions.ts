import { useMemo } from "react";
import { font, fonts, useTheme } from "@/theme";

/** Yığın (detay/form) ekranlarının ortak başlık görünümü: sayfa zemininde, gölgesiz, kalın başlık. */
export function useStackScreenOptions() {
  const { colors } = useTheme();
  return useMemo(
    () => ({
      headerStyle: { backgroundColor: colors.background },
      headerShadowVisible: false,
      headerTintColor: colors.text,
      headerTitleStyle: { fontFamily: fonts.extrabold, fontSize: font.lg + 1, color: colors.text },
      headerBackButtonDisplayMode: "minimal" as const,
      contentStyle: { backgroundColor: colors.background },
    }),
    [colors],
  );
}
