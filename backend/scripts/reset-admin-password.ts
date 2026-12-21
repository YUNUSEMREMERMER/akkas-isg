/**
 * Unutulan admin şifresini sıfırlar.
 * Kullanım:
 *   npm run reset-admin-password -- <kullanıcıAdı>
 *     → geçici şifre üretir ve ekrana bir kez yazar
 *   ADMIN_PASSWORD='YeniŞifre1' npm run reset-admin-password -- <kullanıcıAdı>
 *     → verilen şifreyi kurar (komut geçmişine yazılmaması için ortam değişkeninden okunur)
 * Her iki durumda da admin ilk girişte şifresini değiştirmek zorunda kalır ve açık oturumları kapanır.
 */
import { resetAdminPassword } from "../src/lib/admin.js";
import { prisma } from "../src/lib/prisma.js";

async function main() {
  const [username] = process.argv.slice(2);
  if (!username) {
    console.error("Kullanım: npm run reset-admin-password -- <kullanıcıAdı>  (isteğe bağlı: ADMIN_PASSWORD='Şifre123')");
    process.exitCode = 1;
    return;
  }
  const password = process.env.ADMIN_PASSWORD || undefined;
  const result = await resetAdminPassword(username, password);
  if (!result.found) {
    console.error(`Bu kullanıcı adıyla bir admin hesabı yok: ${username}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Şifre sıfırlandı: ${username}. İlk girişte yeni şifre belirlemesi istenecek.`);
  if (result.temporaryPassword) console.log(`Geçici şifre: ${result.temporaryPassword}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
