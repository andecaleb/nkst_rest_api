import { PrismaClient, SkillCategory } from '@prisma/client';

const INITIAL_INDUSTRIES = [
  'Information Technology',
  'Healthcare',
  'Education',
  'Agriculture',
  'Engineering',
  'Finance and Banking',
  'Construction',
  'Manufacturing',
  'Business and Entrepreneurship',
  'Transportation and Logistics',
  'Media and Communications',
  'Hospitality and Tourism',
  'Public Administration',
  'Energy and Utilities',
  'Legal Services',
  'Retail and Commerce',
];

const INITIAL_PROFESSIONAL_SKILLS = [
  'Software Development',
  'Data Analysis',
  'Accounting',
  'Project Management',
  'Digital Marketing',
  'Teaching',
  'Graphic Design',
  'Civil Engineering',
  'Architecture',
  'Human Resource Management',
  'Business Administration',
  'Research',
];

const INITIAL_VOCATIONAL_SKILLS = [
  'Plumbing',
  'Electrical Installation',
  'Carpentry',
  'Welding',
  'Tailoring',
  'Catering',
  'Hairdressing',
  'Automobile Repairs',
  'Masonry',
  'Painting',
  'Furniture Making',
  'Farming',
  'Baking',
  'Refrigeration and Air Conditioning',
  'Beauty and Personal Care',
];

export async function seedClassifications(prisma: PrismaClient): Promise<void> {
  for (const name of INITIAL_INDUSTRIES) {
    await prisma.industry.upsert({
      where: { name },
      update: {},
      create: { name, isActive: true },
    });
  }

  for (const name of INITIAL_PROFESSIONAL_SKILLS) {
    await prisma.skill.upsert({
      where: { name_category: { name, category: SkillCategory.PROFESSIONAL } },
      update: {},
      create: { name, category: SkillCategory.PROFESSIONAL, isActive: true },
    });
  }

  for (const name of INITIAL_VOCATIONAL_SKILLS) {
    await prisma.skill.upsert({
      where: { name_category: { name, category: SkillCategory.VOCATIONAL } },
      update: {},
      create: { name, category: SkillCategory.VOCATIONAL, isActive: true },
    });
  }

  console.log(
    `Seeded ${INITIAL_INDUSTRIES.length} industries, ${INITIAL_PROFESSIONAL_SKILLS.length} professional skills, and ${INITIAL_VOCATIONAL_SKILLS.length} vocational skills.`,
  );
}
