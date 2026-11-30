import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/database/prisma.service';
import { validationPipeConfig } from '../../src/config/validation.config';

describe('Church Positions & Permissions — Security & Isolation Tests', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let branchAAdminToken: string;
  let branchBAdminToken: string;
  let superAdminMemberToken: string;
  let assignOnlyMemberToken: string;

  let branchAId: string;
  let branchBId: string;
  let branchBMemberId: string;
  let seniorPastorPosId: string;
  let eldersPosId: string;

  const createdAssignmentIds: string[] = [];

  const login = async (identifier: string, password: string) => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier, password })
      .expect(201);
    return res.body.data.accessToken as string;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe(validationPipeConfig));
    await app.init();

    prisma = app.get(PrismaService);

    branchAAdminToken = await login('admin.ikorodu@nkst.org.ng', 'Password@123');
    branchBAdminToken = await login('admin.portharcourt@nkst.org.ng', 'Password@123');
    superAdminMemberToken = await login('aondowase.orngu@nkst.org.ng', 'Password@123');
    assignOnlyMemberToken = await login('nguveren.iorhemba@nkst.org.ng', 'Password@123');

    const [churchA, churchB, spPos, eldersPos, mA1, mA2, mB1] = await Promise.all([
      prisma.church.findFirstOrThrow({ where: { name: 'NKST Church Ikorodu' } }),
      prisma.church.findFirstOrThrow({ where: { name: 'NKST Church Port Harcourt' } }),
      prisma.position.findFirstOrThrow({ where: { title: 'Senior Pastor' } }),
      prisma.position.findFirstOrThrow({ where: { title: 'Elders' } }),
      prisma.member.findUniqueOrThrow({ where: { email: 'aondowase.orngu@nkst.org.ng' } }),
      prisma.member.findUniqueOrThrow({ where: { email: 'nguveren.iorhemba@nkst.org.ng' } }),
      prisma.member.findUniqueOrThrow({ where: { email: 'seember.gbaa@nkst.org.ng' } }),
    ]);

    branchAId = churchA.id;
    branchBId = churchB.id;
    seniorPastorPosId = spPos.id;
    eldersPosId = eldersPos.id;
    branchBMemberId = mB1.id;

    // Clean any existing assignments for these test positions in Branch A
    await prisma.positionAssignment.deleteMany({
      where: { churchId: branchAId, positionId: { in: [seniorPastorPosId, eldersPosId] } },
    });

    // Assign Senior Pastor (branch.super_admin) and Elder (positions.assign only) in Branch A
    const a1 = await prisma.positionAssignment.create({
      data: { churchId: branchAId, positionId: seniorPastorPosId, memberId: mA1.id },
    });
    const a2 = await prisma.positionAssignment.create({
      data: { churchId: branchAId, positionId: eldersPosId, memberId: mA2.id },
    });
    createdAssignmentIds.push(a1.id, a2.id);

    await prisma.positionPermission.deleteMany({
      where: { churchId: branchAId, positionId: { in: [seniorPastorPosId, eldersPosId] } },
    });
    await prisma.positionPermission.createMany({
      data: [
        { churchId: branchAId, positionId: seniorPastorPosId, permissionKey: 'branch.super_admin' },
        { churchId: branchAId, positionId: eldersPosId, permissionKey: 'positions.assign' },
      ],
    });
  });

  afterAll(async () => {
    if (createdAssignmentIds.length > 0) {
      await prisma.positionAssignment.deleteMany({
        where: { id: { in: createdAssignmentIds } },
      });
    }
    if (branchAId) {
      await prisma.positionPermission.deleteMany({
        where: { churchId: branchAId, positionId: { in: [seniorPastorPosId, eldersPosId] } },
      });
    }
    await app.close();
  });

  it('blocks Church Admin and branch.super_admin from ALL HQ position endpoints (403)', async () => {
    for (const token of [branchAAdminToken, superAdminMemberToken]) {
      await request(app.getHttpServer())
        .get('/api/v1/hq/positions')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/v1/hq/positions')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Rogue Position', description: 'Should be blocked', maxSeats: 1 })
        .expect(403);

      await request(app.getHttpServer())
        .patch(`/api/v1/hq/positions/${seniorPastorPosId}/deactivate`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    }
  });

  it('rejects client-spoofed churchId/branchId in assignment body (whitelist validation)', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/branch/positions/${eldersPosId}/assignments`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .send({ memberId: branchBMemberId, branchId: branchBId, churchId: branchBId })
      .expect(400);
  });

  it('blocks cross-branch member assignment, verification, and editing (403)', async () => {
    // Branch A admin cannot assign a Branch B member
    await request(app.getHttpServer())
      .post(`/api/v1/branch/positions/${eldersPosId}/assignments`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .send({ memberId: branchBMemberId })
      .expect(403);

    // Branch A super_admin cannot edit or verify a Branch B member
    await request(app.getHttpServer())
      .patch(`/api/v1/members/${branchBMemberId}`)
      .set('Authorization', `Bearer ${superAdminMemberToken}`)
      .send({ bio: 'Cross-branch tamper' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/verification/direct-validate')
      .set('Authorization', `Bearer ${superAdminMemberToken}`)
      .send({ memberId: branchBMemberId })
      .expect(403);

    // Branch B admin cannot unassign a Branch A assignment
    await request(app.getHttpServer())
      .delete(`/api/v1/branch/positions/assignments/${createdAssignmentIds[0]}`)
      .set('Authorization', `Bearer ${branchBAdminToken}`)
      .expect(403);
  });

  it('prevents a member with only positions.assign from editing position permissions or granting branch.super_admin (403)', async () => {
    await request(app.getHttpServer())
      .put(`/api/v1/branch/positions/${eldersPosId}/permissions`)
      .set('Authorization', `Bearer ${assignOnlyMemberToken}`)
      .send({ permissions: ['branch.super_admin'] })
      .expect(403);
  });
});
