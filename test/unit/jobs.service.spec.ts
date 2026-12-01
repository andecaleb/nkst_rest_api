import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  JobApplicationMethodType,
  JobAudience,
  JobListingStatus,
  VerificationState,
} from '@prisma/client';
import {
  JobsService,
  computeDeadlineMeta,
} from '../../src/modules/jobs/jobs.service';
import { AuthenticatedUser } from '../../src/common/decorators/current-user.decorator';

describe('JobsService (Unit & Security)', () => {
  const makeActor = (overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser => ({
    id: 'user-1',
    email: 'member@nkst.org.ng',
    phone: '+2348000000001',
    churchId: 'church-ikorodu',
    verificationState: VerificationState.verified,
    isPlatformAdmin: false,
    administeredChurchIds: [],
    roles: ['MEMBER'],
    ...overrides,
  });

  const makeMockPrisma = () =>
    ({
      industry: { findUnique: jest.fn().mockResolvedValue({ id: 'ind-1', isActive: true }) },
      skill: { findMany: jest.fn().mockResolvedValue([]) },
      jobListing: {
        create: jest.fn().mockImplementation(async ({ data }) => ({
          id: 'job-new',
          ...data,
          industry: { id: 'ind-1', name: 'IT', isActive: true },
          church: null,
          submittedBy: null,
          reviewedBy: null,
          publishedBy: null,
          requiredSkills: [],
          applicationMethods: [],
        })),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      positionAssignment: { findMany: jest.fn().mockResolvedValue([]) },
      positionPermission: { findMany: jest.fn().mockResolvedValue([]) },
      auditLog: { create: jest.fn() },
      notification: { create: jest.fn() },
    }) as any;

  it('computes Open Until Filled, days remaining, Closing Today, and Expired accurately', () => {
    const now = new Date('2026-11-30T10:00:00.000Z');
    const future = new Date('2026-12-05T23:59:59.000Z');
    const today = new Date('2026-11-30T23:59:59.000Z');
    const past = new Date('2026-11-28T23:59:59.000Z');

    expect(computeDeadlineMeta(null, now)).toMatchObject({
      daysRemaining: null,
      deadlineLabel: 'Open Until Filled',
      isExpired: false,
      availabilityType: 'OPEN_UNTIL_FILLED',
    });
    expect(computeDeadlineMeta(future, now)).toMatchObject({
      daysRemaining: 5,
      deadlineLabel: '5 days remaining',
      isExpired: false,
      isClosingToday: false,
    });
    expect(computeDeadlineMeta(today, now)).toMatchObject({
      daysRemaining: 0,
      deadlineLabel: 'Closing Today',
      isExpired: false,
      isClosingToday: true,
    });
    expect(computeDeadlineMeta(past, now)).toMatchObject({
      deadlineLabel: 'Expired',
      isExpired: true,
    });
  });

  it('rejects unverified members attempting to submit a job opportunity', async () => {
    const prisma = makeMockPrisma();
    const service = new JobsService(prisma);
    const unverifiedMember = makeActor({
      verificationState: VerificationState.pending_verification,
    });

    await expect(
      service.submitMemberJob(
        {
          title: 'Accountant',
          organization: 'Mkar Clinic',
          industryId: 'ind-1',
          description: 'Manage clinic accounts.',
          applicationMethods: [
            {
              methodType: JobApplicationMethodType.APPLICATION_EMAIL,
              applicationEmail: 'hr@mkar.org',
            },
          ],
        },
        unverifiedMember,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('validates State-to-LGA relationship and allows publishing without a contact person when an application method is provided', async () => {
    const prisma = makeMockPrisma();
    const service = new JobsService(prisma);
    const hqAdmin = makeActor({ isPlatformAdmin: true, roles: ['PLATFORM_ADMIN'] });

    // Invalid LGA for Benue
    await expect(
      service.createAdminVacancy(
        {
          title: 'Teacher',
          organization: 'NKST School',
          industryId: 'ind-1',
          description: 'Teach mathematics.',
          state: 'Benue',
          lga: 'Ikorodu',
          applicationMethods: [
            {
              methodType: JobApplicationMethodType.APPLICATION_EMAIL,
              applicationEmail: 'jobs@nkst.org',
            },
          ],
        },
        hqAdmin,
      ),
    ).rejects.toThrow(BadRequestException);

    // Valid without contact person
    const created = await service.createAdminVacancy(
      {
        title: 'Teacher',
        organization: 'NKST School',
        industryId: 'ind-1',
        description: 'Teach mathematics.',
        state: 'Benue',
        lga: 'Gboko',
        hasContactPerson: false,
        audience: JobAudience.ENTIRE_NKST,
        applicationMethods: [
          {
            methodType: JobApplicationMethodType.APPLICATION_EMAIL,
            applicationEmail: 'jobs@nkst.org',
          },
        ],
      },
      hqAdmin,
    );

    expect(created.status).toBe(JobListingStatus.PUBLISHED);
    expect(created.deadlineLabel).toBe('Open Until Filled');
    expect(created.hasContactPerson).toBe(false);
  });

  it('allows a Church Admin to publish an ENTIRE_NKST vacancy for their own church while blocking other church reviews', async () => {
    const prisma = makeMockPrisma();
    const service = new JobsService(prisma);
    const churchAdmin = makeActor({
      roles: ['CHURCH_ADMIN'],
      churchId: 'church-ikorodu',
      administeredChurchIds: ['church-ikorodu'],
    });

    const created = await service.createAdminVacancy(
      {
        title: 'Pastor',
        organization: 'NKST',
        industryId: 'ind-1',
        description: 'Church leadership role.',
        audience: JobAudience.ENTIRE_NKST,
        applicationMethods: [
          {
            methodType: JobApplicationMethodType.OTHER_INSTRUCTIONS,
            instructions: 'Apply in person.',
          },
        ],
      },
      churchAdmin,
    );

    expect(created.audience).toBe(JobAudience.ENTIRE_NKST);
    expect(created.churchId).toBe('church-ikorodu');

    prisma.jobListing.findUnique.mockResolvedValueOnce({
      id: 'job-other',
      churchId: 'church-lokoja',
      status: JobListingStatus.PENDING_REVIEW,
      applicationMethods: [],
    });

    await expect(
      service.reviewJob('job-other', { action: 'APPROVE' }, churchAdmin),
    ).rejects.toThrow(ForbiddenException);
  });

  it('enforces CHURCH_ONLY vs ENTIRE_NKST audience filtering in listPublicJobs', async () => {
    const prisma = makeMockPrisma();
    const service = new JobsService(prisma);
    const member = makeActor({ churchId: 'church-ikorodu' });

    await service.listPublicJobs({}, member);

    expect(prisma.jobListing.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            {
              OR: [
                { audience: JobAudience.ENTIRE_NKST },
                { audience: JobAudience.CHURCH_ONLY, churchId: 'church-ikorodu' },
              ],
            },
          ]),
        }),
      }),
    );
  });
});
