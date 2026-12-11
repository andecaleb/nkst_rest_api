import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DirectMessageStatus, KeywordSeverity } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { buildPaginationMeta, PaginationQueryDto } from '../../common/utils/pagination.util';
import {
  ApproveDirectMessageDto,
  CreateFlaggedKeywordDto,
  FilterMessagesDto,
  RejectDirectMessageDto,
  SendDirectMessageDto,
  UpdateFlaggedKeywordDto,
} from './dto/messages.dto';

const MEMBER_SUMMARY_SELECT = {
  id: true,
  firstName: true,
  middleName: true,
  surname: true,
  email: true,
  churchId: true,
  church: { select: { id: true, name: true } },
  photoUrl: true,
  profileVisibility: true,
  verificationState: true,
};

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Scan message text against all active platform-wide flagged keywords.
   */
  async detectFlaggedKeywords(subject: string | undefined, body: string): Promise<string[]> {
    const activeKeywords = await this.prisma.flaggedKeyword.findMany({
      where: { isActive: true },
      select: { keyword: true },
    });

    if (!activeKeywords.length) {
      return [];
    }

    const haystack = `${subject ?? ''} ${body}`.toLowerCase();
    const matched: string[] = [];

    for (const entry of activeKeywords) {
      const normalized = entry.keyword.trim().toLowerCase();
      if (!normalized) continue;

      const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (regex.test(haystack) || haystack.includes(normalized)) {
        matched.push(normalized);
      }
    }

    return Array.from(new Set(matched));
  }

  /**
   * Send a platform message to a member.
   * All messages enter `pending_approval` and must be approved by the recipient's Church Admin
   * (or Platform Admin) before entering the recipient's inbox.
   */
  async sendMessage(sender: AuthenticatedUser, dto: SendDirectMessageDto) {
    if (dto.recipientId === sender.id) {
      throw new BadRequestException('You cannot send a direct message to yourself.');
    }

    const recipient = await this.prisma.member.findFirst({
      where: { id: dto.recipientId, deletedAt: null },
      include: {
        church: {
          select: { id: true, name: true, adminMemberId: true },
        },
      },
    });

    if (!recipient) {
      throw new NotFoundException('Recipient member not found.');
    }

    const matchedKeywords = await this.detectFlaggedKeywords(dto.subject, dto.body);
    const isFlagged = matchedKeywords.length > 0;

    const message = await this.prisma.directMessage.create({
      data: {
        senderId: sender.id,
        recipientId: recipient.id,
        churchId: recipient.churchId,
        subject: dto.subject?.trim() || null,
        body: dto.body.trim(),
        status: DirectMessageStatus.pending_approval,
        isFlagged,
        matchedKeywords,
      },
      include: {
        sender: { select: MEMBER_SUMMARY_SELECT },
        recipient: { select: MEMBER_SUMMARY_SELECT },
        church: { select: { id: true, name: true, state: true, lga: true } },
      },
    });

    // Notify recipient's Church Admin that a message is awaiting approval
    if (recipient.church?.adminMemberId && recipient.church.adminMemberId !== sender.id) {
      await this.prisma.notification.create({
        data: {
          memberId: recipient.church.adminMemberId,
          type: isFlagged ? 'direct_message_flagged_pending' : 'direct_message_pending_approval',
          subjectType: 'direct_message',
          subjectId: message.id,
          title: isFlagged
            ? 'Flagged Member Message Awaiting Approval'
            : 'Member Message Awaiting Approval',
          body: isFlagged
            ? `A message for ${recipient.firstName} ${recipient.surname} matched flagged keywords (${matchedKeywords.join(', ')}) and requires your review.`
            : `A new message for ${recipient.firstName} ${recipient.surname} is awaiting your approval before inbox delivery.`,
        },
      });
    }

    return message;
  }

  /**
   * Recipient's Inbox: returns ONLY messages approved by the Church Admin (or Platform Admin).
   */
  async getMyInbox(member: AuthenticatedUser, query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = {
      recipientId: member.id,
      status: DirectMessageStatus.approved,
      deletedAt: null,
    };

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.directMessage.findMany({
        where,
        include: {
          sender: { select: MEMBER_SUMMARY_SELECT },
          church: { select: { id: true, name: true } },
        },
        orderBy: { deliveredAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.directMessage.count({ where }),
      this.prisma.directMessage.count({ where: { ...where, readAt: null } }),
    ]);

    return {
      data: items,
      meta: {
        ...buildPaginationMeta(total, page, limit),
        unreadCount,
      },
    };
  }

  /**
   * Sender's Outbox: returns messages sent by the current member with approval statuses.
   */
  async getMySentMessages(member: AuthenticatedUser, query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = {
      senderId: member.id,
      deletedAt: null,
    };

    const [items, total] = await Promise.all([
      this.prisma.directMessage.findMany({
        where,
        include: {
          recipient: { select: MEMBER_SUMMARY_SELECT },
          church: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.directMessage.count({ where }),
    ]);

    return {
      data: items,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  /**
   * Read a single message with strict access checks.
   */
  async getMessageById(messageId: string, actor: AuthenticatedUser) {
    const message = await this.prisma.directMessage.findFirst({
      where: { id: messageId, deletedAt: null },
      include: {
        sender: { select: MEMBER_SUMMARY_SELECT },
        recipient: { select: MEMBER_SUMMARY_SELECT },
        reviewedBy: { select: MEMBER_SUMMARY_SELECT },
        church: { select: { id: true, name: true, state: true, lga: true } },
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    const isSender = message.senderId === actor.id;
    const isApprovedRecipient =
      message.recipientId === actor.id && message.status === DirectMessageStatus.approved;
    const isChurchAdmin = actor.administeredChurchIds.includes(message.churchId);

    if (!actor.isPlatformAdmin && !isChurchAdmin && !isSender && !isApprovedRecipient) {
      throw new ForbiddenException('You do not have permission to view this message.');
    }

    return message;
  }

  /**
   * Mark an approved inbox message as read by the recipient.
   */
  async markAsRead(messageId: string, member: AuthenticatedUser) {
    const message = await this.prisma.directMessage.findFirst({
      where: {
        id: messageId,
        recipientId: member.id,
        status: DirectMessageStatus.approved,
        deletedAt: null,
      },
    });

    if (!message) {
      throw new NotFoundException('Approved inbox message not found.');
    }

    return this.prisma.directMessage.update({
      where: { id: message.id },
      data: { readAt: message.readAt ?? new Date() },
    });
  }

  /**
   * Church Admin approval queue: pending messages for the admin's church(es)
   * (Platform Admin can view all churches or filter by churchId).
   */
  async getApprovalQueue(actor: AuthenticatedUser, query: FilterMessagesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = {
      status: DirectMessageStatus.pending_approval,
      deletedAt: null,
    };

    if (actor.isPlatformAdmin) {
      if (query.churchId) {
        where.churchId = query.churchId;
      }
    } else {
      if (!actor.administeredChurchIds.length) {
        throw new ForbiddenException('You are not assigned as a Church Admin for any church.');
      }
      if (query.churchId && !actor.administeredChurchIds.includes(query.churchId)) {
        throw new ForbiddenException('You can only view the approval queue for your assigned church.');
      }
      where.churchId = query.churchId ? query.churchId : { in: actor.administeredChurchIds };
    }

    if (query.flaggedOnly) {
      where.isFlagged = true;
    }

    if (query.search?.trim()) {
      where.OR = [
        { subject: { contains: query.search.trim(), mode: 'insensitive' } },
        { body: { contains: query.search.trim(), mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.directMessage.findMany({
        where,
        include: {
          sender: { select: MEMBER_SUMMARY_SELECT },
          recipient: { select: MEMBER_SUMMARY_SELECT },
          church: { select: { id: true, name: true, state: true, lga: true } },
        },
        orderBy: [{ isFlagged: 'desc' }, { createdAt: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.directMessage.count({ where }),
    ]);

    return {
      data: items,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  /**
   * Approve a pending message so it enters the recipient member's inbox.
   */
  async approveMessage(
    messageId: string,
    actor: AuthenticatedUser,
    dto: ApproveDirectMessageDto,
  ) {
    const message = await this.prisma.directMessage.findFirst({
      where: { id: messageId, deletedAt: null },
      include: {
        sender: { select: { id: true, firstName: true, surname: true } },
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    this.assertCanReviewChurch(actor, message.churchId);

    if (message.status !== DirectMessageStatus.pending_approval) {
      throw new BadRequestException(`Message has already been ${message.status}.`);
    }

    const now = new Date();
    const updated = await this.prisma.directMessage.update({
      where: { id: message.id },
      data: {
        status: DirectMessageStatus.approved,
        reviewedById: actor.id,
        reviewedAt: now,
        reviewNote: dto.reviewNote?.trim() || null,
        deliveredAt: now,
      },
      include: {
        sender: { select: MEMBER_SUMMARY_SELECT },
        recipient: { select: MEMBER_SUMMARY_SELECT },
        reviewedBy: { select: MEMBER_SUMMARY_SELECT },
        church: { select: { id: true, name: true } },
      },
    });

    await Promise.all([
      this.prisma.notification.create({
        data: {
          memberId: message.recipientId,
          type: 'direct_message_received',
          subjectType: 'direct_message',
          subjectId: message.id,
          title: 'New Inbox Message',
          body: `You received a new message from ${message.sender.firstName} ${message.sender.surname}.`,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'direct_message.approved',
          entityType: 'direct_message',
          entityId: message.id,
          metadata: {
            churchId: message.churchId,
            isFlagged: message.isFlagged,
            matchedKeywords: message.matchedKeywords,
          },
        },
      }),
    ]);

    return updated;
  }

  /**
   * Reject a pending message; it never enters the recipient's inbox.
   */
  async rejectMessage(
    messageId: string,
    actor: AuthenticatedUser,
    dto: RejectDirectMessageDto,
  ) {
    const message = await this.prisma.directMessage.findFirst({
      where: { id: messageId, deletedAt: null },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    this.assertCanReviewChurch(actor, message.churchId);

    if (message.status !== DirectMessageStatus.pending_approval) {
      throw new BadRequestException(`Message has already been ${message.status}.`);
    }

    const updated = await this.prisma.directMessage.update({
      where: { id: message.id },
      data: {
        status: DirectMessageStatus.rejected,
        reviewedById: actor.id,
        reviewedAt: new Date(),
        rejectionReason: dto.reason.trim(),
      },
      include: {
        sender: { select: MEMBER_SUMMARY_SELECT },
        recipient: { select: MEMBER_SUMMARY_SELECT },
        reviewedBy: { select: MEMBER_SUMMARY_SELECT },
        church: { select: { id: true, name: true } },
      },
    });

    await Promise.all([
      this.prisma.notification.create({
        data: {
          memberId: message.senderId,
          type: 'direct_message_rejected',
          subjectType: 'direct_message',
          subjectId: message.id,
          title: 'Message Not Approved',
          body: `Your message was not approved for delivery: ${dto.reason.trim()}`,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'direct_message.rejected',
          entityType: 'direct_message',
          entityId: message.id,
          metadata: {
            churchId: message.churchId,
            reason: dto.reason.trim(),
            isFlagged: message.isFlagged,
            matchedKeywords: message.matchedKeywords,
          },
        },
      }),
    ]);

    return updated;
  }

  /**
   * General Admin (Platform Admin) global oversight: view all messages across the entire platform.
   */
  async listAllMessagesForPlatformAdmin(query: FilterMessagesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = { deletedAt: null };

    if (query.churchId) where.churchId = query.churchId;
    if (query.status) where.status = query.status;
    if (query.flaggedOnly) where.isFlagged = true;
    if (query.search?.trim()) {
      where.OR = [
        { subject: { contains: query.search.trim(), mode: 'insensitive' } },
        { body: { contains: query.search.trim(), mode: 'insensitive' } },
      ];
    }

    const [items, total, flaggedCount, pendingCount] = await Promise.all([
      this.prisma.directMessage.findMany({
        where,
        include: {
          sender: { select: MEMBER_SUMMARY_SELECT },
          recipient: { select: MEMBER_SUMMARY_SELECT },
          reviewedBy: { select: MEMBER_SUMMARY_SELECT },
          church: { select: { id: true, name: true, state: true, lga: true } },
        },
        orderBy: [{ isFlagged: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.directMessage.count({ where }),
      this.prisma.directMessage.count({ where: { deletedAt: null, isFlagged: true } }),
      this.prisma.directMessage.count({
        where: { deletedAt: null, status: DirectMessageStatus.pending_approval },
      }),
    ]);

    return {
      data: items,
      meta: {
        ...buildPaginationMeta(total, page, limit),
        flaggedCount,
        pendingCount,
      },
    };
  }

  // ============================================================================
  // PLATFORM-WIDE FLAGGED KEYWORDS MANAGEMENT
  // ============================================================================

  async listFlaggedKeywords() {
    return this.prisma.flaggedKeyword.findMany({
      include: {
        createdBy: { select: { id: true, firstName: true, surname: true } },
      },
      orderBy: [{ isActive: 'desc' }, { severity: 'desc' }, { keyword: 'asc' }],
    });
  }

  async createFlaggedKeyword(actor: AuthenticatedUser, dto: CreateFlaggedKeywordDto) {
    const normalized = dto.keyword.trim().toLowerCase();
    const existing = await this.prisma.flaggedKeyword.findUnique({
      where: { keyword: normalized },
    });

    if (existing) {
      throw new ConflictException(`Flagged keyword "${normalized}" already exists.`);
    }

    const created = await this.prisma.flaggedKeyword.create({
      data: {
        keyword: normalized,
        severity: dto.severity ?? KeywordSeverity.medium,
        isActive: true,
        createdById: actor.id,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'flagged_keyword.created',
        entityType: 'flagged_keyword',
        entityId: created.id,
        metadata: { keyword: created.keyword, severity: created.severity },
      },
    });

    return created;
  }

  async updateFlaggedKeyword(
    keywordId: string,
    actor: AuthenticatedUser,
    dto: UpdateFlaggedKeywordDto,
  ) {
    const existing = await this.prisma.flaggedKeyword.findUnique({ where: { id: keywordId } });
    if (!existing) {
      throw new NotFoundException('Flagged keyword not found.');
    }

    const updated = await this.prisma.flaggedKeyword.update({
      where: { id: keywordId },
      data: {
        severity: dto.severity ?? existing.severity,
        isActive: dto.isActive ?? existing.isActive,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'flagged_keyword.updated',
        entityType: 'flagged_keyword',
        entityId: updated.id,
        metadata: { keyword: updated.keyword, severity: updated.severity, isActive: updated.isActive },
      },
    });

    return updated;
  }

  async deleteFlaggedKeyword(keywordId: string, actor: AuthenticatedUser) {
    const existing = await this.prisma.flaggedKeyword.findUnique({ where: { id: keywordId } });
    if (!existing) {
      throw new NotFoundException('Flagged keyword not found.');
    }

    await this.prisma.flaggedKeyword.delete({ where: { id: keywordId } });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'flagged_keyword.deleted',
        entityType: 'flagged_keyword',
        entityId: keywordId,
        metadata: { keyword: existing.keyword },
      },
    });

    return { deleted: true, id: keywordId, keyword: existing.keyword };
  }

  private assertCanReviewChurch(actor: AuthenticatedUser, churchId: string) {
    if (actor.isPlatformAdmin) {
      return;
    }
    if (!actor.administeredChurchIds.includes(churchId)) {
      throw new ForbiddenException(
        'Only the Church Admin for the recipient church (or Platform Admin) can review this message.',
      );
    }
  }
}
