import { request } from "./client";
import type { Page, UserStatus } from "./types";

export interface Employee {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  status: UserStatus;
  createdAt: string;
  approvedAt: string | null;
  passivatedAt: string | null;
  lastLoginAt: string | null;
}

export interface EmployeeSummary {
  active: number;
  pending: number;
  passive: number;
  pendingCertificates: number;
}

export type ProgressStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

export interface Progress {
  status: ProgressStatus;
  percent: number;
  lastPositionSeconds: number;
  maxVerifiedSeconds: number;
  completedAt: string | null;
}

export interface CertificateRef {
  id: string;
  certificateNumber: string;
  issuedAt: string;
}

export interface EmployeeVideoProgress {
  id: string;
  title: string;
  description: string | null;
  durationSeconds: number;
  status: "ACTIVE" | "PASSIVE" | "ARCHIVED";
  progress: Progress;
  certificate: CertificateRef | null;
}

export interface Certificate {
  id: string;
  certificateNumber: string;
  employeeId: string;
  videoId: string;
  issuedAt: string;
  completedAt: string;
  employeeFullName: string;
  companyName: string;
  videoTitle: string;
  videoDurationSeconds: number;
  issuerFullName: string;
  pdfUrl: string | null;
}

export interface PendingCertificate {
  employee: { id: string; firstName: string; lastName: string; username: string; status: string };
  video: { id: string; title: string; status: string; durationSeconds: number };
  completedAt: string;
}

export interface CertificateProblem {
  employeeId: string;
  videoId: string;
  code: string;
  message: string;
}

interface ListQuery {
  page: number;
  pageSize?: number;
  search?: string;
  status?: string;
}

export const companyApi = {
  summary: () => request<EmployeeSummary>("/company/employees/summary"),

  listEmployees: (q: ListQuery) => request<Page<Employee>>("/company/employees", { query: { pageSize: 20, ...q } }),

  employeeProgress: (id: string) =>
    request<{ employee: Employee; videos: EmployeeVideoProgress[] }>(`/company/employees/${id}/progress`),

  approve: (id: string) => request<{ employee: Employee }>(`/company/employees/${id}/approve`, { method: "POST" }),

  reject: (id: string) => request<void>(`/company/employees/${id}/reject`, { method: "POST" }),

  setStatus: (id: string, status: "ACTIVE" | "PASSIVE") =>
    request<{ employee: Employee }>(`/company/employees/${id}/status`, { method: "PATCH", body: { status } }),

  resetPassword: (id: string) =>
    request<{ temporaryPassword?: string }>(`/company/employees/${id}/reset-password`, { method: "POST", body: {} }),

  pendingCertificates: (page: number) =>
    request<Page<PendingCertificate>>("/company/certificates/pending", { query: { page, pageSize: 50 } }),

  createCertificates: (items: { employeeId: string; videoId: string }[]) =>
    request<{ certificates: Certificate[] }>("/company/certificates", { method: "POST", body: { items } }),

  listCertificates: (q: ListQuery & { employeeId?: string }) =>
    request<Page<Certificate>>("/company/certificates", { query: { pageSize: 20, ...q } }),

  getCertificate: (id: string) => request<{ certificate: Certificate }>(`/company/certificates/${id}`),
};
