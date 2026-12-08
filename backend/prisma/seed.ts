import { createAdmin } from "../src/lib/admin.js";
import { prisma } from "../src/lib/prisma.js";

async function main() {
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password) {
    throw new Error("SEED_ADMIN_PASSWORD tanımlı değil. .env dosyasına ilk admin şifresini yazın.");
  }
  const result = await createAdmin({
    username: process.env.SEED_ADMIN_USERNAME ?? "admin",
    password,
    firstName: process.env.SEED_ADMIN_FIRST_NAME ?? "Sistem",
    lastName: process.env.SEED_ADMIN_LAST_NAME ?? "Yöneticisi",
  });
  console.log(
    result.created
      ? `Admin hesabı oluşturuldu: ${result.username}`
      : `Admin hesabı zaten var, değiştirilmedi: ${result.username}`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
