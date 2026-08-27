const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
  const h = await prisma.hadith.findUnique({
    where: {id: 'fbb6e671-31ea-471d-91e8-95e42959bcf3'},
    include: {collection: true}
  });
  console.log("Base Hadith:", h.hadith_number, h.collection.slug);

  const translatedHadithsForCollection = await prisma.translation.findMany({
    where: {
        edition: {
            collection: {
                slug: h.collection.slug
            }
        }
    },
    take: 5,
    include: {
      hadith: true
    }
  });
  console.log("Sample Translations for collection:", translatedHadithsForCollection.map(t => t.hadith.hadith_number));
  
  const translationsCount = await prisma.translation.count({
    where: {
        edition: {
            collection: {
                slug: h.collection.slug
            }
        }
    }
  });
  console.log("Total translations for collection:", translationsCount);
}
run().finally(() => prisma.$disconnect());
