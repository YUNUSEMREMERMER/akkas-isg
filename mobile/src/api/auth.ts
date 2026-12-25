import { request } from "./client";
import type { AuthResult, ManagerName, User } from "./types";

export const authApi = {
  login: (username: string, password: string) =>
    request<AuthResult>("/auth/login", { method: "POST", body: { username, password }, auth: false }),

  register: (input: { companyCode: string; username: string; firstName: string; lastName: string; password: string }) =>
    request<{
      user: Pick<User, "username" | "firstName" | "lastName" | "status">;
      /** Kaydı onaylayacak yetkili */
      manager: ManagerName | null;
      message: string;
    }>("/auth/register", {
      method: "POST",
      body: input,
      auth: false,
    }),

  logout: (refreshToken: string) =>
    request<void>("/auth/logout", { method: "POST", body: { refreshToken }, auth: false }),

  me: () => request<{ user: User }>("/auth/me"),

  /** Çalışanın kendi hesabını kalıcı olarak silmesi */
  deleteAccount: (password: string) => request<void>("/auth/me", { method: "DELETE", body: { password } }),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<AuthResult>("/auth/change-password", { method: "POST", body: { currentPassword, newPassword } }),
};
