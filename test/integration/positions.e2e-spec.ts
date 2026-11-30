import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/database/prisma.service';
import { validationPipeConfig } from '../../src/config/validation.config';

describe('Church Positions & Permissions — Full E2E Integration (Stage 06 Scenario)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let hqToken: string;
  let branchAAdminToken: string;
  let catechismLeaderToken: string;
  let seniorPastorToken: string;

  let branchAId: string;
  let elder1Id: string;
  let elder2Id: string;
  let catechismLeaderId: string;
  let seniorPastorId: string;
  let unverifiedMemberId: string;

  let customSinglePosId: string;
  let seniorPastorPosId: string;
  let eldersPosId: string;
  let catechismPosId: string;

  const createdAssignmentIds: string[] = [];
  const createdPositionIds: string[] = [];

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

    hqToken = await login('admin@nkst.org.ng', 'ChangeMe@123!');
    branchAAdminToken = await login('admin.ikorodu@nkst.org.ng', 'Password@123');
    catechismLeaderToken = await login('dooshima.tarkaa@nkst.org.ng', 'Password@123');
    seniorPastorToken = await login('aondowase.orngu@nkst.org.ng', 'Password@123');

    const ikoroduChurch = await prisma.church.findFirstOrThrow({
      where: { name: 'NKST Church Ikorodu' },
    });
    branchAId = ikoroduChurch.id;

    const [m1, m2, m3, m4, m5] = await Promise.all([
      prisma.member.findUniqueOrThrow({ where: { email: 'nguveren.iorhemba@nkst.org.ng' } }),
      prisma.member.findUniqueOrThrow({ where: { email: 'bem.katsina@nkst.org.ng' } }),
      prisma.member.findUniqueOrThrow({ where: { email: 'dooshima.tarkaa@nkst.org.ng' } }),
      prisma.member.findUniqueOrThrow({ where: { email: 'aondowase.orngu@nkst.org.ng' } }),
      prisma.member.findUniqueOrThrow({ where: { email: 'mngohol.agber@nkst.org.ng' } }),
    ]);

    elder1Id = m1.id;
    elder2Id = m2.id;
    catechismLeaderId = m3.id;
    seniorPastorId = m4.id;
    unverifiedMemberId = m5.id;
  });

  afterAll(async () => {
    // Clean up test assignments, permissions, and custom positions
    if (createdAssignmentIds.length > 0) {
      await prisma.positionAssignment.deleteMany({
        where: { id: { in: createdAssignmentIds } },
      });
    }
    const touchedPosIds = [
      seniorPastorPosId,
      eldersPosId,
      catechismPosId,
      ...createdPositionIds,
    ].filter(Boolean);
    if (touchedPosIds.length > 0 && branchAId) {
      await prisma.positionPermission.deleteMany({
        where: { churchId: branchAId, positionId: { in: touchedPosIds } },
      });
    }
    if (createdPositionIds.length > 0) {
      await prisma.positionAssignment.deleteMany({
        where: { positionId: { in: createdPositionIds } },
      });
      await prisma.position.deleteMany({
        where: { id: { in: createdPositionIds } },
      });
    }
    // Restore test member verification state
    if (unverifiedMemberId) {
      await prisma.member.update({
        where: { id: unverifiedMemberId },
        data: { verificationState: 'registered', platformVerified: false },
      });
    }
    await app.close();
  });

  it('1. HQ Admin lists the 5 seeded positions and creates a 1-seat position for concurrency testing', async () => {
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/hq/positions')
      .set('Authorization', `Bearer ${hqToken}`)
      .expect(200);

    const positions = listRes.body.data as any[];
    const sp = positions.find((p) => p.title === 'Senior Pastor');
    const elders = positions.find((p) => p.title === 'Elders');
    const cat = positions.find((p) => p.title === 'Catechism Leader');
    expect(sp).toBeDefined();
    expect(elders).toBeDefined();
    expect(cat).toBeDefined();

    seniorPastorPosId = sp.id;
    eldersPosId = elders.id;
    catechismPosId = cat.id;

    // Clean any pre-existing active assignments in Branch A for clean test runs
    await prisma.positionAssignment.deleteMany({
      where: {
        churchId: branchAId,
        positionId: { in: [seniorPastorPosId, eldersPosId, catechismPosId] },
      },
    });

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/hq/positions')
      .set('Authorization', `Bearer ${hqToken}`)
      .send({
        title: `Youth Coordinator ${Date.now()}`,
        description: 'Coordinates youth programs for the branch.',
        maxSeats: 1,
      })
      .expect(201);

    customSinglePosId = createRes.body.data.id;
    createdPositionIds.push(customSinglePosId);
  });

  it('2. Branch Admin assigns 2 Elders and 1 Catechism Leader; 2nd Catechism Leader is rejected', async () => {
    const e1 = await request(app.getHttpServer())
      .post(`/api/v1/branch/positions/${eldersPosId}/assignments`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .send({ memberId: elder1Id })
      .expect(201);
    createdAssignmentIds.push(e1.body.data.id);

    const e2 = await request(app.getHttpServer())
      .post(`/api/v1/branch/positions/${eldersPosId}/assignments`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .send({ memberId: elder2Id })
      .expect(201);
    createdAssignmentIds.push(e2.body.data.id);

    // HQ cannot lower Elders maxSeats to 1 while Branch A has 2 active Elders
    await request(app.getHttpServer())
      .patch(`/api/v1/hq/positions/${eldersPosId}`)
      .set('Authorization', `Bearer ${hqToken}`)
      .send({ maxSeats: 1 })
      .expect(400);

    // Assign 1st Catechism Leader
    const c1 = await request(app.getHttpServer())
      .post(`/api/v1/branch/positions/${catechismPosId}/assignments`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .send({ memberId: catechismLeaderId })
      .expect(201);
    createdAssignmentIds.push(c1.body.data.id);

    // 2nd Catechism Leader rejected (1-seat capacity)
    await request(app.getHttpServer())
      .post(`/api/v1/branch/positions/${catechismPosId}/assignments`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .send({ memberId: seniorPastorId })
      .expect(409);
  });

  it('3. Concurrent last-seat assignment race: exactly ONE succeeds and ONE fails', async () => {
    const [r1, r2] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/v1/branch/positions/${customSinglePosId}/assignments`)
        .set('Authorization', `Bearer ${branchAAdminToken}`)
        .send({ memberId: elder1Id }),
      request(app.getHttpServer())
        .post(`/api/v1/branch/positions/${customSinglePosId}/assignments`)
        .set('Authorization', `Bearer ${branchAAdminToken}`)
        .send({ memberId: elder2Id }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const winner = r1.status === 201 ? r1 : r2;
    createdAssignmentIds.push(winner.body.data.id);

    // Soft-unassign and verify re-assignment works
    await request(app.getHttpServer())
      .delete(`/api/v1/branch/positions/assignments/${winner.body.data.id}`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .expect(200);

    const reassigned = await request(app.getHttpServer())
      .post(`/api/v1/branch/positions/${customSinglePosId}/assignments`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .send({ memberId: elder1Id })
      .expect(201);
    createdAssignmentIds.push(reassigned.body.data.id);
  });

  it('4. Catechism Leader with members.verify can verify/unverify a member but gets 403 on member edit', async () => {
    await request(app.getHttpServer())
      .put(`/api/v1/branch/positions/${catechismPosId}/permissions`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .send({ permissions: ['members.verify'] })
      .expect(200);

    // Can directly validate a branch member
    await request(app.getHttpServer())
      .post('/api/v1/verification/direct-validate')
      .set('Authorization', `Bearer ${catechismLeaderToken}`)
      .send({ memberId: unverifiedMemberId, decisionNote: 'Completed catechism class' })
      .expect(201);

    // Can unverify a branch member
    await request(app.getHttpServer())
      .patch(`/api/v1/verification/members/${unverifiedMemberId}/unverify`)
      .set('Authorization', `Bearer ${catechismLeaderToken}`)
      .send({ decisionNote: 'Re-check required' })
      .expect(200);

    // Cannot edit a member (lacks members.edit)
    await request(app.getHttpServer())
      .patch(`/api/v1/members/${unverifiedMemberId}`)
      .set('Authorization', `Bearer ${catechismLeaderToken}`)
      .send({ bio: 'Unauthorized edit' })
      .expect(403);
  });

  it('5. Senior Pastor has no admin power initially; gains branch power on super-admin grant; loses immediately on revoke', async () => {
    const spAssign = await request(app.getHttpServer())
      .post(`/api/v1/branch/positions/${seniorPastorPosId}/assignments`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .send({ memberId: seniorPastorId })
      .expect(201);
    createdAssignmentIds.push(spAssign.body.data.id);

    // Without branch.super_admin: cannot list branch positions or edit members
    await request(app.getHttpServer())
      .get('/api/v1/branch/positions')
      .set('Authorization', `Bearer ${seniorPastorToken}`)
      .expect(403);

    // Grant branch.super_admin to Senior Pastor in Branch A
    await request(app.getHttpServer())
      .put(`/api/v1/branch/positions/${seniorPastorPosId}/permissions`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .send({ permissions: ['branch.super_admin'] })
      .expect(200);

    // Now Senior Pastor can view branch positions and edit a branch member
    await request(app.getHttpServer())
      .get('/api/v1/branch/positions')
      .set('Authorization', `Bearer ${seniorPastorToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/members/${unverifiedMemberId}`)
      .set('Authorization', `Bearer ${seniorPastorToken}`)
      .send({ bio: 'Updated by Senior Pastor with branch.super_admin' })
      .expect(200);

    // Revoke branch.super_admin from Senior Pastor
    await request(app.getHttpServer())
      .put(`/api/v1/branch/positions/${seniorPastorPosId}/permissions`)
      .set('Authorization', `Bearer ${branchAAdminToken}`)
      .send({ permissions: [] })
      .expect(200);

    // Access is gone immediately
    await request(app.getHttpServer())
      .get('/api/v1/branch/positions')
      .set('Authorization', `Bearer ${seniorPastorToken}`)
      .expect(403);
  });
});
