/**
 * Yeni admin hesabı oluşturur.
 * Kullanım:
 *   npm run create-admin -- <kullanıcıAdı> <ad> <soyad>
 * Şifre güvenlik için komut satırından değil ADMIN_PASSWORD ortam değişkeninden okunur:
 *   ADMIN_PASSWORD='GüçlüŞifre1' npm run create-admin -- mehmet Mehmet Akkaş
 */
import { createAdmin } from "../src/lib/admin.js";
import { prisma } from "../src/lib/prisma.js";

async function main() {
  const [username, firstName, lastName] = process.argv.slice(2);
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !firstName || !lastName || !password) {
    console.error(
      "Kullanım: ADMIN_PASSWORD='Şifre123' npm run create-admin -- <kullanıcıAdı> <ad> <soyad>",
    );
    process.exitCode = 1;
    return;
  }
  const result = await createAdmin({ username, password, firstName, lastName });
  console.log(
    result.created
      ? `Admin hesabı oluşturuldu: ${result.username}`
      : `Bu kullanıcı adı zaten kullanılıyor: ${result.username}`,
  );
  if (!result.created) process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
