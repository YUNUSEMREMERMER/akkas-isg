import { prisma } from "./prisma.js";
import { hashPassword, passwordSchema } from "./password.js";
import { usernameSchema } from "./username.js";
import { Role, UserStatus } from "../generated/prisma/enums.js";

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
