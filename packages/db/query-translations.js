const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
  const t = await prisma.translation.count();
  console.log('Total translations: ' + t);
  const h = await prisma.hadith.findUnique({
    where: {id: 'fbb6e671-31ea-471d-91e8-95e42959bcf3'},
    include: {translations: true}
  });
  console.log(h ? `Translations for ${h.id}: ` + h.translations.length : 'not found');
}
run().finally(() => prisma.$disconnect());
