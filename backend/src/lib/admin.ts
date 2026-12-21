import { prisma } from "./prisma.js";
import { hashPassword, passwordSchema } from "./password.js";
import { usernameSchema } from "./username.js";
import { Role, UserStatus } from "../generated/prisma/enums.js";
import { resetPasswordFor } from "../modules/users/common.js";

export interface AdminInput {
  username: string;
  password: string;
  firstName: string;
  lastName: string;
}

/**
 * Admin hesapları uygulama içinden açılmaz; bu fonksiyon seed ve
 * `npm run create-admin` komutu tarafından kullanılır.
 * Kullanıcı adı zaten varsa hiçbir şey değiştirmez.
 */
export async function createAdmin(input: AdminInput): Promise<{ created: boolean; username: string }> {
  const username = usernameSchema.parse(input.username);
  passwordSchema.parse(input.password);

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) return { created: false, username };

  await prisma.user.create({
    data: {
      role: Role.ADMIN,
      username,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      passwordHash: await hashPassword(input.password),
      status: UserStatus.ACTIVE,
    },
  });
  return { created: true, username };
}

/**
 * Unutulan admin şifresini sıfırlar; `npm run reset-admin-password` komutu kullanır.
 * Şifre verilmezse geçici şifre üretilir ve yalnızca bu dönüşte bir kez verilir.
 * Admin ilk girişte şifresini değiştirmek zorunda kalır, açık oturumları kapanır.
 * Yalnızca admin hesaplarında çalışır; yetkili ve çalışan şifreleri uygulamadan sıfırlanır.
 */
export async function resetAdminPassword(
  usernameInput: string,
  password?: string,
): Promise<{ found: boolean; temporaryPassword?: string }> {
  const username = usernameSchema.parse(usernameInput);
  if (password !== undefined) passwordSchema.parse(password);

  const user = await prisma.user.findUnique({ where: { username }, select: { id: true, role: true } });
  if (!user || user.role !== Role.ADMIN) return { found: false };

  return { found: true, ...(await resetPasswordFor(user.id, password)) };
}
