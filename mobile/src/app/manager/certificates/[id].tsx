import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { companyApi } from "@/api/company";
import { CertificateView } from "@/components/CertificateView";
import { ErrorState, Loading } from "@/components/list";

export default function ManagerCertificateScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // PDF bağlantısı süreli olduğu için her açılışta güncel bağlantı alınır
  const query = useQuery({
    queryKey: ["company", "certificate", id],
    queryFn: () => companyApi.getCertificate(id),
    staleTime: 0,
  });
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return <CertificateView certificate={query.data.certificate} />;
}
