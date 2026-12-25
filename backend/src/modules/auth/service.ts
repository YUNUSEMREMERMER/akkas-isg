import { prisma } from "../../lib/prisma.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { normalizeUsername } from "../../lib/username.js";
import { generateRefreshToken, hashRefreshToken, signAccessToken } from "../../lib/tokens.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from "../../lib/errors.js";
import { Role, UserStatus } from "../../generated/prisma/enums.js";
import type { Prisma } from "../../generated/prisma/client.js";

// Kullanıcı bulunamadığında da bcrypt karşılaştırması yapılır; böylece yanıt süresinden
// kullanıcı adının var olup olmadığı anlaşılamaz.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("dummy-password-1"));

/** Firmanın aktif yetkilisi (firmada en fazla bir tane olur): çalışan, yetkilisinin adını görür. */
const managerSelect = {
  where: { role: Role.COMPANY_MANAGER, status: UserStatus.ACTIVE },
  select: { firstName: true, lastName: true },
  take: 1,
} satisfies Prisma.Company$usersArgs;

const userSelect = {
  id: true,
  role: true,
  username: true,
  firstName: true,
  lastName: true,
  status: true,
  mustChangePassword: true,
  company: { select: { id: true, code: true, name: true, users: managerSelect } },
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof userSelect }>;

/** company.users yerine company.manager: { firstName, lastName } | null */
function presentUser({ company, ...user }: UserRow) {
  if (!company) return { ...user, company: null };
  const { users, ...rest } = company;
  return { ...user, company: { ...rest, manager: users[0] ?? null } };
}

type UserView = ReturnType<typeof presentUser>;

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: UserView;
}

async function issueTokens(
  row: UserRow,
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<AuthResult> {
  const user = presentUser(row);
  const refresh = generateRefreshToken();
  await db.refreshToken.create({
    data: { userId: user.id, tokenHash: refresh.tokenHash, expiresAt: refresh.expiresAt },
  });
  return {
    accessToken: signAccessToken({ sub: user.id, role: user.role }),
    refreshToken: refresh.token,
    user,
  };
}

function assertCanSignIn(status: UserStatus, manager: { firstName: string; lastName: string } | null = null) {
  if (status === UserStatus.PENDING) {
    // Onay bekleme ekranı, onayı bekleyen yetkilinin adını gösterir
    throw new AppError(403, "ACCOUNT_PENDING", "Hesabınız firma yetkilisinin onayını bekliyor.", { manager });
  }
  if (status === UserStatus.PASSIVE) {
    throw new ForbiddenError("ACCOUNT_PASSIVE", "Hesabınız pasif durumda. Yöneticinize başvurun.");
  }
}

export async function login(username: string, password: string): Promise<AuthResult> {
  const found = await prisma.user.findUnique({
    where: { username: normalizeUsername(username) },
    select: { ...userSelect, passwordHash: true },
  });

  const ok = await verifyPassword(password, found?.passwordHash ?? (await getDummyHash()));
  if (!found || !ok) {
    throw new UnauthorizedError("INVALID_CREDENTIALS", "Kullanıcı adı veya şifre hatalı.");
  }
  // Hesap durumu yalnızca şifre doğruysa söylenir
  assertCanSignIn(found.status, found.company?.users[0] ?? null);

  const { passwordHash: _omit, ...user } = found;
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  return issueTokens(user);
}

/**
 * Yenileme anahtarını döndürür (rotation): eski anahtar iptal edilir, yenisi verilir.
 * İptal edilmiş bir anahtar tekrar kullanılırsa çalınmış olabileceği varsayılır ve
 * kullanıcının tüm oturumları kapatılır.
 */
export async function refresh(refreshToken: string): Promise<AuthResult> {
  const tokenHash = hashRefreshToken(refreshToken);
  const invalid = new UnauthorizedError("REFRESH_INVALID", "Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.");

  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });
  if (!stored) throw invalid;

  if (stored.revokedAt) {
    await revokeAllSessions(stored.userId);
    throw invalid;
  }
  if (stored.expiresAt <= new Date()) throw invalid;

  return prisma.$transaction(async (tx) => {
    // Aynı anahtarla eşzamanlı iki istekten yalnızca biri başarılı olur
    const revoked = await tx.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count === 0) throw invalid;

    const user = await tx.user.findUnique({ where: { id: stored.userId }, select: userSelect });
    if (!user) throw invalid;
    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedError("ACCOUNT_INACTIVE", "Hesabınız aktif değil. Yöneticinize başvurun.");
    }
    return issueTokens(user, tx);
  });
}

