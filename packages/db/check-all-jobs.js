const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
  const jobs = await prisma.importJob.findMany({});
  console.log("Jobs:", jobs.map(j => j.edition + ' - ' + j.status));
}
run().finally(() => prisma.$disconnect());
