import { useEffect, useState } from "react";

/** Arama kutusu için: kullanıcı yazmayı bırakınca (varsayılan 350 ms) değeri döner. */
export function useDebounced<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
