import { colors } from "@/theme";

/** Rol klasörlerindeki yığın (detay/form) ekranlarının ortak başlık görünümü. */
export const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.primary },
  headerTintColor: colors.white,
  headerTitleStyle: { fontWeight: "600" as const },
  headerBackButtonDisplayMode: "minimal" as const,
  contentStyle: { backgroundColor: colors.background },
};
