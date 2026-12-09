import type { z } from "zod";
import type { Prisma } from "../../generated/prisma/client.js";
import { Role, UserStatus } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import { generateTemporaryPassword, hashPassword } from "../../lib/password.js";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
import type { Page } from "../../lib/validation.js";
import { revokeAllSessions } from "../auth/service.js";
import { assertUsernameAvailable, mapUniqueViolation, resetPasswordFor, searchFilter, userListSelect } from "../users/common.js";
import type { createManagerSchema, listManagersSchema } from "./schemas.js";

const managerSelect = {
  ...userListSelect,
  mustChangePassword: true,
  company: { select: { id: true, code: true, name: true } },
} satisfies Prisma.UserSelect;

export type ManagerView = Prisma.UserGetPayload<{ select: typeof managerSelect }>;

const managerWhere = (id: string): Prisma.UserWhereInput => ({ id, role: Role.COMPANY_MANAGER });

/**
 * Firmayı satır kilidiyle kilitler; böylece aynı firmaya eşzamanlı iki yetkili
 * eklenmesi veya aktifleştirilmesi "tek aktif yetkili" kuralını bozamaz.
 */
async function lockCompany(tx: Prisma.TransactionClient, companyId: string) {
  await tx.$queryRaw`SELECT id FROM companies WHERE id = ${companyId}::uuid FOR UPDATE`;
}

async function assertNoActiveManager(tx: Prisma.TransactionClient, companyId: string, exceptUserId?: string) {
  const active = await tx.user.findFirst({
    where: {
      companyId,
      role: Role.COMPANY_MANAGER,
      status: UserStatus.ACTIVE,
      ...(exceptUserId && { id: { not: exceptUserId } }),
    },
    select: { id: true },
  });
  if (active) {
    throw new ConflictError(
      "COMPANY_HAS_MANAGER",
      "Bu firmanın aktif bir yetkilisi var. Yeni yetkili için önce mevcut yetkiliyi pasife alın.",
    );
  }
}

/**
 * Firma yetkilisi oluşturur. Firma kodu sistemde yoksa firma kaydı girilen unvanla açılır;
 * varsa (ör. yetkili değişiminde) firmanın unvanı girilen unvanla güncellenir.
 * Daha önce verilmiş sertifikalardaki unvan değişmez.
 * Yetkili ilk girişte şifresini değiştirmek zorundadır.
 */
export async function createManager(input: z.infer<typeof createManagerSchema>) {
  const plainPassword = input.password ?? generateTemporaryPassword();
  const passwordHash = await hashPassword(plainPassword);

  await assertUsernameAvailable(input.username);

  const manager = await prisma
    .$transaction(async (tx) => {
      // Eşzamanlı isteklerde unique hatası olmasın diye firma "yoksa ekle" şeklinde açılır
      await tx.$executeRaw`
        INSERT INTO companies (id, code, name, "updatedAt")
        VALUES (gen_random_uuid(), ${input.companyCode}, ${input.companyName}, now())
        ON CONFLICT (code) DO NOTHING`;
      const company = await tx.company.findUniqueOrThrow({ where: { code: input.companyCode } });
      await lockCompany(tx, company.id);
      await assertNoActiveManager(tx, company.id);
      if (company.name !== input.companyName) {
        await tx.company.update({ where: { id: company.id }, data: { name: input.companyName } });
      }

      return tx.user.create({
        data: {
          role: Role.COMPANY_MANAGER,
          companyId: company.id,
          username: input.username,
          firstName: input.firstName,
          lastName: input.lastName,
          passwordHash,
          status: UserStatus.ACTIVE,
          mustChangePassword: true,
        },
        select: managerSelect,
      });
    })
    .catch(mapUniqueViolation);

  // Şifreyi admin girdiyse geri gönderilmez; sistem ürettiyse yalnızca bu yanıtta bir kez döner
  return { manager, ...(!input.password && { temporaryPassword: plainPassword }) };
}

export async function listManagers(query: z.infer<typeof listManagersSchema>): Promise<Page<ManagerView>> {
  const where: Prisma.UserWhereInput = {
    role: Role.COMPANY_MANAGER,
    ...(query.status && { status: query.status }),
    ...(query.search && {
      OR: [
        ...(searchFilter(query.search).OR ?? []),
        { company: { code: { contains: query.search, mode: "insensitive" } } },
        { company: { name: { contains: query.search, mode: "insensitive" } } },
      ],
    }),
  };
  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: managerSelect,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.user.count({ where }),
  ]);
  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function getManager(id: string): Promise<ManagerView> {
  const manager = await prisma.user.findFirst({ where: managerWhere(id), select: managerSelect });
  if (!manager) throw new NotFoundError("Firma yetkilisi bulunamadı.");
  return manager;
}

export async function resetManagerPassword(id: string, password: string | undefined) {
  await getManager(id);
  return resetPasswordFor(id, password);
}

/**
 * Yetkiliyi pasife alır veya yeniden aktifleştirir. Pasife alınan yetkilinin oturumları kapanır;
 * firma ve çalışan verileri korunur. Aktifleştirme, firmada başka aktif yetkili yoksa yapılabilir.
 */
export async function setManagerStatus(id: string, status: "ACTIVE" | "PASSIVE"): Promise<ManagerView> {
  const current = await getManager(id);
  if (current.status === status) return current;

  return prisma.$transaction(async (tx) => {
    if (status === UserStatus.ACTIVE) {
      await lockCompany(tx, current.company!.id);
      await assertNoActiveManager(tx, current.company!.id, id);
    } else {
      await revokeAllSessions(id, tx);
    }
    return tx.user.update({
      where: { id },
      data: { status, passivatedAt: status === UserStatus.PASSIVE ? new Date() : null },
      select: managerSelect,
    });
  });
}
