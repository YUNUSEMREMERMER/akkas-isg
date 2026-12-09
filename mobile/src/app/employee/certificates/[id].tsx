import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { myApi } from "@/api/my";
import { CertificateView } from "@/components/CertificateView";
import { ErrorState, Loading } from "@/components/list";

export default function MyCertificateScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery({ queryKey: ["my", "certificate", id], queryFn: () => myApi.certificate(id), staleTime: 0 });
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return <CertificateView certificate={query.data.certificate} />;
}
