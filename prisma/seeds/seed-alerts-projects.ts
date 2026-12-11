import { AlertPriority, AlertScope, AlertStatus, PrismaClient, ProjectProgressStatus, ProjectStatus } from '@prisma/client';
import { DEFAULT_ALERT_TYPES } from '../../src/modules/alerts/alerts.service';

export async function seedAlertsAndProjects(prisma: PrismaClient) {
  console.log('Seeding Regions, Alert Types, Sample Alerts & Projects...');

  // 1. Seed 2-level configurable hierarchy (Benue / Plateau / FCT Regions)
  const central = await prisma.region.upsert({
    where: { code: 'NKST_CENTRAL' },
    update: {},
    create: {
      name: 'NKST Central Denomination',
      code: 'NKST_CENTRAL',
      levelLabel: 'Central',
    },
  });

  const benueRegion = await prisma.region.upsert({
    where: { code: 'BENUE_REGION' },
    update: {},
    create: {
      name: 'Benue Region',
      code: 'BENUE_REGION',
      levelLabel: 'Region',
      parentId: central.id,
    },
  });

  await prisma.church.updateMany({
    where: { state: 'Benue', regionId: null },
    data: { regionId: benueRegion.id },
  });

  // 2. Seed Alert Types
  for (const t of DEFAULT_ALERT_TYPES) {
    await prisma.alertType.upsert({
      where: { key: t.key },
      update: {},
      create: {
        key: t.key,
        label: t.label,
        colorPrimary: t.colorPrimary,
        colorAccent: t.colorAccent,
        illustrationAsset: t.illustrationAsset,
        defaultPriority: t.defaultPriority,
        supportsCountdown: t.supportsCountdown,
        sortOrder: t.sortOrder,
        isActive: true,
      },
    });
  }

  // 3. Seed starter launch alert & sample global project if none exist
  const anyAdmin = await prisma.member.findFirst({
    where: { isPlatformAdmin: true, deletedAt: null },
  });
  const hqChurch = await prisma.church.findFirst({
    where: { isHeadquarters: true, deletedAt: null },
  });

  if (anyAdmin && hqChurch) {
    const existingProjectCount = await prisma.project.count();
    let sampleProjectId: string | null = null;

    if (existingProjectCount === 0) {
      const proj = await prisma.project.create({
        data: {
          churchId: hqChurch.id,
          title: 'NKST Mkar Centenary Sanctuary Expansion',
          summary: 'Expanding main worship auditorium and accessible gallery for denomination conferences.',
          description:
            'Central building initiative to expand seating capacity, acoustic treatment, and accessible walkways at NKST Mkar Headquarters.',
          category: 'Building',
          locationText: 'Mkar, Gboko, Benue State',
          status: ProjectStatus.APPROVED_GLOBAL,
          progressStatus: ProjectProgressStatus.ONGOING,
          currency: 'NGN',
          targetAmount: 25000000,
          amountRaised: 8750000,
          createdById: anyAdmin.id,
          reviewedById: anyAdmin.id,
          reviewedAt: new Date(),
          reviewNote: 'Approved for NKST-wide support.',
          contributions: {
            create: {
              amount: 8750000,
              method: 'Bank Transfer',
              donorName: 'HQ Building Seed Fund',
              donorConsent: true,
              note: 'Opening balance recorded',
              recordedById: anyAdmin.id,
            },
          },
        },
      });
      sampleProjectId = proj.id;
    }

    const existingAlertCount = await prisma.alert.count();
    if (existingAlertCount === 0) {
      const inThreeDays = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
      const inSevenDays = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const inThirtyDays = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      await prisma.alert.createMany({
        data: [
          {
            typeKey: 'communion',
            title: 'Monthly Holy Communion Service',
            body: 'Join your local NKST congregation this Sunday as we gather in prayer and partake in Holy Communion.',
            scope: AlertScope.GLOBAL,
            priority: AlertPriority.NORMAL,
            eventStartsAt: inThreeDays,
            startsShowingAt: new Date(Date.now() - 60000),
            expiresAt: inSevenDays,
            ctaLabel: 'Continue to Home',
            status: AlertStatus.ACTIVE,
            createdById: anyAdmin.id,
          },
          {
            typeKey: 'project',
            title: 'Mkar Centenary Sanctuary Support',
            body: 'Central Sanctuary Expansion has reached 35% of target. Review milestones, budget breakdown, and church contacts.',
            scope: AlertScope.GLOBAL,
            priority: AlertPriority.NORMAL,
            startsShowingAt: new Date(Date.now() - 60000),
            expiresAt: inThirtyDays,
            ctaLabel: 'View Project',
            ctaAction: sampleProjectId ? `/projects/${sampleProjectId}` : '/projects',
            linkedProjectId: sampleProjectId,
            status: AlertStatus.ACTIVE,
            createdById: anyAdmin.id,
          },
        ],
      });
    }
  }
}
