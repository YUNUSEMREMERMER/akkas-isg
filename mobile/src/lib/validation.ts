/**
 * İstemci tarafında hızlı geri bildirim için basit kontroller.
 * Asıl doğrulamayı backend yapar; kurallar backend ile aynıdır.
 */

export function passwordProblem(value: string): string | undefined {
  if (value.length < 8) return "Şifre en az 8 karakter olmalı.";
  if (value.length > 72) return "Şifre en fazla 72 karakter olabilir.";
  if (!/\p{L}/u.test(value)) return "Şifre en az bir harf içermeli.";
  if (!/\d/.test(value)) return "Şifre en az bir rakam içermeli.";
  return undefined;
}

export function required(value: string, label: string): string | undefined {
  return value.trim() ? undefined : `${label} zorunlu.`;
}

/** undefined olmayan hataları içeren nesne döner; boşsa form geçerlidir. */
export function collectErrors(checks: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(checks).filter((e): e is [string, string] => !!e[1]));
}

export const PASSWORD_HINT = "En az 8 karakter; harf ve rakam içermeli.";
