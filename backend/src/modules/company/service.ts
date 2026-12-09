import type { z } from "zod";
import type { Prisma } from "../../generated/prisma/client.js";
import { Role, UserStatus } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
import type { Page } from "../../lib/validation.js";
import { revokeAllSessions } from "../auth/service.js";
import { resetPasswordFor, searchFilter, userListSelect } from "../users/common.js";
import { countPendingCertificates } from "../certificates/service.js";
import type { listEmployeesSchema } from "./schemas.js";

export type EmployeeView = Prisma.UserGetPayload<{ select: typeof userListSelect }>;

/**
 * Firma izolasyonu: companyId her zaman oturumdaki yetkiliden gelir, istekten alınmaz.
 * Başka firmanın çalışanı "bulunamadı" olarak görünür.
 */
async function findEmployee(companyId: string, id: string): Promise<EmployeeView> {
  const employee = await prisma.user.findFirst({
    where: { id, companyId, role: Role.EMPLOYEE },
    select: userListSelect,
  });
  if (!employee) throw new NotFoundError("Çalışan bulunamadı.");
  return employee;
}

export async function listEmployees(
  companyId: string,
  query: z.infer<typeof listEmployeesSchema>,
): Promise<Page<EmployeeView>> {
  const where: Prisma.UserWhereInput = {
    companyId,
    role: Role.EMPLOYEE,
    ...(query.status && { status: query.status }),
    ...searchFilter(query.search),
  };
  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: userListSelect,
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.user.count({ where }),
  ]);
  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function getEmployee(companyId: string, id: string): Promise<EmployeeView> {
  return findEmployee(companyId, id);
}

/** Ana sayfa sayaçları: çalışanlar durumlarına göre ve sertifika bekleyen eğitimler. */
export async function getEmployeeCounts(companyId: string) {
  const [grouped, pendingCertificates] = await Promise.all([
    prisma.user.groupBy({
      by: ["status"],
      where: { companyId, role: Role.EMPLOYEE },
      _count: { _all: true },
    }),
    countPendingCertificates(companyId),
  ]);
  const count = (s: UserStatus) => grouped.find((g) => g.status === s)?._count._all ?? 0;
  return {
    active: count(UserStatus.ACTIVE),
    pending: count(UserStatus.PENDING),
    passive: count(UserStatus.PASSIVE),
    pendingCertificates,
  };
}

function assertPending(employee: EmployeeView) {
  if (employee.status !== UserStatus.PENDING) {
    throw new ConflictError("NOT_PENDING", "Bu çalışanın onay bekleyen bir kaydı yok.");
  }
}

export async function approveEmployee(companyId: string, managerId: string, id: string): Promise<EmployeeView> {
  assertPending(await findEmployee(companyId, id));
  // Durum koşullu güncellenir; aynı anda onay ve red gelirse yalnızca biri uygulanır
  const updated = await prisma.user.updateMany({
    where: { id, companyId, role: Role.EMPLOYEE, status: UserStatus.PENDING },
    data: { status: UserStatus.ACTIVE, approvedAt: new Date(), approvedById: managerId },
  });
  if (updated.count === 0) throw new ConflictError("NOT_PENDING", "Bu çalışanın onay bekleyen bir kaydı yok.");
  return findEmployee(companyId, id);
}

/** Reddedilen kayıt silinir; kullanıcı adı serbest kalır ve kişi yeniden kayıt olabilir. */
export async function rejectEmployee(companyId: string, id: string): Promise<void> {
  assertPending(await findEmployee(companyId, id));
  const deleted = await prisma.user.deleteMany({
    where: { id, companyId, role: Role.EMPLOYEE, status: UserStatus.PENDING },
  });
  if (deleted.count === 0) throw new ConflictError("NOT_PENDING", "Bu çalışanın onay bekleyen bir kaydı yok.");
}

/**
 * İşten ayrılan çalışanı pasife alır (oturumları kapanır; ilerleme ve sertifikaları korunur)
 * veya pasif çalışanı yeniden aktifleştirir. Onay bekleyen kayıtlar için onay/red kullanılır.
 */
export async function setEmployeeStatus(
  companyId: string,
  id: string,
  status: "ACTIVE" | "PASSIVE",
): Promise<EmployeeView> {
  const employee = await findEmployee(companyId, id);
  if (employee.status === UserStatus.PENDING) {
    throw new ConflictError("EMPLOYEE_PENDING", "Onay bekleyen kayıt için önce onaylayın veya reddedin.");
  }
  if (employee.status === status) return employee;

  return prisma.$transaction(async (tx) => {
    if (status === UserStatus.PASSIVE) await revokeAllSessions(id, tx);
    return tx.user.update({
      where: { id },
      data: { status, passivatedAt: status === UserStatus.PASSIVE ? new Date() : null },
      select: userListSelect,
    });
  });
}

export async function resetEmployeePassword(companyId: string, id: string, password: string | undefined) {
  const employee = await findEmployee(companyId, id);
  if (employee.status === UserStatus.PENDING) {
    throw new ConflictError("EMPLOYEE_PENDING", "Onay bekleyen kaydın şifresi sıfırlanamaz.");
  }
  return resetPasswordFor(id, password);
}
