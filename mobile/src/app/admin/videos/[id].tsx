import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type AdminVideoDetail, type PickedImage, type VideoCompletion } from "@/api/admin";
import { absoluteUrl, ApiError } from "@/api/client";
import { Badge, ErrorState, Loading } from "@/components/list";
import { Banner, Button, LinkText, TextField } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatDate, formatDuration } from "@/lib/format";
import { prepareCoverImage } from "@/lib/image";
import { colors, font, radius, spacing } from "@/theme";

type Message = { kind: "success" | "error"; text: string };
const errorText = (err: unknown) => (err instanceof ApiError ? err.message : "Beklenmeyen bir hata oluştu.");

export default function AdminVideoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<Message>();
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState<string>();

  const query = useQuery({ queryKey: ["admin", "video", id], queryFn: () => adminApi.getVideo(id), staleTime: 0 });
  const video = query.data?.video;

  useEffect(() => {
    if (video) setTitle(video.title);
  }, [video?.title]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  const onError = (err: unknown) => setMessage({ kind: "error", text: errorText(err) });

  const saveTitle = useMutation({
    mutationFn: (t: string) => adminApi.updateVideo(id, { title: t }),
    onSuccess: () => {
      setMessage({ kind: "success", text: "Başlık güncellendi." });
      void refresh();
    },
    onError: (err) => {
      if (err instanceof ApiError) setTitleError(err.fieldErrors.title);
      onError(err);
    },
  });

  const cover = useMutation({
    mutationFn: (image: PickedImage | null) => (image ? adminApi.uploadCover(id, image) : adminApi.removeCover(id)),
    onSuccess: (_r, image) => {
      setMessage({ kind: "success", text: image ? "Kapak görseli güncellendi." : "Kapak görseli kaldırıldı." });
      void refresh();
    },
    onError,
  });

  const status = useMutation({
    mutationFn: (active: boolean) => adminApi.setVideoStatus(id, active ? "ACTIVE" : "PASSIVE"),
    onSuccess: () => void refresh(),
    onError,
  });

  const remove = useMutation({
    mutationFn: () => adminApi.deleteVideo(id),
    onSuccess: () => {
      void refresh();
      router.back();
    },
    onError,
  });

  if (query.isPending) return <Loading />;
  if (query.isError || !video) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const detail = query.data;
  const active = video.status === "ACTIVE";

  async function pickCover() {
    setMessage(undefined);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    const a = result.assets[0];
    if (Platform.OS === "web") {
      cover.mutate({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName, file: a.file });
      return;
    }
    try {
      const uri = await prepareCoverImage(a.uri, a.width);
      cover.mutate({ uri, mimeType: "image/jpeg", fileName: "kapak.jpg" });
    } catch {
      setMessage({ kind: "error", text: "Seçilen görsel işlenemedi. Lütfen başka bir görsel deneyin." });
    }
  }

  function onSaveTitle() {
    setMessage(undefined);
    const t = title.trim();
    if (t.length < 2) {
      setTitleError("Başlık en az 2 karakter olmalı.");
      return;
    }
    setTitleError(undefined);
    saveTitle.mutate(t);
  }

  async function onDelete() {
    setMessage(undefined);
    const ok = await confirm({
      title: "Video silinsin mi?",
      message: `"${video!.title}" tüm kullanıcılardan kaldırılır ve geri alınamaz. İzleme kayıtları ve verilmiş sertifikalar korunur.`,
      confirmText: "Sil",
      destructive: true,
    });
    if (ok) remove.mutate();
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.primary} />}
    >
      {message ? <Banner kind={message.kind}>{message.text}</Banner> : null}

      <Pressable
        onPress={() => void pickCover()}
        disabled={cover.isPending}
        style={styles.coverWrap}
        accessibilityRole="button"
        accessibilityLabel="Kapak görselini değiştir"
      >
        {video.coverUrl ? (
          <Image source={{ uri: absoluteUrl(video.coverUrl) }} style={styles.cover} />
        ) : (
          <View style={[styles.cover, styles.coverEmpty]}>
            <Ionicons name="image-outline" size={40} color="#C9D3E0" />
          </View>
        )}
        <View style={styles.coverButton}>
          {cover.isPending ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Ionicons name="camera-outline" size={18} color={colors.white} />
              <Text style={styles.coverButtonText}>{video.coverUrl ? "Kapağı Değiştir" : "Kapak Ekle"}</Text>
            </>
          )}
        </View>
      </Pressable>
      {video.coverUrl && !cover.isPending ? (
        <LinkText
          onPress={() =>
            void confirm({ title: "Kapak görseli kaldırılsın mı?", confirmText: "Kaldır", destructive: true }).then(
              (ok) => ok && cover.mutate(null),
            )
          }
        >
          Kapağı kaldır
        </LinkText>
      ) : null}

      <TextField
        label="Başlık"
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          setTitleError(undefined);
        }}
        error={titleError}
        hint="Daha önce verilmiş sertifikalardaki eğitim adı değişmez."
        returnKeyType="done"
        onSubmitEditing={onSaveTitle}
      />
      {title.trim() !== video.title ? (
        <Button title="Başlığı Kaydet" onPress={onSaveTitle} loading={saveTitle.isPending} />
      ) : null}

      <View style={styles.statusRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.label}>Durum</Text>
          <Text style={styles.meta}>
            {active ? "Çalışanlar bu videoyu görüyor." : "Pasif: çalışanlara görünmüyor, ilerlemeleri korunuyor."}
          </Text>
        </View>
        <Switch
          value={active}
          disabled={status.isPending}
          onValueChange={(v) => status.mutate(v)}
          trackColor={{ true: colors.success, false: colors.border }}
          accessibilityLabel={active ? "Videoyu pasife al" : "Videoyu aktif yap"}
        />
      </View>
      <Text style={styles.meta}>Süre: {formatDuration(video.durationSeconds)}</Text>

      <Completions detail={detail} />

      <View style={{ marginTop: spacing.lg }}>
        <Button title="Videoyu Sil" variant="danger" onPress={() => void onDelete()} loading={remove.isPending} />
      </View>
    </ScrollView>
  );
}

