import { PrismaClient } from '@repo/db';

const prisma = new PrismaClient();

async function main() {
  const hadith = await prisma.hadith.findFirst({
    where: {
      collection_id: 'hadeethenc'
    },
    include: {
      translations: {
        include: {
          edition: true
        }
      }
    }
  });

  if (!hadith) {
    console.log("No HadeethEnc hadith found.");
  } else {
    console.log(`Found Hadith ID: ${hadith.id}`);
    console.log(`Number of translations: ${hadith.translations.length}`);
    for (const t of hadith.translations) {
      console.log(`- Translation Edition: ${t.edition?.id} (Language: ${t.edition?.language})`);
    }
  }

  const counts = await prisma.translation.groupBy({
    by: ['edition_id'],
    _count: {
      id: true
    }
  });

  console.log("\nTotal Translations per Edition:");
  console.table(counts);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
