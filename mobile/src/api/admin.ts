import { Platform } from "react-native";
import { File as ExpoFile } from "expo-file-system";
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
}

export interface VideoCompletion {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  status: UserStatus;
  completedAt: string;
  certificate: { id: string; certificateNumber: string; issuedAt: string } | null;
}

export interface AdminVideoDetail {
  video: AdminVideo;
  totalCompleted: number;
  companies: { company: Company; employees: VideoCompletion[] }[];
}

/** Galeriden seçilen görsel (expo-image-picker sonucu). */
export interface PickedImage {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
  /** Yalnızca web'de dolu */
  file?: File | null;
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

  getVideo: (id: string) => request<AdminVideoDetail>(`/admin/videos/${id}`),

  updateVideo: (id: string, data: { title: string }) =>
    request<{ video: AdminVideo }>(`/admin/videos/${id}`, { method: "PATCH", body: data }),

  uploadCover: (id: string, image: PickedImage) => {
    const form = new FormData();
    if (Platform.OS === "web" && image.file) {
      form.append("cover", image.file);
    } else {
      // Expo'nun fetch'i dosya parçası olarak Blob arayüzünü uygulayan nesne bekler;
      // React Native'in { uri, name, type } biçimini desteklemez.
      form.append("cover", new ExpoFile(image.uri) as unknown as Blob, image.fileName ?? "kapak.jpg");
    }
    return request<{ video: AdminVideo }>(`/admin/videos/${id}/cover`, { method: "PUT", body: form });
  },

  removeCover: (id: string) => request<{ video: AdminVideo }>(`/admin/videos/${id}/cover`, { method: "DELETE" }),
};