function Completions({ detail }: { detail: AdminVideoDetail }) {
  return (
    <View style={{ gap: spacing.md, marginTop: spacing.md }}>
      <Text style={styles.section}>Tamamlayanlar ({detail.totalCompleted})</Text>
      {detail.companies.length === 0 ? <Text style={styles.meta}>Henüz bu eğitimi tamamlayan yok.</Text> : null}
      {detail.companies.map(({ company, employees }) => (
        <View key={company.id} style={styles.companyCard}>
          <View style={styles.companyHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.companyName}>{company.name}</Text>
              <Text style={styles.meta}>{company.code}</Text>
            </View>
            <Badge label={`${employees.length} kişi`} kind="info" />
          </View>
          {employees.map((e) => (
            <EmployeeRow key={e.id} employee={e} />
          ))}
        </View>
      ))}
    </View>
  );
}

function EmployeeRow({ employee: e }: { employee: VideoCompletion }) {
  return (
    <View style={styles.employee}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.employeeName}>
          {e.firstName} {e.lastName}
          {e.status === "PASSIVE" ? <Text style={styles.meta}> (pasif)</Text> : null}
        </Text>
        <Text style={styles.meta}>Tamamlama: {formatDate(e.completedAt)}</Text>
      </View>
      {e.certificate ? <Badge label={e.certificate.certificateNumber} kind="success" /> : <Badge label="Sertifika bekliyor" kind="warning" />}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  coverWrap: { borderRadius: radius.lg, overflow: "hidden" },
  cover: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.border },
  coverEmpty: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  coverButton: {
    position: "absolute",
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    minWidth: 44,
    minHeight: 36,
    justifyContent: "center",
  },
  coverButtonText: { color: colors.white, fontSize: font.sm, fontWeight: "600" },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  label: { fontSize: font.md, fontWeight: "600", color: colors.text },
  meta: { fontSize: font.sm, color: colors.textMuted, fontWeight: "400" },
  section: { fontSize: font.lg, fontWeight: "700", color: colors.primary },
  companyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  companyHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  companyName: { fontSize: font.md, fontWeight: "700", color: colors.text },
  employee: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  employeeName: { fontSize: font.md, color: colors.text, fontWeight: "500" },
});
