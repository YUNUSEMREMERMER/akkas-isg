import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/api/admin";
import { ApiError } from "@/api/client";
import { ErrorState, Loading } from "@/components/list";
import { TemporaryPasswordCard } from "@/components/TemporaryPasswordCard";
import { Banner, Button, Card, Screen } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatDate, formatDateTime } from "@/lib/format";
import { colors, font } from "@/theme";
import { managerBadge } from "@/components/badges";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

export default function ManagerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [tempPassword, setTempPassword] = useState<string>();
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string }>();

  const query = useQuery({ queryKey: ["admin", "manager", id], queryFn: () => adminApi.getManager(id) });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "manager", id] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "managers"] });
  };
  const onError = (err: unknown) =>
    setMessage({ kind: "error", text: err instanceof ApiError ? err.message : "Beklenmeyen bir hata oluştu." });

  const reset = useMutation({
    mutationFn: () => adminApi.resetManagerPassword(id),
    onSuccess: (r) => {
      setTempPassword(r.temporaryPassword);
      setMessage({ kind: "success", text: "Şifre sıfırlandı. Yetkilinin açık oturumları kapatıldı." });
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
        text: r.manager.status === "PASSIVE" ? "Yetkili pasife alındı." : "Yetkili yeniden aktifleştirildi.",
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
      title: "Şifre sıfırlansın mı?",
      message: "Yeni bir geçici şifre oluşturulur ve yetkilinin açık oturumları kapanır.",
      confirmText: "Sıfırla",
    });
    if (ok) reset.mutate();
  }

  async function onToggleStatus() {
    setMessage(undefined);
    const ok = await confirm(
      passive
        ? {
            title: "Yetkili aktifleştirilsin mi?",
            message: "Firmanın başka aktif yetkilisi varsa önce onu pasife almanız gerekir.",
            confirmText: "Aktifleştir",
          }
        : {
            title: "Yetkili pasife alınsın mı?",
            message: "Yetkili uygulamaya giriş yapamaz. Firma ve çalışan verileri korunur; firmaya yeni yetkili oluşturabilirsiniz.",
            confirmText: "Pasife Al",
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
        <Row label="Kullanıcı adı" value={m.username} />
        <Row label="Son giriş" value={formatDateTime(m.lastLoginAt)} />
        <Row label="Oluşturulma" value={formatDate(m.createdAt)} />
        {passive ? <Row label="Pasife alınma" value={formatDate(m.passivatedAt)} /> : null}
      </Card>
      <Card>
        <Text style={styles.section}>Firma</Text>
        <Row label="Firma unvanı" value={m.company.name} />
        <Row label="Firma kodu" value={m.company.code} />
      </Card>
      {!passive ? (
        <Button title="Şifreyi Sıfırla" variant="secondary" onPress={onReset} loading={reset.isPending} />
      ) : null}
      <Button
        title={passive ? "Aktifleştir" : "Pasife Al"}
        variant={passive ? "primary" : "danger"}
        onPress={onToggleStatus}
        loading={status.isPending}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: font.xl, fontWeight: "700", color: colors.primary },
  section: { fontSize: font.lg, fontWeight: "700", color: colors.primary },
  row: { gap: 2 },
  label: { fontSize: font.sm, color: colors.textMuted },
  value: { fontSize: font.md, color: colors.text, fontWeight: "500" },
});
