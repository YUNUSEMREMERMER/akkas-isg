import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { generateTemporaryPassword, hashPassword } from "../../lib/password.js";
import { ConflictError } from "../../lib/errors.js";
import { revokeAllSessions } from "../auth/service.js";

type Db = Prisma.TransactionClient | typeof prisma;

/** Liste ve detay ekranlarında kullanılan kullanıcı alanları (şifre hariç). */
export const userListSelect = {
  id: true,
  username: true,
  firstName: true,
  lastName: true,
  status: true,
  createdAt: true,
  approvedAt: true,
  passivatedAt: true,
  lastLoginAt: true,
} satisfies Prisma.UserSelect;

/** Ad, soyad veya kullanıcı adında arama. */
export function searchFilter(search: string | undefined): Prisma.UserWhereInput {
  if (!search) return {};
  return {
    OR: [
      { firstName: { contains: search, mode: "insensitive" } },
      { lastName: { contains: search, mode: "insensitive" } },
      { username: { contains: search, mode: "insensitive" } },
    ],
  };
}

export async function assertUsernameAvailable(username: string, db: Db = prisma) {
  const exists = await db.user.findUnique({ where: { username }, select: { id: true } });
  if (exists) {
    throw new ConflictError("USERNAME_TAKEN", "Bu kullanıcı adı kullanılıyor. Lütfen başka bir kullanıcı adı seçin.");
  }
}

/** Unique ihlali (ör. eşzamanlı iki kayıtta aynı kullanıcı adı) için Türkçe hata. */
export function mapUniqueViolation(err: unknown): never {
  if ((err as { code?: string }).code === "P2002") {
    throw new ConflictError("USERNAME_TAKEN", "Bu kullanıcı adı kullanılıyor. Lütfen başka bir kullanıcı adı seçin.");
  }
  throw err;
}

/**
 * Yöneticinin yaptığı şifre sıfırlama: şifre verilmezse geçici şifre üretilir,
 * kullanıcı ilk girişte değiştirmek zorunda kalır ve tüm oturumları kapanır.
 * Üretilen şifre yalnızca bu yanıtta bir kez döner (yöneticinin girdiği şifre geri gönderilmez);
 * düz metin olarak saklanmaz.
 */
export async function resetPasswordFor(userId: string, password: string | undefined) {
  const plain = password ?? generateTemporaryPassword();
  const passwordHash = await hashPassword(plain);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: true } });
    await revokeAllSessions(userId, tx);
  });
  return password ? {} : { temporaryPassword: plain };
}
