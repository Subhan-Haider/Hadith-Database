import { PrismaClient } from '@hadith-db/db';

const prisma = new PrismaClient();

async function main() {
  const editions = await prisma.edition.findMany({
    include: {
      _count: {
        select: { translations: true }
      }
    }
  });
  
  console.log("Translation counts by edition:");
  for (const edition of editions) {
    console.log(`${edition.language} (${edition.name}) - ${edition.collection_id}: ${edition._count.translations}`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
