/**
 * Eğitimleri ve videolarını listeler (silinmişler hariç). add-video için eğitim id'sini buradan alın.
 *
 * Kullanım: npm run list-trainings
 */
import { prisma } from "../src/lib/prisma.js";
import { TrainingStatus } from "../src/generated/prisma/enums.js";
import { formatDuration } from "./media.js";

async function main() {
  const trainings = await prisma.training.findMany({
    where: { status: { not: TrainingStatus.ARCHIVED } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      videos: { where: { archivedAt: null }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
      _count: { select: { companies: true } },
    },
  });
  if (!trainings.length) console.log('Henüz eğitim yok. Açmak için: npm run add-training -- --title "Başlık"');
  for (const t of trainings) {
    const total = t.videos.reduce((s, v) => s + v.durationSeconds, 0);
    const companies = t._count.companies ? `${t._count.companies} firma` : "hiçbir firmaya atanmadı";
    console.log(`\n${t.title}  [${t.status}]  ${t.videos.length} video, ${formatDuration(total)}, ${companies}`);
    console.log(`  id: ${t.id}`);
    t.videos.forEach((v, i) => console.log(`  ${i + 1}. ${v.title} (${formatDuration(v.durationSeconds)})`));
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
