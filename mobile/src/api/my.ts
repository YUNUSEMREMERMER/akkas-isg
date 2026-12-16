import { request } from "./client";
import type { Certificate, CertificateRef, Progress, TrainingProgress, TrainingVideo } from "./company";

export interface MyTraining {
  id: string;
  title: string;
  description: string | null;
  durationSeconds: number;
  status: "ACTIVE";
  sortOrder: number;
  createdAt: string;
  coverUrl: string | null;
  progress: TrainingProgress;
  /** Tamamlanmış eğitimde null ise sertifika yöneticinin oluşturmasını bekliyor */
  certificate: CertificateRef | null;
}

export interface MyTrainingVideo extends TrainingVideo {
  /** Önceki videolar tamamlanmadan açılmaz */
  locked: boolean;
}

export interface MyVideoDetail extends MyTrainingVideo {
  /** Süreli, imzalı izleme bağlantısı */
  streamUrl: string;
  training: { id: string; title: string; videoCount: number; progress: TrainingProgress };
  /** Eğitim içindeki sırası (0 = ilk) */
  index: number;
  nextVideoId: string | null;
}

export interface ProgressResult {
  progress: Progress;
  /** Bu bildirimle (veya daha önce) eğitim tamamlandıysa tamamlanma zamanı */
  trainingCompletedAt: string | null;
}

export const myApi = {
  trainings: () => request<{ items: MyTraining[] }>("/my/trainings"),

  training: (id: string) => request<{ training: MyTraining; videos: MyTrainingVideo[] }>(`/my/trainings/${id}`),

  video: (id: string) => request<{ video: MyVideoDetail }>(`/my/videos/${id}`),

  /** İzleme ilerlemesi bildirimi; sunucu doğrulanmış ilerlemeyi döner. */
  progress: (id: string, positionSeconds: number) =>
    request<ProgressResult>(`/my/videos/${id}/progress`, { method: "POST", body: { positionSeconds } }),

  certificates: () => request<{ items: Certificate[] }>("/my/certificates"),

  certificate: (id: string) => request<{ certificate: Certificate }>(`/my/certificates/${id}`),
};
