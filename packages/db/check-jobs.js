const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
  const jobs = await prisma.importJob.findMany({
    where: {
        edition: {
            contains: 'nasai'
        }
    }
  });
  console.log("Jobs:", jobs);
}
run().finally(() => prisma.$disconnect());
