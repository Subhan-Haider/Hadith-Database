import { prisma } from '@hadith-db/db';

async function main() {
  const languages = await prisma.translation.groupBy({
    by: ['language'],
    _count: { id: true }
  });
  console.log(languages);
}

main().finally(() => process.exit(0));
