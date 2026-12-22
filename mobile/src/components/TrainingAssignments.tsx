import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type CompanyTrainingAssignment, type TrainingCompanyAssignment } from "@/api/admin";
import { ApiError } from "@/api/client";
import { AssignmentList } from "@/components/AssignmentList";
import { Banner, LinkText } from "@/components/ui";
import { t as translate, useI18n } from "@/i18n";
import { Badge } from "@/components/list";
import { font, fonts, makeStyles, radius, spacing, useTheme } from "@/theme";

type Message = { kind: "success" | "error"; text: string };
const errorText = (err: unknown) => (err instanceof ApiError ? err.message : translate("common.unexpectedError"));

/**
 * Atama listesini yükler, her değişikliği hemen kaydeder ve sunucunun döndürdüğü listeyi gösterir.
 * Kayıttan sonra admin listeleri (ör. eğitim kartındaki firma sayısı) yenilenir.
 */
function useAssignments<T>(key: unknown[], load: () => Promise<{ items: T[] }>, save: (ids: string[]) => Promise<{ items: T[] }>) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<Message>();
  const query = useQuery({ queryKey: key, queryFn: load, staleTime: 0 });
  const mutation = useMutation({
    mutationFn: save,
    onMutate: () => setMessage(undefined),
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
      setMessage({ kind: "success", text: t("assign.saved") });
      void queryClient.invalidateQueries({ queryKey: ["admin"], predicate: (q) => q.queryKey[1] !== key[1] });
    },
    onError: (err) => setMessage({ kind: "error", text: errorText(err) }),
  });
  return { query, mutation, message };
}

function Pending({ error, onRetry }: { error: unknown; onRetry(): void }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  if (!error) return <ActivityIndicator color={colors.tint} style={{ marginTop: 16 }} />;
  return (
    <View style={{ gap: 8, marginTop: 16 }}>
      <Banner>{errorText(error)}</Banner>
      <LinkText onPress={onRetry}>{t("common.retry")}</LinkText>
    </View>
  );
}

/** Eğitim detayı → Firmalar: eğitimi hangi firmalar görür? */
export function TrainingCompaniesSection({ trainingId }: { trainingId: string }) {
  const { t } = useI18n();
  const { query, mutation, message } = useAssignments<TrainingCompanyAssignment>(
    ["admin", "training-companies", trainingId],
    () => adminApi.getTrainingCompanies(trainingId),
    (ids) => adminApi.setTrainingCompanies(trainingId, ids),
  );
  if (!query.data) return <Pending error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <AssignmentList
      title={t("assign.companiesTitle")}
      hint={t("assign.companiesHint")}
      emptyText={t("assign.noCompanies")}
      noneAssignedText={t("assign.noCompanyAssigned")}
      items={query.data.items.map((c) => ({
        id: c.id,
        title: c.name,
        subtitle: c.manager ? `${c.code} · ${c.manager.firstName} ${c.manager.lastName}` : c.code,
        assigned: c.assigned,
      }))}
      saving={mutation.isPending}
      message={message}
      onChange={(ids) => mutation.mutate(ids)}
    />
  );
}

/** Yetkili detayı → Eğitimler: firma hangi eğitimleri görür? */
export function CompanyTrainingsSection({ companyId }: { companyId: string }) {
  const { t } = useI18n();
  const { query, mutation, message } = useAssignments<CompanyTrainingAssignment>(
    ["admin", "company-trainings", companyId],
    () => adminApi.getCompanyTrainings(companyId),
    (ids) => adminApi.setCompanyTrainings(companyId, ids),
  );
  if (!query.data) return <Pending error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <AssignmentList
      title={t("assign.trainingsTitle")}
      hint={t("assign.trainingsHint")}
      emptyText={t("assign.noTrainings")}
      noneAssignedText={t("assign.noTrainingAssigned")}
      items={query.data.items.map((tr) => ({
        id: tr.id,
        title: tr.title,
        subtitle: t("common.videoCount", { count: tr.videoCount }),
        badge: tr.status === "PASSIVE" ? t("common.passive") : undefined,
        assigned: tr.assigned,
      }))}
      saving={mutation.isPending}
      message={message}
      onChange={(ids) => mutation.mutate(ids)}
    />
  );
}

/**
 * Eğitim detayındaki "Firmalar" özet satırı: kaç firmanın seçili olduğu; dokununca firma listesi
 * ayrı ekranda açılır (firma sayısı artınca eğitim detayı uzamasın diye).
 */
export function TrainingCompaniesSummary({ trainingId }: { trainingId: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const query = useQuery({
    queryKey: ["admin", "training-companies", trainingId],
    queryFn: () => adminApi.getTrainingCompanies(trainingId),
    staleTime: 0,
  });
  const items = query.data?.items;
  const assigned = items?.filter((c) => c.assigned).length ?? 0;
  return (
    <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
      <Text style={styles.section}>{t("assign.companiesTitle")}</Text>
      <Pressable
        onPress={() => router.push({ pathname: "/admin/trainings/companies", params: { id: trainingId } })}
        style={({ pressed }) => [styles.summary, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        accessibilityLabel={t("assign.manageCompaniesA11y")}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.summaryTitle}>{t("assign.manageCompanies")}</Text>
          <Text style={styles.meta}>{t("assign.companiesHint")}</Text>
        </View>
        {!items ? (
          <ActivityIndicator color={colors.tint} />
        ) : assigned === 0 ? (
          <Badge label={t("admin.notAssigned")} kind="warning" />
        ) : (
          <Badge label={t("assign.count", { assigned, total: items.length })} kind="info" />
        )}
        <Ionicons name="chevron-forward" size={18} color={colors.tint} />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  section: { fontSize: font.lg, fontFamily: fonts.extrabold, color: colors.text },
  meta: { fontSize: font.sm, color: colors.textMuted, fontFamily: fonts.regular },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  summaryTitle: { fontSize: font.md, fontFamily: fonts.semibold, color: colors.text },
}));
