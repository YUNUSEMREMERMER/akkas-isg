import { Segmented } from "@/components/Segmented";
import { LANGUAGES, useI18n } from "@/i18n";

/** Türkçe / English seçici. Seçim hemen uygulanır ve cihazda saklanır. */
export function LanguageSwitch({ compact }: { compact?: boolean }) {
  const { lang, t, setLang } = useI18n();
  return (
    <Segmented
      label={t("language.label")}
      compact={compact}
      value={lang}
      onChange={(l) => void setLang(l)}
      options={LANGUAGES.map((l) => ({ value: l, label: compact ? l.toUpperCase() : t(`language.${l}`) }))}
    />
  );
}
