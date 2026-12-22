import { prisma } from "../src/lib/prisma.js";
import { hashPassword } from "../src/lib/password.js";
import { Role, UserStatus } from "../src/generated/prisma/enums.js";

export async function resetDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "certificates", "certificate_counters", "company_trainings", "training_completions", "video_progresses", "videos", "trainings", "refresh_tokens", "users", "companies" RESTART IDENTITY CASCADE',
  );
}

export async function createCompany(code = "F001", name = "Örnek İnşaat A.Ş.") {
  return prisma.company.create({ data: { code, name } });
}

interface UserOptions {
  role?: Role;
  username?: string;
  password?: string;
  status?: UserStatus;
  mustChangePassword?: boolean;
  companyId?: string | null;
  firstName?: string;
  lastName?: string;
}

export async function createUser(opts: UserOptions = {}) {
  const password = opts.password ?? "Sifre1234";
  const user = await prisma.user.create({
    data: {
      role: opts.role ?? Role.ADMIN,
      username: opts.username ?? "admin",
      firstName: opts.firstName ?? "Test",
      lastName: opts.lastName ?? "Kullanıcı",
      passwordHash: await hashPassword(password),
      status: opts.status ?? UserStatus.ACTIVE,
      mustChangePassword: opts.mustChangePassword ?? false,
      companyId: opts.companyId ?? null,
    },
  });
  return { user, password };
}
