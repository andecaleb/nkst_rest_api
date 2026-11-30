import { PrismaClient } from '@prisma/client';

interface SeedPositionSpec {
  title: string;
  description: string;
  maxSeats: number | null;
}

export const DEFAULT_POSITIONS: SeedPositionSpec[] = [
  {
    title: 'Senior Pastor',
    description: 'Lead pastor overseeing spiritual leadership and pastoral care for the local church.',
    maxSeats: 1,
  },
  {
    title: 'Pastor',
    description: 'Ordained pastor serving alongside church leadership in ministry and teaching.',
    maxSeats: null,
  },
  {
    title: 'Elders',
    description: 'Church elders providing spiritual oversight, governance, and congregation support.',
    maxSeats: null,
  },
  {
    title: "Women's Leader",
    description: "Coordinator of women's fellowship, ministry programs, and community outreach.",
    maxSeats: 1,
  },
  {
    title: 'Catechism Leader',
    description: 'Instructor overseeing catechism classes, doctrine instruction, and candidate readiness.',
    maxSeats: 1,
  },
];

export async function seedPositions(prisma: PrismaClient) {
  console.log('Seeding default HQ church positions...');

  for (const spec of DEFAULT_POSITIONS) {
    await prisma.position.upsert({
      where: { title: spec.title },
      update: {
        description: spec.description,
        maxSeats: spec.maxSeats,
        isActive: true,
      },
      create: {
        title: spec.title,
        description: spec.description,
        maxSeats: spec.maxSeats,
        isActive: true,
      },
    });
  }

  console.log(`Seeded ${DEFAULT_POSITIONS.length} HQ church positions.`);
}
