import { useState } from "react";
import { router } from "expo-router";
import { authApi } from "@/api/auth";
import { ApiError } from "@/api/client";
import { Banner, Button, Screen, Subtitle, TextField } from "@/components/ui";
import { collectErrors, PASSWORD_HINT, passwordProblem, required } from "@/lib/validation";

export default function RegisterScreen() {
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
      companyCode: required(form.companyCode, "Firma kodu"),
      firstName: required(form.firstName, "Ad"),
      lastName: required(form.lastName, "Soyad"),
      username: required(form.username, "Kullanıcı adı"),
      password: passwordProblem(form.password),
      passwordConfirm: form.password !== form.passwordConfirm ? "Şifreler aynı değil." : undefined,
    });
    setErrors(found);
    setFormError(undefined);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      const { passwordConfirm: _confirm, ...input } = form;
      await authApi.register(input);
      router.replace({ pathname: "/pending", params: { registered: "1" } });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setFormError(err.message);
      } else {
        setFormError("Beklenmeyen bir hata oluştu.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Subtitle>
        Firma kodunu firma yetkilinizden alabilirsiniz. Kaydınız, firma yetkiliniz onayladıktan sonra aktif olur.
      </Subtitle>
      {formError ? <Banner>{formError}</Banner> : null}
      <TextField
        label="Firma kodu"
        value={form.companyCode}
        onChangeText={set("companyCode")}
        error={errors.companyCode}
        autoCapitalize="characters"
      />
      <TextField label="Ad" value={form.firstName} onChangeText={set("firstName")} error={errors.firstName} autoComplete="given-name" />
      <TextField label="Soyad" value={form.lastName} onChangeText={set("lastName")} error={errors.lastName} autoComplete="family-name" />
      <TextField
        label="Kullanıcı adı"
        value={form.username}
        onChangeText={set("username")}
        error={errors.username}
        hint="Harf, rakam, nokta, tire ve alt çizgi kullanabilirsiniz."
        autoCapitalize="none"
        autoComplete="username-new"
      />
      <TextField
        label="Şifre"
        value={form.password}
        onChangeText={set("password")}
        error={errors.password}
        hint={PASSWORD_HINT}
        password
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label="Şifre (tekrar)"
        value={form.passwordConfirm}
        onChangeText={set("passwordConfirm")}
        error={errors.passwordConfirm}
        password
        autoCapitalize="none"
        textContentType="newPassword"
      />
      <Button title="Kayıt Ol" onPress={submit} loading={loading} />
    </Screen>
  );
}