/**
 * Çalışanın kendi kaydı. Firma kodu, sistemde aktif yetkilisi olan bir firmaya ait olmalıdır.
 * Kayıt "onay bekliyor" durumunda açılır; yetkili onaylayana kadar giriş yapılamaz.
 */
export async function registerEmployee(input: {
  companyCode: string;
  username: string;
  firstName: string;
  lastName: string;
  password: string;
}) {
  const company = await prisma.company.findFirst({
    where: {
      code: input.companyCode,
      users: { some: { role: Role.COMPANY_MANAGER, status: UserStatus.ACTIVE } },
    },
    select: { id: true, users: managerSelect },
  });
  if (!company) {
    throw new ValidationError(
      [{ field: "companyCode", message: "Firma kodu bulunamadı. Kodu firma yetkilinizden kontrol edin." }],
      "Firma kodu bulunamadı. Kodu firma yetkilinizden kontrol edin.",
    );
  }

  const exists = await prisma.user.findUnique({ where: { username: input.username }, select: { id: true } });
  if (exists) throw usernameTaken();

  const user = await prisma.user
    .create({
      data: {
        role: Role.EMPLOYEE,
        companyId: company.id,
        username: input.username,
        firstName: input.firstName,
        lastName: input.lastName,
        passwordHash: await hashPassword(input.password),
        status: UserStatus.PENDING,
      },
      select: { username: true, firstName: true, lastName: true, status: true },
    })
    .catch((err: { code?: string }) => {
      throw err.code === "P2002" ? usernameTaken() : err;
    });

  return {
    user,
    manager: company.users[0] ?? null,
    message: "Kaydınız alındı. Firma yetkiliniz onayladıktan sonra giriş yapabilirsiniz.",
  };
}

const usernameTaken = () =>
  new ConflictError("USERNAME_TAKEN", "Bu kullanıcı adı kullanılıyor. Lütfen başka bir kullanıcı adı seçin.");

export async function logout(refreshToken: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashRefreshToken(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllSessions(userId: string, db: Prisma.TransactionClient | typeof prisma = prisma) {
  await db.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function getMe(userId: string): Promise<UserView> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: userSelect });
  if (!user) throw new NotFoundError("Kullanıcı bulunamadı.");
  return presentUser(user);
}

/**
 * Şifre değişince diğer cihazlardaki oturumlar kapatılır, bu cihaza yeni anahtarlar verilir.
 * İlk girişteki zorunlu şifre belirleme de bu işlemle yapılır.
 */
export async function changePassword(userId: string, currentPassword: string, newPassword: string): Promise<AuthResult> {
  const found = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!found) throw new NotFoundError("Kullanıcı bulunamadı.");

  if (!(await verifyPassword(currentPassword, found.passwordHash))) {
    throw new ValidationError([{ field: "currentPassword", message: "Mevcut şifre hatalı." }], "Mevcut şifre hatalı.");
  }

  const passwordHash = await hashPassword(newPassword);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: userId },
      data: { passwordHash, mustChangePassword: false },
      select: userSelect,
    });
    await revokeAllSessions(userId, tx);
    return issueTokens(user, tx);
  });
}

/**
 * Çalışanın kendi hesabını silmesi (App Store kuralı: uygulamada açılan hesap uygulamadan silinebilmeli).
 * Hesap, oturumlar, video ilerlemesi ve tamamlanmalar kalıcı olarak silinir. Verilmiş sertifikalar
 * firmanın İSG eğitim kaydı olarak kalır (ad-soyad sertifikada saklıdır; kullanıcı bağlantısı boşalır).
 * Yetkili ve admin hesaplarını admin açtığı için uygulamadan silinemez.
 */
export async function deleteOwnAccount(userId: string, password: string): Promise<void> {
  const found = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, passwordHash: true } });
  if (!found) throw new NotFoundError("Kullanıcı bulunamadı.");
  if (found.role !== Role.EMPLOYEE) {
    throw new ForbiddenError(
      "ACCOUNT_DELETE_NOT_ALLOWED",
      "Yetkili ve yönetici hesapları uygulamadan silinemez. Hesabınızın silinmesi için bizimle iletişime geçin.",
    );
  }
  if (!(await verifyPassword(password, found.passwordHash))) {
    throw new ValidationError([{ field: "password", message: "Şifre hatalı." }], "Şifre hatalı.");
  }
  await prisma.$transaction([
    prisma.refreshToken.deleteMany({ where: { userId } }),
    prisma.videoProgress.deleteMany({ where: { userId } }),
    prisma.trainingCompletion.deleteMany({ where: { userId } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);
}
