import { useState } from "react";
import { Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, type Manager, type ManagerInput } from "@/api/admin";
import { ApiError } from "@/api/client";
import { TemporaryPasswordCard } from "@/components/TemporaryPasswordCard";
import { Banner, Button, Card, Screen, TextField } from "@/components/ui";
import { tBold, useI18n } from "@/i18n";
import { collectErrors, passwordHint, passwordProblem, required } from "@/lib/validation";
import { font, fonts, makeStyles, spacing, useTheme } from "@/theme";

export default function NewManagerScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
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
      companyCode: required(form.companyCode, t("common.companyCode")),
      companyName: required(form.companyName, t("common.companyName")),
      firstName: required(form.firstName, t("common.firstName")),
      lastName: required(form.lastName, t("common.lastName")),
      username: required(form.username, t("common.username")),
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
          {t("admin.managerCreated", { name: `${manager.firstName} ${manager.lastName}`, company: manager.company.name })}
        </Banner>
        {temporaryPassword ? (
          <TemporaryPasswordCard username={manager.username} password={temporaryPassword} />
        ) : (
          <Card>
            <Text style={styles.text}>{tBold("admin.ownPassword", { username: manager.username })}</Text>
          </Card>
        )}
        <Card>
          <Text style={styles.text}>{tBold("admin.shareCodeInfo", { code: manager.company.code })}</Text>
        </Card>
        <Banner kind="info">{t("admin.assignTrainingsHint")}</Banner>
        <Button
          title={t("admin.goToManager")}
          variant="secondary"
          onPress={() => router.replace({ pathname: "/admin/managers/[id]", params: { id: manager.id } })}
        />
        <Button title={t("common.ok")} onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      {mutation.error ? (
        <Banner>{mutation.error instanceof ApiError ? mutation.error.message : t("common.unexpectedError")}</Banner>
      ) : null}
      <Text style={styles.section}>{t("common.company")}</Text>
      <TextField
        label={t("common.companyCode")}
        value={form.companyCode}
        onChangeText={set("companyCode")}
        error={errors.companyCode}
        hint={t("admin.companyCodeHint")}
        autoCapitalize="characters"
      />
      <TextField label={t("common.companyName")} value={form.companyName} onChangeText={set("companyName")} error={errors.companyName} hint={t("admin.companyNameHint")} />

      <Text style={styles.section}>{t("admin.managerSection")}</Text>
      <TextField label={t("common.firstName")} value={form.firstName} onChangeText={set("firstName")} error={errors.firstName} />
      <TextField label={t("common.lastName")} value={form.lastName} onChangeText={set("lastName")} error={errors.lastName} />
      <TextField
        label={t("common.username")}
        value={form.username}
        onChangeText={set("username")}
        error={errors.username}
        autoCapitalize="none"
      />

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>{t("admin.autoPassword")}</Text>
        <Switch
          value={autoPassword}
          onValueChange={setAutoPassword}
          trackColor={{ true: colors.primary, false: colors.border }}
          accessibilityLabel={t("admin.autoPassword")}
        />
      </View>
      {!autoPassword ? (
        <TextField
          label={t("common.temporaryPassword")}
          value={form.password}
          onChangeText={set("password")}
          error={errors.password}
          hint={passwordHint()}
          password
          autoCapitalize="none"
        />
      ) : null}

      <Button title={t("admin.createManager")} onPress={submit} loading={mutation.isPending} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  section: { fontSize: font.lg, fontFamily: fonts.extrabold, color: colors.text, marginTop: spacing.sm },
  text: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text, lineHeight: 22 },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  switchLabel: { fontFamily: fonts.regular, flex: 1, fontSize: font.md, color: colors.text },
}));
