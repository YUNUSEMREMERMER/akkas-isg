import { useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, type Manager, type ManagerInput } from "@/api/admin";
import { ApiError } from "@/api/client";
import { TemporaryPasswordCard } from "@/components/TemporaryPasswordCard";
import { Banner, Button, Card, Screen, TextField } from "@/components/ui";
import { collectErrors, PASSWORD_HINT, passwordProblem, required } from "@/lib/validation";
import { colors, font, spacing } from "@/theme";

export default function NewManagerScreen() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ companyCode: "", companyName: "", firstName: "", lastName: "", username: "", password: "" });
  const [autoPassword, setAutoPassword] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<{ manager: Manager; temporaryPassword?: string }>();
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const mutation = useMutation({
    mutationFn: (input: ManagerInput) => adminApi.createManager(input),
    onSuccess: (result) => {
      setCreated(result);
      // Aynı firma koduyla yeni yetkili açılınca firma unvanı da güncellenmiş olabilir
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (err) => {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
    },
  });

  function submit() {
    const found = collectErrors({
      companyCode: required(form.companyCode, "Firma kodu"),
      companyName: required(form.companyName, "Firma unvanı"),
      firstName: required(form.firstName, "Ad"),
      lastName: required(form.lastName, "Soyad"),
      username: required(form.username, "Kullanıcı adı"),
      password: autoPassword ? undefined : passwordProblem(form.password),
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    const { password, ...rest } = form;
    mutation.mutate(autoPassword ? rest : { ...rest, password });
  }

  if (created) {
    const { manager, temporaryPassword } = created;
    return (
      <Screen>
        <Banner kind="success">
          {manager.firstName} {manager.lastName}, {manager.company.name} firmasının yetkilisi olarak oluşturuldu.
        </Banner>
        {temporaryPassword ? (
          <TemporaryPasswordCard username={manager.username} password={temporaryPassword} />
        ) : (
          <Card>
            <Text style={styles.text}>
              Kullanıcı adı: <Text style={{ fontWeight: "700" }}>{manager.username}</Text>
              {"\n"}Şifre: girdiğiniz şifre. Yetkili ilk girişte kendi şifresini belirleyecek.
            </Text>
          </Card>
        )}
        <Card>
          <Text style={styles.text}>
            Firma kodu <Text style={{ fontWeight: "700" }}>{manager.company.code}</Text>. Yetkili bu kodu çalışanlarıyla
            paylaşacak; çalışanlar kayıt olurken bu kodu girecek.
          </Text>
        </Card>
        <Button
          title="Yetkili Detayına Git"
          variant="secondary"
          onPress={() => router.replace({ pathname: "/admin/managers/[id]", params: { id: manager.id } })}
        />
        <Button title="Tamam" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      {mutation.error ? (
        <Banner>{mutation.error instanceof ApiError ? mutation.error.message : "Beklenmeyen bir hata oluştu."}</Banner>
      ) : null}
      <Text style={styles.section}>Firma</Text>
      <TextField
        label="Firma kodu"
        value={form.companyCode}
        onChangeText={set("companyCode")}
        error={errors.companyCode}
        hint="Çalışanlar kayıt olurken bu kodu girecek."
        autoCapitalize="characters"
      />
      <TextField label="Firma unvanı" value={form.companyName} onChangeText={set("companyName")} error={errors.companyName} hint="Sertifikalara bu unvan basılır." />

      <Text style={styles.section}>Yetkili</Text>
      <TextField label="Ad" value={form.firstName} onChangeText={set("firstName")} error={errors.firstName} />
      <TextField label="Soyad" value={form.lastName} onChangeText={set("lastName")} error={errors.lastName} />
      <TextField
        label="Kullanıcı adı"
        value={form.username}
        onChangeText={set("username")}
        error={errors.username}
        autoCapitalize="none"
      />

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Geçici şifreyi sistem oluştursun</Text>
        <Switch
          value={autoPassword}
          onValueChange={setAutoPassword}
          trackColor={{ true: colors.primary, false: colors.border }}
          accessibilityLabel="Geçici şifreyi sistem oluştursun"
        />
      </View>
      {!autoPassword ? (
        <TextField
          label="Geçici şifre"
          value={form.password}
          onChangeText={set("password")}
          error={errors.password}
          hint={PASSWORD_HINT}
          password
          autoCapitalize="none"
        />
      ) : null}

      <Button title="Yetkiliyi Oluştur" onPress={submit} loading={mutation.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: font.lg, fontWeight: "700", color: colors.primary, marginTop: spacing.sm },
  text: { fontSize: font.md, color: colors.text, lineHeight: 22 },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  switchLabel: { flex: 1, fontSize: font.md, color: colors.text },
});
