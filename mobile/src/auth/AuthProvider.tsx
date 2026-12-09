import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authApi } from "@/api/auth";
import { ApiError, setSessionExpiredHandler } from "@/api/client";
import { tokenStore } from "@/api/tokenStore";
import type { AuthResult, User } from "@/api/types";

type Status = "loading" | "signedOut" | "signedIn" | "offline";

interface AuthContextValue {
  status: Status;
  user: User | null;
  signIn(username: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Şifre değiştirme gibi yeni anahtar döndüren işlemlerden sonra oturumu günceller. */
  applyAuthResult(result: AuthResult): Promise<void>;
  /** Açılışta sunucuya ulaşılamadıysa tekrar dener. */
  retry(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<User | null>(null);

  const reset = useCallback(() => {
    setUser(null);
    setStatus("signedOut");
    queryClient.clear();
  }, [queryClient]);

  const restore = useCallback(async () => {
    setStatus("loading");
    const tokens = await tokenStore.load();
    if (!tokens) return reset();
    try {
      const { user: me } = await authApi.me();
      setUser(me);
      setStatus("signedIn");
    } catch (err) {
      if (err instanceof ApiError && err.code === "NETWORK_ERROR") {
        setStatus("offline");
      } else {
        await tokenStore.clear();
        reset();
      }
    }
  }, [reset]);

  useEffect(() => {
    setSessionExpiredHandler(reset);
    void restore();
  }, [reset, restore]);

  const applyAuthResult = useCallback(async (result: AuthResult) => {
    await tokenStore.save({ accessToken: result.accessToken, refreshToken: result.refreshToken });
    setUser(result.user);
    setStatus("signedIn");
  }, []);

  const signIn = useCallback(
    async (username: string, password: string) => {
      const result = await authApi.login(username, password);
      queryClient.clear();
      await applyAuthResult(result);
    },
    [applyAuthResult, queryClient],
  );

  const signOut = useCallback(async () => {
    const tokens = tokenStore.get();
    // Sunucuya ulaşılamasa da cihazdaki oturum kapatılır
    if (tokens) await authApi.logout(tokens.refreshToken).catch(() => {});
    await tokenStore.clear();
    reset();
  }, [reset]);

  const value = useMemo(
    () => ({ status, user, signIn, signOut, applyAuthResult, retry: () => void restore() }),
    [status, user, signIn, signOut, applyAuthResult, restore],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth, AuthProvider içinde kullanılmalı");
  return ctx;
}
