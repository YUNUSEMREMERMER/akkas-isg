import { useState } from "react";
import { authApi } from "@/api/auth";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Banner, Button, TextField } from "@/components/ui";
import { useI18n } from "@/i18n";
import { collectErrors, passwordHint, passwordProblem, required } from "@/lib/validation";

/**
 * Şifre değiştirme formu. İlk girişteki zorunlu şifre belirleme ve profildeki
 * şifre değiştirme ekranı aynı formu kullanır.
 */
export function PasswordChangeForm({ currentLabel, onDone }: { currentLabel: string; onDone?(): void }) {
  const { applyAuthResult } = useAuth();
  const { t } = useI18n();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function submit() {
    const found = collectErrors({
      currentPassword: required(form.currentPassword, currentLabel),
      newPassword:
        passwordProblem(form.newPassword) ??
        (form.newPassword === form.currentPassword ? t("validation.newPasswordSame") : undefined),
      confirm: form.newPassword !== form.confirm ? t("validation.passwordsDiffer") : undefined,
    });
    setErrors(found);
    setFormError(undefined);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      const result = await authApi.changePassword(form.currentPassword, form.newPassword);
      await applyAuthResult(result);
      onDone?.();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setFormError(err.message);
      } else {
        setFormError(t("common.unexpectedError"));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {formError ? <Banner>{formError}</Banner> : null}
      <TextField
        label={currentLabel}
        value={form.currentPassword}
        onChangeText={set("currentPassword")}
        error={errors.currentPassword}
        password
        autoCapitalize="none"
        textContentType="password"
      />
      <TextField
        label={t("auth.newPassword")}
        value={form.newPassword}
        onChangeText={set("newPassword")}
        error={errors.newPassword}
        hint={passwordHint()}
        password
        autoCapitalize="none"
        textContentType="newPassword"
      />
      <TextField
        label={t("auth.newPasswordRepeat")}
        value={form.confirm}
        onChangeText={set("confirm")}
        error={errors.confirm}
        password
        autoCapitalize="none"
        textContentType="newPassword"
      />
      <Button title={t("auth.savePassword")} onPress={submit} loading={loading} />
    </>
  );
}
