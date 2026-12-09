import { request } from "./client";
import type { Company, Page, UserStatus } from "./types";

export interface Manager {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  status: UserStatus;
  mustChangePassword: boolean;
  createdAt: string;
  approvedAt: string | null;
  passivatedAt: string | null;
  lastLoginAt: string | null;
  company: Company;
}

export type VideoStatus = "ACTIVE" | "PASSIVE";

export interface AdminVideo {
  id: string;
  title: string;
  description: string | null;
  durationSeconds: number;
  status: VideoStatus;
  sortOrder: number;
  createdAt: string;
  coverUrl: string | null;
  completedCount: number;
}

export interface ManagerInput {
  companyCode: string;
  companyName: string;
  username: string;
  firstName: string;
  lastName: string;
  password?: string;
}

export interface ListQuery {
  page: number;
  pageSize?: number;
  search?: string;
  status?: string;
}

export const adminApi = {
  listManagers: (q: ListQuery) => request<Page<Manager>>("/admin/managers", { query: { pageSize: 20, ...q } }),

  getManager: (id: string) => request<{ manager: Manager }>(`/admin/managers/${id}`),

  createManager: (input: ManagerInput) =>
    request<{ manager: Manager; temporaryPassword?: string }>("/admin/managers", { method: "POST", body: input }),

  resetManagerPassword: (id: string, password?: string) =>
    request<{ temporaryPassword?: string }>(`/admin/managers/${id}/reset-password`, {
      method: "POST",
      body: password ? { password } : {},
    }),

  setManagerStatus: (id: string, status: "ACTIVE" | "PASSIVE") =>
    request<{ manager: Manager }>(`/admin/managers/${id}/status`, { method: "PATCH", body: { status } }),

  listVideos: (q: ListQuery) => request<Page<AdminVideo>>("/admin/videos", { query: { pageSize: 20, ...q } }),

  setVideoStatus: (id: string, status: VideoStatus) =>
    request<{ video: AdminVideo }>(`/admin/videos/${id}/status`, { method: "PATCH", body: { status } }),

  deleteVideo: (id: string) => request<void>(`/admin/videos/${id}`, { method: "DELETE" }),
};
