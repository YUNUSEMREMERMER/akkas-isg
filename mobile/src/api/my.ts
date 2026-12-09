import { request } from "./client";
import type { Certificate, CertificateRef, Progress } from "./company";

export interface MyVideo {
  id: string;
  title: string;
  description: string | null;
  durationSeconds: number;
  status: "ACTIVE";
  sortOrder: number;
  createdAt: string;
  coverUrl: string | null;
  progress: Progress;
  /** Tamamlanmış eğitimde null ise sertifika yöneticinin oluşturmasını bekliyor */
  certificate: CertificateRef | null;
}

export interface MyVideoDetail extends MyVideo {
  /** Süreli, imzalı izleme bağlantısı */
  streamUrl: string;
}

export const myApi = {
  videos: () => request<{ items: MyVideo[] }>("/my/videos"),

  video: (id: string) => request<{ video: MyVideoDetail }>(`/my/videos/${id}`),

  /** İzleme ilerlemesi bildirimi; sunucu doğrulanmış ilerlemeyi döner. */
  progress: (id: string, positionSeconds: number) =>
    request<{ progress: Progress }>(`/my/videos/${id}/progress`, { method: "POST", body: { positionSeconds } }),

  certificates: () => request<{ items: Certificate[] }>("/my/certificates"),

  certificate: (id: string) => request<{ certificate: Certificate }>(`/my/certificates/${id}`),
};
