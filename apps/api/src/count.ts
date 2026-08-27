import { prisma } from '@hadith-db/db';

async function main() {
  const count = await prisma.translation.count();
  console.log('Total translations: ' + count);
}

main().finally(() => prisma.$disconnect());
