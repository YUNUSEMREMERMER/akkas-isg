import { useMemo } from "react";
import { useTheme } from "@/theme";

/** Yığın (detay/form) ekranlarının ortak başlık görünümü; temaya göre renklenir. */
export function useStackScreenOptions() {
  const { colors } = useTheme();
  return useMemo(
    () => ({
      headerStyle: { backgroundColor: colors.header },
      headerTintColor: colors.white,
      headerTitleStyle: { fontWeight: "600" as const },
      headerBackButtonDisplayMode: "minimal" as const,
      contentStyle: { backgroundColor: colors.background },
    }),
    [colors],
  );
}
