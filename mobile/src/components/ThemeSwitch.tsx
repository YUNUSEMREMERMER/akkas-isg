import { Segmented } from "@/components/Segmented";
import { useI18n } from "@/i18n";
import { THEME_PREFERENCES, useTheme } from "@/theme";

/** Görünüm seçici: Sistem (telefonun ayarı) / Açık / Koyu. Seçim cihazda saklanır. */
export function ThemeSwitch() {
  const { t } = useI18n();
  const { preference, setPreference } = useTheme();
  return (
    <Segmented
      label={t("theme.label")}
      value={preference}
      onChange={(p) => void setPreference(p)}
      options={THEME_PREFERENCES.map((p) => ({ value: p, label: t(`theme.${p}`) }))}
    />
  );
}
