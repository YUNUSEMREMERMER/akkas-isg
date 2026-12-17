import { useCallback, useState } from "react";

/**
 * Aşağı çekerek yenileme durumu. Dönen nesne RefreshControl'e verilir: <RefreshControl {...pull} />
 *
 * Yenileme göstergesi yalnızca kullanıcı aşağı çektiğinde döner; arka planda yapılan yenilemeler
 * (ekrana dönüş, sekme değiştirme, veri güncellemesi) göstergeyi açmaz. iOS'ta gösterge ekran
 * görünmezken açılıp kapanırsa liste üstte boşlukla takılı kalıyordu.
 */
export function usePullRefresh(refetch: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);
  return { refreshing, onRefresh };
}
