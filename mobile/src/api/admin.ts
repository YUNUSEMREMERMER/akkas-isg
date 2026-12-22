import { Platform } from "react-native";
import { File as ExpoFile } from "expo-file-system";
import { request } from "./client";
import type { Company, ManagerName, Page, UserStatus } from "./types";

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

export type TrainingStatus = "ACTIVE" | "PASSIVE";

export interface AdminTraining {
  id: string;
  title: string;
  description: string | null;
  status: TrainingStatus;
  sortOrder: number;
  createdAt: string;
  coverUrl: string | null;
  videoCount: number;
  durationSeconds: number;
}

export interface AdminTrainingListItem extends AdminTraining {
  completedCount: number;
  /** Eğitimin atandığı firma sayısı; 0 ise hiçbir firma görmez */
  companyCount: number;
}

/** Eğitimin firmaları ekranındaki satır */
export interface TrainingCompanyAssignment extends Company {
  manager: ManagerName | null;
  assigned: boolean;
  assignedAt: string | null;
}

/** Firmanın eğitimleri ekranındaki satır */
export interface CompanyTrainingAssignment {
  id: string;
  title: string;
  status: TrainingStatus;
  videoCount: number;
  assigned: boolean;
  assignedAt: string | null;
}

export interface AdminVideo {
  id: string;
  title: string;
  durationSeconds: number;
  position: number;
}

export interface TrainingCompletion {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  status: UserStatus;
  completedAt: string;
  certificate: { id: string; certificateNumber: string; issuedAt: string } | null;
}

export interface AdminTrainingDetail {
  training: AdminTraining;
  videos: AdminVideo[];
  totalCompleted: number;
  companies: { company: Company; employees: TrainingCompletion[] }[];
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

  listTrainings: (q: ListQuery) =>
    request<Page<AdminTrainingListItem>>("/admin/trainings", { query: { pageSize: 20, ...q } }),

  setTrainingStatus: (id: string, status: TrainingStatus) =>
    request<{ training: AdminTraining }>(`/admin/trainings/${id}/status`, { method: "PATCH", body: { status } }),

  deleteTraining: (id: string) => request<void>(`/admin/trainings/${id}`, { method: "DELETE" }),

  getTraining: (id: string) => request<AdminTrainingDetail>(`/admin/trainings/${id}`),

  updateTraining: (id: string, data: { title?: string; description?: string | null }) =>
    request<{ training: AdminTraining }>(`/admin/trainings/${id}`, { method: "PATCH", body: data }),

  reorderVideos: (id: string, videoIds: string[]) =>
    request<{ videos: AdminVideo[] }>(`/admin/trainings/${id}/video-order`, { method: "PUT", body: { videoIds } }),

  updateVideo: (id: string, data: { title: string }) =>
    request<{ video: AdminVideo }>(`/admin/videos/${id}`, { method: "PATCH", body: data }),

  deleteVideo: (id: string) => request<void>(`/admin/videos/${id}`, { method: "DELETE" }),

  uploadCover: (id: string, image: PickedImage) => {
    const form = new FormData();
    if (Platform.OS === "web" && image.file) {
      form.append("cover", image.file);
    } else {
      // Expo'nun fetch'i dosya parçası olarak Blob arayüzünü uygulayan nesne bekler;
      // React Native'in { uri, name, type } biçimini desteklemez.
      form.append("cover", new ExpoFile(image.uri) as unknown as Blob, image.fileName ?? "kapak.jpg");
    }
    return request<{ training: AdminTraining }>(`/admin/trainings/${id}/cover`, { method: "PUT", body: form });
  },

  getTrainingCompanies: (id: string) =>
    request<{ items: TrainingCompanyAssignment[] }>(`/admin/trainings/${id}/companies`),

  setTrainingCompanies: (id: string, companyIds: string[]) =>
    request<{ items: TrainingCompanyAssignment[] }>(`/admin/trainings/${id}/companies`, { method: "PUT", body: { companyIds } }),

  getCompanyTrainings: (companyId: string) =>
    request<{ items: CompanyTrainingAssignment[] }>(`/admin/companies/${companyId}/trainings`),

  setCompanyTrainings: (companyId: string, trainingIds: string[]) =>
    request<{ items: CompanyTrainingAssignment[] }>(`/admin/companies/${companyId}/trainings`, { method: "PUT", body: { trainingIds } }),

  removeCover: (id: string) => request<{ training: AdminTraining }>(`/admin/trainings/${id}/cover`, { method: "DELETE" }),
};
