import { PrismaClient } from './src';

const prisma = new PrismaClient();

async function main() {
  const hadiths = await prisma.hadith.findMany({
    where: { 
      collection: { slug: 'nasai' },
      hadith_number: 3552
    },
    include: {
      edition: true,
      translations: {
        include: { edition: true }
      }
    }
  });
  
  console.log(`Found ${hadiths.length} hadiths for Nasai #3552`);
  for (const h of hadiths) {
    console.log(`\nHadith ID: ${h.id}`);
    console.log(`Edition: ${h.edition.name}`);
    console.log(`Translations: ${h.translations.length}`);
    for (const t of h.translations) {
       console.log(` - ${t.language} (${t.edition.name})`);
    }
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
