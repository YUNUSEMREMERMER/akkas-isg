import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type CompanyTrainingAssignment, type TrainingCompanyAssignment } from "@/api/admin";
import { ApiError } from "@/api/client";
import { AssignmentList } from "@/components/AssignmentList";
import { Banner, LinkText } from "@/components/ui";
import { t as translate, useI18n } from "@/i18n";
import { useTheme } from "@/theme";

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
