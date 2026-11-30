import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { DirectMessageStatus, KeywordSeverity, VerificationState } from '@prisma/client';
import { MessagesService } from '../../src/modules/communication/messages.service';
import { AuthenticatedUser } from '../../src/common/decorators/current-user.decorator';

describe('MessagesService (Member Inbox, Church Admin Approval & Flagged Keywords)', () => {
  const createMockPrisma = () =>
    ({
      flaggedKeyword: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      member: {
        findFirst: jest.fn(),
      },
      directMessage: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
      },
      notification: {
        create: jest.fn(),
      },
      auditLog: {
        create: jest.fn(),
      },
    }) as any;

  const sender: AuthenticatedUser = {
    id: 'sender-1',
    email: 'sender@nkst.org.ng',
    phone: '+2348021000102',
    churchId: 'church-ikorodu',
    verificationState: VerificationState.verified,
    isPlatformAdmin: false,
    administeredChurchIds: [],
    roles: ['MEMBER'],
  };

  const ikoroduAdmin: AuthenticatedUser = {
    id: 'admin-ikorodu',
    email: 'admin.ikorodu@nkst.org.ng',
    phone: '+2348021000101',
    churchId: 'church-ikorodu',
    verificationState: VerificationState.verified,
    isPlatformAdmin: false,
    administeredChurchIds: ['church-ikorodu'],
    roles: ['CHURCH_ADMIN'],
  };

  const lokojaAdmin: AuthenticatedUser = {
    id: 'admin-lokoja',
    email: 'admin.lokoja@nkst.org.ng',
    phone: '+2348023000301',
    churchId: 'church-lokoja',
    verificationState: VerificationState.verified,
    isPlatformAdmin: false,
    administeredChurchIds: ['church-lokoja'],
    roles: ['CHURCH_ADMIN'],
  };

  const platformAdmin: AuthenticatedUser = {
    id: 'admin-hq',
    email: 'admin@nkst.org.ng',
    phone: '+2348000000001',
    churchId: 'church-hq',
    verificationState: VerificationState.verified,
    isPlatformAdmin: true,
    administeredChurchIds: ['church-hq'],
    roles: ['PLATFORM_ADMIN'],
  };

  it('queues sent messages as pending_approval and flags matching platform keywords', async () => {
    const prisma = createMockPrisma();
    prisma.member.findFirst.mockResolvedValue({
      id: 'recipient-1',
      firstName: 'Bem',
      surname: 'Katsina',
      churchId: 'church-ikorodu',
      church: { id: 'church-ikorodu', name: 'NKST Church Ikorodu', adminMemberId: 'admin-ikorodu' },
    });
    prisma.flaggedKeyword.findMany.mockResolvedValue([
      { keyword: 'wire transfer' },
      { keyword: 'bank details' },
    ]);
    prisma.directMessage.create.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'msg-1', ...data }),
    );
    prisma.notification.create.mockResolvedValue({});

    const service = new MessagesService(prisma);
    const created = await service.sendMessage(sender, {
      recipientId: 'recipient-1',
      subject: 'Urgent Request',
      body: 'Please send a WIRE TRANSFER immediately.',
    });

    expect(created.status).toBe(DirectMessageStatus.pending_approval);
    expect(created.isFlagged).toBe(true);
    expect(created.matchedKeywords).toEqual(['wire transfer']);
    expect(created.churchId).toBe('church-ikorodu');
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          memberId: 'admin-ikorodu',
          type: 'direct_message_flagged_pending',
        }),
      }),
    );
  });

  it('prevents sending a message to oneself', async () => {
    const prisma = createMockPrisma();
    const service = new MessagesService(prisma);

    await expect(
      service.sendMessage(sender, { recipientId: sender.id, body: 'Hello me' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('only returns approved messages in member inbox', async () => {
    const prisma = createMockPrisma();
    prisma.directMessage.findMany.mockResolvedValue([
      { id: 'msg-approved', status: DirectMessageStatus.approved },
    ]);
    prisma.directMessage.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1);

    const service = new MessagesService(prisma);
    const inbox = await service.getMyInbox(sender, { page: 1, limit: 20 });

    expect(prisma.directMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          recipientId: sender.id,
          status: DirectMessageStatus.approved,
        }),
      }),
    );
    expect(inbox.data).toHaveLength(1);
    expect(inbox.meta.unreadCount).toBe(1);
  });

  it('allows recipient Church Admin to approve message into inbox and notifies recipient', async () => {
    const prisma = createMockPrisma();
    prisma.directMessage.findFirst.mockResolvedValue({
      id: 'msg-1',
      senderId: 'sender-1',
      recipientId: 'recipient-1',
      churchId: 'church-ikorodu',
      status: DirectMessageStatus.pending_approval,
      isFlagged: false,
      matchedKeywords: [],
      sender: { id: 'sender-1', firstName: 'Dooshima', surname: 'Tarkaa' },
    });
    prisma.directMessage.update.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'msg-1', ...data }),
    );
    prisma.notification.create.mockResolvedValue({});
    prisma.auditLog.create.mockResolvedValue({});

    const service = new MessagesService(prisma);
    const approved = await service.approveMessage('msg-1', ikoroduAdmin, {
      reviewNote: 'Verified content',
    });

    expect(approved.status).toBe(DirectMessageStatus.approved);
    expect(approved.deliveredAt).toBeInstanceOf(Date);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          memberId: 'recipient-1',
          type: 'direct_message_received',
        }),
      }),
    );
    expect(prisma.auditLog.create).toHaveBeenCalled();
  });

  it('forbids Church Admin of another church from approving a message', async () => {
    const prisma = createMockPrisma();
    prisma.directMessage.findFirst.mockResolvedValue({
      id: 'msg-1',
      senderId: 'sender-1',
      recipientId: 'recipient-1',
      churchId: 'church-ikorodu',
      status: DirectMessageStatus.pending_approval,
      sender: { id: 'sender-1', firstName: 'Dooshima', surname: 'Tarkaa' },
    });

    const service = new MessagesService(prisma);
    await expect(service.approveMessage('msg-1', lokojaAdmin, {})).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows General Admin (Platform Admin) to create flagged keywords and view all messages', async () => {
    const prisma = createMockPrisma();
    prisma.flaggedKeyword.findUnique.mockResolvedValue(null);
    prisma.flaggedKeyword.create.mockResolvedValue({
      id: 'kw-1',
      keyword: 'scam',
      severity: KeywordSeverity.high,
      isActive: true,
    });
    prisma.auditLog.create.mockResolvedValue({});
    prisma.directMessage.findMany.mockResolvedValue([{ id: 'msg-1', isFlagged: true }]);
    prisma.directMessage.count
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1);

    const service = new MessagesService(prisma);
    const kw = await service.createFlaggedKeyword(platformAdmin, {
      keyword: '  SCAM  ',
      severity: KeywordSeverity.high,
    });
    expect(kw.keyword).toBe('scam');

    const all = await service.listAllMessagesForPlatformAdmin({ flaggedOnly: true });
    expect(all.data).toHaveLength(1);
    expect(all.meta.flaggedCount).toBe(1);
    expect(all.meta.pendingCount).toBe(1);
  });
});
