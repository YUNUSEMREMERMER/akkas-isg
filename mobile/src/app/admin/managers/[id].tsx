import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/api/admin";
import { ApiError } from "@/api/client";
import { ErrorState, Loading } from "@/components/list";
import { TemporaryPasswordCard } from "@/components/TemporaryPasswordCard";
import { Banner, Button, Card, Screen } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatDate, formatDateTime } from "@/lib/format";
import { font, makeStyles } from "@/theme";
import { managerBadge } from "@/components/badges";
import { useI18n } from "@/i18n";

function Row({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

export default function ManagerDetailScreen() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [tempPassword, setTempPassword] = useState<string>();
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string }>();

  const query = useQuery({ queryKey: ["admin", "manager", id], queryFn: () => adminApi.getManager(id) });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "manager", id] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "managers"] });
  };
  const onError = (err: unknown) =>
    setMessage({ kind: "error", text: err instanceof ApiError ? err.message : t("common.unexpectedError") });

  const reset = useMutation({
    mutationFn: () => adminApi.resetManagerPassword(id),
    onSuccess: (r) => {
      setTempPassword(r.temporaryPassword);
      setMessage({ kind: "success", text: t("admin.passwordReset") });
      refresh();
    },
    onError,
  });

  const status = useMutation({
    mutationFn: (next: "ACTIVE" | "PASSIVE") => adminApi.setManagerStatus(id, next),
    onSuccess: (r) => {
      setTempPassword(undefined);
      setMessage({
        kind: "success",
        text: r.manager.status === "PASSIVE" ? t("admin.managerDeactivated") : t("admin.managerActivated"),
      });
      refresh();
    },
    onError,
  });

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const m = query.data.manager;
  const passive = m.status === "PASSIVE";

  async function onReset() {
    setMessage(undefined);
    const ok = await confirm({
      title: t("admin.resetConfirmTitle"),
      message: t("admin.resetConfirmText"),
      confirmText: t("common.reset"),
    });
    if (ok) reset.mutate();
  }

  async function onToggleStatus() {
    setMessage(undefined);
    const ok = await confirm(
      passive
        ? {
            title: t("admin.activateConfirmTitle"),
            message: t("admin.activateConfirmText"),
            confirmText: t("common.activate"),
          }
        : {
            title: t("admin.deactivateConfirmTitle"),
            message: t("admin.deactivateConfirmText"),
            confirmText: t("common.deactivate"),
            destructive: true,
          },
    );
    if (ok) status.mutate(passive ? "ACTIVE" : "PASSIVE");
  }

  return (
    <Screen>
      {message ? <Banner kind={message.kind}>{message.text}</Banner> : null}
      {tempPassword ? <TemporaryPasswordCard username={m.username} password={tempPassword} /> : null}
      <Card>
        <Text style={styles.name}>
          {m.firstName} {m.lastName}
        </Text>
        {managerBadge(m)}
        <Row label={t("common.username")} value={m.username} />
        <Row label={t("common.lastLogin")} value={formatDateTime(m.lastLoginAt)} />
        <Row label={t("common.createdAt")} value={formatDate(m.createdAt)} />
        {passive ? <Row label={t("common.passivatedAt")} value={formatDate(m.passivatedAt)} /> : null}
      </Card>
      <Card>
        <Text style={styles.section}>{t("common.company")}</Text>
        <Row label={t("common.companyName")} value={m.company.name} />
        <Row label={t("common.companyCode")} value={m.company.code} />
      </Card>
      {!passive ? (
        <Button title={t("common.resetPassword")} variant="secondary" onPress={onReset} loading={reset.isPending} />
      ) : null}
      <Button
        title={passive ? t("common.activate") : t("common.deactivate")}
        variant={passive ? "primary" : "danger"}
        onPress={onToggleStatus}
        loading={status.isPending}
      />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  name: { fontSize: font.xl, fontWeight: "700", color: colors.tint },
  section: { fontSize: font.lg, fontWeight: "700", color: colors.tint },
  row: { gap: 2 },
  label: { fontSize: font.sm, color: colors.textMuted },
  value: { fontSize: font.md, color: colors.text, fontWeight: "500" },
}));
