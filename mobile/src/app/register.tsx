import { useState } from "react";
import { router } from "expo-router";
import { authApi } from "@/api/auth";
import { ApiError } from "@/api/client";
import { Banner, Button, Screen, Subtitle, TextField } from "@/components/ui";
import { useI18n } from "@/i18n";
import { collectErrors, passwordHint, passwordProblem, required } from "@/lib/validation";

export default function RegisterScreen() {
  const { t } = useI18n();
  const [form, setForm] = useState({
    companyCode: "",
    firstName: "",
    lastName: "",
    username: "",
    password: "",
    passwordConfirm: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function submit() {
    const found = collectErrors({
      companyCode: required(form.companyCode, t("common.companyCode")),
      firstName: required(form.firstName, t("common.firstName")),
      lastName: required(form.lastName, t("common.lastName")),
      username: required(form.username, t("common.username")),
      password: passwordProblem(form.password),
      passwordConfirm: form.password !== form.passwordConfirm ? t("validation.passwordsDiffer") : undefined,
    });
    setErrors(found);
    setFormError(undefined);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      const { passwordConfirm: _confirm, ...input } = form;
      const { manager } = await authApi.register(input);
      router.replace({
        pathname: "/pending",
        params: { registered: "1", ...(manager && { manager: `${manager.firstName} ${manager.lastName}` }) },
      });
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
    <Screen>
      <Subtitle>{t("auth.registerIntro")}</Subtitle>
      {formError ? <Banner>{formError}</Banner> : null}
      <TextField
        label={t("common.companyCode")}
        value={form.companyCode}
        onChangeText={set("companyCode")}
        error={errors.companyCode}
        autoCapitalize="characters"
      />
      <TextField label={t("common.firstName")} value={form.firstName} onChangeText={set("firstName")} error={errors.firstName} autoComplete="given-name" />
      <TextField label={t("common.lastName")} value={form.lastName} onChangeText={set("lastName")} error={errors.lastName} autoComplete="family-name" />
      <TextField
        label={t("common.username")}
        value={form.username}
        onChangeText={set("username")}
        error={errors.username}
        hint={t("auth.usernameHint")}
        autoCapitalize="none"
        autoComplete="username-new"
      />
      <TextField
        label={t("common.password")}
        value={form.password}
        onChangeText={set("password")}
        error={errors.password}
        hint={passwordHint()}
        password
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label={t("auth.passwordRepeat")}
        value={form.passwordConfirm}
        onChangeText={set("passwordConfirm")}
        error={errors.passwordConfirm}
        password
        autoCapitalize="none"
        textContentType="newPassword"
      />
      <Button title={t("auth.register")} onPress={submit} loading={loading} />
    </Screen>
  );
}
