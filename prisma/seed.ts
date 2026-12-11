import { PrismaClient } from '@prisma/client';
import { seedPermissions } from './seeds/seed-permissions';
import { seedRoles } from './seeds/seed-roles';
import { seedAdmin } from './seeds/seed-admin';
import { seedChurchesAndMembers } from './seeds/seed-churches-members';
import { seedPositions } from './seeds/seed-positions';
import { seedKadunaNigerChurches } from './seeds/seed-kaduna-niger';
import { seedPosts } from './seeds/seed-posts';
import { seedClassifications } from './seeds/seed-classifications';
import { seedAlertsAndProjects } from './seeds/seed-alerts-projects';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting NKST API database seed...');
  await seedPermissions(prisma);
  await seedRoles(prisma);
  await seedAdmin(prisma);
  await seedChurchesAndMembers(prisma);
  await seedPositions(prisma);
  await seedKadunaNigerChurches(prisma);
  await seedPosts(prisma);
  await seedClassifications(prisma);
  await seedAlertsAndProjects(prisma);
  console.log('NKST API database seed completed successfully.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
