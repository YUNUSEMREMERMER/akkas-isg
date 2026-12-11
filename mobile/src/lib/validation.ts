import { t } from "@/i18n";

/**
 * İstemci tarafında hızlı geri bildirim için basit kontroller.
 * Asıl doğrulamayı backend yapar; kurallar backend ile aynıdır.
 */

export function passwordProblem(value: string): string | undefined {
  if (value.length < 8) return t("validation.passwordMin");
  if (value.length > 72) return t("validation.passwordMax");
  if (!/\p{L}/u.test(value)) return t("validation.passwordLetter");
  if (!/\d/.test(value)) return t("validation.passwordDigit");
  return undefined;
}

export function required(value: string, label: string): string | undefined {
  return value.trim() ? undefined : t("validation.required", { label });
}

/** undefined olmayan hataları içeren nesne döner; boşsa form geçerlidir. */
export function collectErrors(checks: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(checks).filter((e): e is [string, string] => !!e[1]));
}

/** Şifre alanlarının altındaki ipucu (o anki dilde). */
export const passwordHint = () => t("validation.passwordHint");
