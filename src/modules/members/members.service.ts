import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AlbumStatus,
  Audience,
  ChurchStatus,
  MediaItemType,
  MediaVerificationStatus,
  PhotoStatus,
  PostStatus,
  ProfileVisibility,
  ResourceStatus,
  VerificationState,
} from '@prisma/client';
import * as fs from 'fs/promises';
import * as path from 'path';
import sharp from 'sharp';
import type { Response } from 'express';
import {
  MEDIA_STORAGE_ROOT,
  resolveSafeStoragePath,
  validateJpegOrPngImage,
} from '../events/gallery/media-processor.util';
import { PrismaService } from '../../database/prisma.service';
import {
  ChangeChurchDto,
  FilterMembersDto,
  SocialLinkDto,
  SuspendMemberDto,
  TogglePrivacyDto,
  UpdateProfileDto,
} from './dto/member.dto';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { calculateAge, serializeMember } from '../../common/utils/privacy.util';
import { buildPaginationMeta } from '../../common/utils/pagination.util';
import { ROLES } from '../../common/constants/roles.constant';
import * as bcrypt from 'bcryptjs';

const DEFAULT_RESET_PASSWORD = 'NKST_123456_USR';

@Injectable()
export class MembersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Admin directory listing of members:
   * - Platform Admin sees all members across all churches (with optional churchId filter).
   * - Church Admin sees ONLY members belonging to their administered church(es).
   * Sorted with admins first (Platform Admin -> Church Admin -> Group Admin -> Member), then by name.
   */
  async listMembers(query: FilterMembersDto, actor: AuthenticatedUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const where: any = { deletedAt: null };

    if (!actor.isPlatformAdmin) {
      const allowedChurchIds =
        actor.administeredChurchIds.length > 0
          ? actor.administeredChurchIds
          : [actor.churchId];
      where.churchId = { in: allowedChurchIds };
    } else if (query.churchId) {
      where.churchId = query.churchId;
    }

    if (query.verificationState) {
      where.verificationState = query.verificationState;
    }

    if (query.verificationPathway) {
      where.verificationRequests = {
        some: {
          pathway: query.verificationPathway,
          status: { in: ['submitted', 'ready_for_review'] },
        },
      };
    }

    if (query.employmentStatus) {
      where.employmentStatus = query.employmentStatus;
    }

    if (query.industryId) {
      where.memberIndustries = { some: { industryId: query.industryId } };
    }

    if (query.skillId) {
      where.memberSkills = { some: { skillId: query.skillId } };
    }

    if (query.search) {
      where.OR = [
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { middleName: { contains: query.search, mode: 'insensitive' } },
        { surname: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const allMatched = await this.prisma.member.findMany({
      where,
      include: {
        church: {
          select: { id: true, name: true, state: true, lga: true, adminMemberId: true },
        },
        administeredChurches: { select: { id: true } },
        memberRoles: { include: { role: { select: { name: true } } } },
        groupMemberships: { where: { role: 'admin' }, select: { groupId: true } },
        memberIndustries: {
          include: { industry: { select: { id: true, name: true } } },
        },
        memberSkills: {
          include: { skill: { select: { id: true, name: true, category: true } } },
        },
        verificationRequests: {
          where: { status: { in: ['submitted', 'ready_for_review'] } },
          select: { id: true, pathway: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: [{ firstName: 'asc' }, { surname: 'asc' }],
    });

    const getPriority = (m: (typeof allMatched)[number]) => {
      if (m.isPlatformAdmin) return 0;
      const isChurchAdmin =
        m.administeredChurches.length > 0 ||
        m.church?.adminMemberId === m.id ||
        m.memberRoles.some((mr) => mr.role.name === ROLES.CHURCH_ADMIN);
      if (isChurchAdmin) return 1;
      const isGroupAdmin =
        m.groupMemberships.length > 0 ||
        m.memberRoles.some((mr) => mr.role.name === ROLES.GROUP_ADMIN);
      if (isGroupAdmin) return 2;
      return 3;
    };

    allMatched.sort((a, b) => {
      const diff = getPriority(a) - getPriority(b);
      if (diff !== 0) return diff;
      const nameA = `${a.firstName} ${a.surname}`.toLowerCase();
      const nameB = `${b.firstName} ${b.surname}`.toLowerCase();
      return nameA.localeCompare(nameB);
    });

    const total = allMatched.length;
    const paged = allMatched.slice((page - 1) * limit, page * limit);

    return {
      data: paged.map((m) => {
        const roleSet = new Set<string>([ROLES.MEMBER]);
        m.memberRoles.forEach((mr) => roleSet.add(mr.role.name));
        if (m.isPlatformAdmin) roleSet.add(ROLES.PLATFORM_ADMIN);
        if (m.administeredChurches.length > 0 || m.church?.adminMemberId === m.id) {
          roleSet.add(ROLES.CHURCH_ADMIN);
        }
        if (m.groupMemberships.length > 0) roleSet.add(ROLES.GROUP_ADMIN);

        return {
          ...serializeMember(m, actor),
          roles: Array.from(roleSet),
        };
      }),
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async getMyProfile(user: AuthenticatedUser) {
    const member = await this.prisma.member.findUnique({
      where: { id: user.id },
      include: {
        church: true,
        socialLinks: true,
        memberIndustries: {
          include: { industry: { select: { id: true, name: true } } },
        },
        memberSkills: {
          include: { skill: { select: { id: true, name: true, category: true } } },
        },
        verificationRequests: {
          where: { status: { in: ['submitted', 'ready_for_review'] } },
          select: { id: true, pathway: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    if (!member) throw new NotFoundException('Member not found');
    return {
      ...serializeMember(member, user),
      roles: user.roles,
      administeredChurchIds: user.administeredChurchIds,
      regionId: user.regionId ?? member.church?.regionId ?? null,
    };
  }

  /**
   * PRO-01..04, PRIV-01..05: Member profile page with strict privacy masking
   * and community section listing only items visible to the viewer.
   */
  async getMemberProfile(memberId: string, viewer?: AuthenticatedUser) {
    const member = await this.prisma.member.findFirst({
      where: { id: memberId, deletedAt: null, deactivatedAt: null },
      include: {
        church: true,
        socialLinks: true,
        memberIndustries: {
          include: { industry: { select: { id: true, name: true } } },
        },
        memberSkills: {
          include: { skill: { select: { id: true, name: true, category: true } } },
        },
        verificationRequests: {
          where: { status: { in: ['submitted', 'ready_for_review'] } },
          select: { id: true, pathway: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    if (!member) throw new NotFoundException('Member not found');

    const isSelf = viewer?.id === memberId;
    const isPlatformAdmin = Boolean(viewer?.isPlatformAdmin);
    const isOwnChurchAdmin = Boolean(
      viewer?.administeredChurchIds?.includes(member.churchId),
    );
    const isRestricted =
      member.profileVisibility === ProfileVisibility.private &&
      !isSelf &&
      !isPlatformAdmin &&
      !isOwnChurchAdmin;

    if (isRestricted) {
      return {
        restricted: true,
        profile: serializeMember(member, viewer),
        community: {
          posts: [],
          groups: [],
          resources: [],
          photos: [],
        },
      };
    }

    const isBlockedUser =
      member.verificationState === VerificationState.suspended &&
      typeof member.suspensionReason === 'string' &&
      member.suspensionReason.startsWith('[BLOCKED]');

    const [approvedPosts, publicGroups, approvedResources, visiblePhotos] =
      await Promise.all([
        this.prisma.post.findMany({
          where: {
            authorId: memberId,
            status: PostStatus.approved,
            deletedAt: null,
            ...(viewer?.id === memberId || viewer?.isPlatformAdmin
              ? {}
              : {
                  OR: [
                    { audience: Audience.general },
                    ...(viewer
                      ? [{ audience: Audience.church, audienceChurchId: viewer.churchId }]
                      : []),
                  ],
                }),
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
        this.prisma.groupMember.findMany({
          where: {
            memberId,
            group: { visibility: 'public', status: 'active', deletedAt: null },
          },
          include: { group: { select: { id: true, name: true, scope: true, visibility: true } } },
        }),
        this.prisma.resource.findMany({
          where: { ownerId: memberId, status: ResourceStatus.approved, deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
        isBlockedUser && !isSelf && !isPlatformAdmin && !isOwnChurchAdmin
          ? Promise.resolve([])
          : this.prisma.photo.findMany({
              where: {
                uploaderId: memberId,
                deletedAt: null,
                mediaType: MediaItemType.IMAGE,
                ...(isSelf || isPlatformAdmin || isOwnChurchAdmin
                  ? {}
                  : {
                      status: PhotoStatus.approved,
                      verificationStatus: MediaVerificationStatus.VERIFIED,
                      OR: [
                        { albumId: null },
                        { album: { status: AlbumStatus.ACTIVE, deletedAt: null } },
                      ],
                    }),
              },
              orderBy: { createdAt: 'desc' },
              take: 10,
            }),
      ]);

    const serializedPhotos = visiblePhotos.map((p) => ({
      id: p.id,
      albumId: p.albumId,
      churchId: p.churchId,
      uploaderId: p.uploaderId,
      mediaType: p.mediaType,
      fileUrl: p.processedFileKey
        ? `/api/v1/gallery/media/${p.id}/file?variant=processed`
        : p.fileUrl,
      thumbnailUrl: p.processedFileKey
        ? `/api/v1/gallery/media/${p.id}/file?variant=thumbnail`
        : p.fileUrl,
      caption: p.caption,
      category: p.category,
      eventName: p.eventName,
      hasMinors: p.hasMinors,
      status: p.status,
      verificationStatus: p.verificationStatus,
      rejectionReason: p.rejectionReason,
      allowDownload: !p.hasMinors,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    return {
      restricted: false,
      profile: serializeMember(member, viewer),
      community: {
        posts: approvedPosts,
        groups: publicGroups.map((gm) => gm.group),
        resources: approvedResources,
        photos: serializedPhotos,
      },
    };
  }

  private async syncProfessionalProfile(
    memberId: string,
    dto: UpdateProfileDto,
  ): Promise<void> {
    if (dto.industryIds !== undefined) {
      if (dto.industryIds.length > 0) {
        const count = await this.prisma.industry.count({
          where: { id: { in: dto.industryIds }, isActive: true },
        });
        if (count !== dto.industryIds.length) {
          throw new BadRequestException('One or more selected industries are invalid or inactive.');
        }
      }
      await this.prisma.$transaction([
        this.prisma.memberIndustry.deleteMany({ where: { memberId } }),
        ...(dto.industryIds.length > 0
          ? [
              this.prisma.memberIndustry.createMany({
                data: dto.industryIds.map((industryId) => ({ memberId, industryId })),
              }),
            ]
          : []),
      ]);
    }

    if (dto.skills !== undefined) {
      const uniqueSkillIds = Array.from(new Set(dto.skills.map((s) => s.skillId)));
      if (uniqueSkillIds.length > 0) {
        const count = await this.prisma.skill.count({
          where: { id: { in: uniqueSkillIds }, isActive: true },
        });
        if (count !== uniqueSkillIds.length) {
          throw new BadRequestException('One or more selected skills are invalid or inactive.');
        }
      }
      await this.prisma.$transaction([
        this.prisma.memberSkill.deleteMany({ where: { memberId } }),
        ...(uniqueSkillIds.length > 0
          ? [
              this.prisma.memberSkill.createMany({
                data: uniqueSkillIds.map((skillId) => {
                  const item = dto.skills!.find((s) => s.skillId === skillId)!;
                  return {
                    memberId,
                    skillId,
                    experienceLevel: item.experienceLevel ?? null,
                    yearsOfExperience: item.yearsOfExperience ?? null,
                    certifications: item.certifications?.trim() || null,
                    description: item.description?.trim() || null,
                  };
                }),
              }),
            ]
          : []),
      ]);
    }
  }

  /**
   * PRO-01, GRP-09: Update own profile and re-evaluate group eligibility if gender/DOB changed.
   */
  async updateMyProfile(user: AuthenticatedUser, dto: UpdateProfileDto) {
    await this.syncProfessionalProfile(user.id, dto);

    const updated = await this.prisma.member.update({
      where: { id: user.id },
      data: {
        ...(dto.firstName !== undefined ? { firstName: dto.firstName } : {}),
        ...(dto.middleName !== undefined ? { middleName: dto.middleName } : {}),
        ...(dto.surname !== undefined ? { surname: dto.surname } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio } : {}),
        ...(dto.photoUrl !== undefined ? { photoUrl: dto.photoUrl } : {}),
        ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
        ...(dto.dateOfBirth !== undefined ? { dateOfBirth: new Date(dto.dateOfBirth) } : {}),
        ...(dto.state !== undefined ? { state: dto.state } : {}),
        ...(dto.lga !== undefined ? { lga: dto.lga } : {}),
        ...(dto.residentialLocation !== undefined
          ? { residentialLocation: dto.residentialLocation }
          : {}),
        ...(dto.employmentStatus !== undefined
          ? { employmentStatus: dto.employmentStatus }
          : {}),
      },
      include: {
        church: true,
        socialLinks: true,
        memberIndustries: {
          include: { industry: { select: { id: true, name: true } } },
        },
        memberSkills: {
          include: { skill: { select: { id: true, name: true, category: true } } },
        },
        verificationRequests: {
          where: { status: { in: ['submitted', 'ready_for_review'] } },
          select: { id: true, pathway: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    const removedGroups = await this.enforceGroupEligibilityAfterProfileChange(updated);

    return {
      profile: serializeMember(updated, user),
      removedFromIneligibleGroups: removedGroups,
    };
  }

  /**
   * PRIV-01, PRIV-02: Toggle public/private visibility immediately.
   */
  async togglePrivacy(user: AuthenticatedUser, dto: TogglePrivacyDto) {
    const updated = await this.prisma.member.update({
      where: { id: user.id },
      data: { profileVisibility: dto.profileVisibility },
      include: { church: true, socialLinks: true },
    });

    return serializeMember(updated, user);
  }

  async addSocialLink(user: AuthenticatedUser, dto: SocialLinkDto) {
    return this.prisma.memberSocialLink.create({
      data: {
        memberId: user.id,
        label: dto.label,
        url: dto.url,
      },
    });
  }

  async deleteSocialLink(user: AuthenticatedUser, linkId: string) {
    const link = await this.prisma.memberSocialLink.findFirst({
      where: { id: linkId, memberId: user.id },
    });
    if (!link) throw new NotFoundException('Social link not found');
    await this.prisma.memberSocialLink.delete({ where: { id: linkId } });
    return { deleted: true, id: linkId };
  }

  /**
   * PRO-05 & VER-09: Self-service church change.
   * - Resets church-level verification (pathways A, B, C) to pending_verification
   * - Retains platform-level verification (pathway D)
   * - Removes group memberships that no longer satisfy church restrictions
   */
  async changeChurch(user: AuthenticatedUser, dto: ChangeChurchDto) {
    const [member, newChurch] = await Promise.all([
      this.prisma.member.findUnique({ where: { id: user.id } }),
      this.prisma.church.findFirst({ where: { id: dto.churchId, deletedAt: null } }),
    ]);

    if (!member) throw new NotFoundException('Member not found');
    if (!newChurch) throw new NotFoundException('Target church not found');
    if (newChurch.status !== ChurchStatus.active) {
      throw new BadRequestException('Cannot transfer to an inactive church (CHR-07)');
    }
    if (member.churchId === newChurch.id) {
      throw new BadRequestException('You are already affiliated with this church');
    }

    const nextVerificationState =
      member.verificationState === VerificationState.verified && !member.platformVerified
        ? VerificationState.pending_verification
        : member.verificationState;

    const updated = await this.prisma.member.update({
      where: { id: user.id },
      data: {
        churchId: newChurch.id,
        verificationState: nextVerificationState,
      },
      include: { church: true, socialLinks: true },
    });

    const removedGroups = await this.enforceGroupEligibilityAfterProfileChange(updated);

    return {
      profile: serializeMember(updated, user),
      verificationReset: nextVerificationState !== member.verificationState,
      platformVerificationRetained: member.platformVerified,
      removedFromIneligibleGroups: removedGroups,
    };
  }

  /**
   * VER-08: Suspend a member with reason (Platform Admin or Member's Church Admin).
   */
  async suspendMember(targetId: string, dto: SuspendMemberDto, actor: AuthenticatedUser) {
    const target = await this.prisma.member.findFirst({ where: { id: targetId, deletedAt: null } });
    if (!target) throw new NotFoundException('Member not found');
    if (target.isPlatformAdmin) {
      throw new ForbiddenException('Cannot suspend the Platform Admin');
    }

    const canManage =
      actor.isPlatformAdmin || actor.administeredChurchIds.includes(target.churchId);
    if (!canManage) {
      throw new ForbiddenException('You can only suspend members of your own church');
    }

    const updated = await this.prisma.member.update({
      where: { id: targetId },
      data: {
        verificationState: VerificationState.suspended,
        suspensionReason: dto.reason,
        suspendedAt: new Date(),
        suspendedById: actor.id,
      },
    });

    await this.prisma.$transaction([
      this.prisma.notification.create({
        data: {
          memberId: targetId,
          type: 'account_suspended',
          subjectType: 'member',
          subjectId: targetId,
          title: 'Account Suspended',
          body: `Your account has been placed in read-only mode. Reason: ${dto.reason}`,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'member:suspend',
          entityType: 'member',
          entityId: targetId,
          metadata: { reason: dto.reason },
        },
      }),
    ]);

    return serializeMember(updated, actor);
  }

  /**
   * VER-08: Reinstate a suspended member.
   */
  async reinstateMember(targetId: string, actor: AuthenticatedUser) {
    const target = await this.prisma.member.findFirst({ where: { id: targetId, deletedAt: null } });
    if (!target) throw new NotFoundException('Member not found');

    const canManage =
      actor.isPlatformAdmin || actor.administeredChurchIds.includes(target.churchId);
    if (!canManage) {
      throw new ForbiddenException('You can only reinstate members of your own church');
    }

    const hasApprovedVerification = await this.prisma.verificationRequest.findFirst({
      where: { memberId: targetId, status: 'approved' },
    });

    const restoredState =
      target.platformVerified || hasApprovedVerification
        ? VerificationState.verified
        : VerificationState.registered;

    const updated = await this.prisma.member.update({
      where: { id: targetId },
      data: {
        verificationState: restoredState,
        suspensionReason: null,
        suspendedAt: null,
        suspendedById: null,
      },
    });

    await this.prisma.$transaction([
      this.prisma.notification.create({
        data: {
          memberId: targetId,
          type: 'account_reinstated',
          subjectType: 'member',
          subjectId: targetId,
          title: 'Account Reinstated',
          body: 'Your account suspension has been lifted.',
        },
      }),
      this.prisma.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'member:reinstate',
          entityType: 'member',
          entityId: targetId,
          metadata: { restoredState },
        },
      }),
    ]);

    return serializeMember(updated, actor);
  }

  /**
   * GRP-09: Re-evaluate group memberships whenever church, gender, or DOB changes.
   */
  private async enforceGroupEligibilityAfterProfileChange(member: {
    id: string;
    churchId: string;
    gender: string;
    dateOfBirth: Date;
    verificationState: VerificationState;
  }) {
    const memberships = await this.prisma.groupMember.findMany({
      where: { memberId: member.id },
      include: {
        group: { include: { allowedChurches: true } },
      },
    });

    const age = calculateAge(member.dateOfBirth);
    const removedGroupIds: string[] = [];

    for (const gm of memberships) {
      const g = gm.group;
      let eligible = true;

      if (g.genderRestriction !== 'any' && g.genderRestriction !== member.gender) eligible = false;
      if (g.minAge !== null && age < g.minAge) eligible = false;
      if (g.maxAge !== null && age > g.maxAge) eligible = false;
      if (g.verifiedOnly && member.verificationState !== VerificationState.verified) {
        eligible = false;
      }
      if (g.allowedChurches.length > 0) {
        const allowed = g.allowedChurches.some((ac) => ac.churchId === member.churchId);
        if (!allowed) eligible = false;
      } else if (g.scope === 'church' && g.churchId && g.churchId !== member.churchId) {
        eligible = false;
      }

      if (!eligible) {
        await this.prisma.groupMember.delete({ where: { id: gm.id } });
        await this.prisma.notification.create({
          data: {
            memberId: member.id,
            type: 'group_removed_ineligible',
            subjectType: 'group',
            subjectId: g.id,
            title: `Removed from ${g.name}`,
            body: 'Your profile update means you no longer meet the eligibility rules for this group.',
          },
        });
        removedGroupIds.push(g.id);
      }
    }

    return removedGroupIds;
  }

  /**
   * Branch-scoped member edit for Church Admins, branch.super_admin, or position holders with `members.edit`.
   */
  async updateMemberByBranchLeader(
    memberId: string,
    dto: UpdateProfileDto,
    actor: AuthenticatedUser,
  ) {
    const target = await this.prisma.member.findFirst({
      where: { id: memberId, deletedAt: null },
    });
    if (!target) throw new NotFoundException('Member not found');

    if (!actor.isPlatformAdmin) {
      const allowedBranchId =
        actor.administeredChurchIds.length > 0 ? actor.administeredChurchIds[0] : actor.churchId;
      if (target.churchId !== allowedBranchId) {
        throw new ForbiddenException('You can only edit members belonging to your own church');
      }
    }

    await this.syncProfessionalProfile(memberId, dto);

    const updated = await this.prisma.member.update({
      where: { id: memberId },
      data: {
        ...(dto.firstName !== undefined ? { firstName: dto.firstName } : {}),
        ...(dto.middleName !== undefined ? { middleName: dto.middleName } : {}),
        ...(dto.surname !== undefined ? { surname: dto.surname } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio } : {}),
        ...(dto.state !== undefined ? { state: dto.state } : {}),
        ...(dto.lga !== undefined ? { lga: dto.lga } : {}),
        ...(dto.residentialLocation !== undefined
          ? { residentialLocation: dto.residentialLocation }
          : {}),
        ...(dto.photoUrl !== undefined ? { photoUrl: dto.photoUrl } : {}),
        ...(dto.employmentStatus !== undefined
          ? { employmentStatus: dto.employmentStatus }
          : {}),
      },
      include: {
        church: true,
        memberIndustries: {
          include: { industry: { select: { id: true, name: true } } },
        },
        memberSkills: {
          include: { skill: { select: { id: true, name: true, category: true } } },
        },
        verificationRequests: {
          where: { status: { in: ['submitted', 'ready_for_review'] } },
          select: { id: true, pathway: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'member.edited_by_leader',
        entityType: 'member',
        entityId: memberId,
        metadata: { churchId: target.churchId, updatedFields: Object.keys(dto) },
      },
    });

    return serializeMember(updated, actor);
  }

  async resetToDefaultPassword(memberId: string, actor: AuthenticatedUser) {
    const target = await this.prisma.member.findFirst({
      where: { id: memberId, deletedAt: null },
      include: { church: { select: { id: true, name: true } } },
    });
    if (!target) throw new NotFoundException('Member not found');

    if (!actor.isPlatformAdmin) {
      const allowedBranchId =
        actor.administeredChurchIds.length > 0 ? actor.administeredChurchIds[0] : actor.churchId;
      if (target.churchId !== allowedBranchId) {
        throw new ForbiddenException(
          'You can only reset passwords for members belonging to your own church',
        );
      }
    }

    const passwordHash = await bcrypt.hash(DEFAULT_RESET_PASSWORD, 12);

    await this.prisma.$transaction([
      this.prisma.member.update({
        where: { id: target.id },
        data: { passwordHash },
      }),
      this.prisma.session.updateMany({
        where: { memberId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.notification.create({
        data: {
          memberId: target.id,
          type: 'password_reset_by_admin',
          subjectType: 'member',
          subjectId: target.id,
          title: 'Password Reset by Administrator',
          body: 'An administrator has reset your password to the temporary default. Sign in to set a new password.',
        },
      }),
      this.prisma.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'member.password_reset_default',
          entityType: 'member',
          entityId: target.id,
          metadata: { churchId: target.churchId },
        },
      }),
    ]);

    return {
      reset: true,
      memberId: target.id,
      fullName: `${target.firstName} ${target.surname}`.trim(),
      email: target.email,
      phone: target.phone,
      temporaryPassword: DEFAULT_RESET_PASSWORD,
    };
  }

  async uploadMyAvatar(
    user: AuthenticatedUser,
    file?: { originalname: string; mimetype: string; buffer: Buffer },
  ) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Please select an image file to upload.');
    }

    await validateJpegOrPngImage(file.buffer, file.mimetype, file.originalname);

    let jpegBuffer: Buffer;
    try {
      jpegBuffer = await sharp(file.buffer, { failOn: 'error' })
        .rotate()
        .resize(512, 512, { fit: 'cover' })
        .jpeg({ quality: 85 })
        .toBuffer();
    } catch {
      throw new BadRequestException('Invalid or corrupted image file.');
    }

    const relKey = path.join('avatars', `${user.id}.jpg`).replace(/\\/g, '/');
    const absDir = path.join(MEDIA_STORAGE_ROOT, 'avatars');
    await fs.mkdir(absDir, { recursive: true });
    await fs.writeFile(resolveSafeStoragePath(relKey), jpegBuffer);

    const photoUrl = `/api/v1/members/${user.id}/avatar?v=${Date.now()}`;
    const updated = await this.prisma.member.update({
      where: { id: user.id },
      data: { photoUrl },
      include: {
        church: true,
        socialLinks: true,
        memberIndustries: {
          include: { industry: { select: { id: true, name: true } } },
        },
        memberSkills: {
          include: { skill: { select: { id: true, name: true, category: true } } },
        },
        verificationRequests: {
          where: { status: { in: ['submitted', 'ready_for_review'] } },
          select: { id: true, pathway: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    return serializeMember(updated, user);
  }

  async sendMemberAvatar(
    memberId: string,
    res: Response,
    viewer?: AuthenticatedUser,
  ) {
    const member = await this.prisma.member.findFirst({
      where: { id: memberId, deletedAt: null, deactivatedAt: null },
      select: { id: true, churchId: true, profileVisibility: true, photoUrl: true },
    });
    if (!member) {
      throw new NotFoundException('Member not found');
    }

    const isSelf = viewer?.id === memberId;
    const isPlatformAdmin = Boolean(viewer?.isPlatformAdmin);
    const isOwnChurchAdmin = Boolean(
      viewer?.administeredChurchIds?.includes(member.churchId),
    );
    if (
      member.profileVisibility === ProfileVisibility.private &&
      !isSelf &&
      !isPlatformAdmin &&
      !isOwnChurchAdmin
    ) {
      throw new ForbiddenException('This profile picture is private.');
    }

    const absPath = resolveSafeStoragePath(
      path.join('avatars', `${member.id}.jpg`).replace(/\\/g, '/'),
    );
    try {
      await fs.access(absPath);
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.sendFile(absPath);
    } catch {
      throw new NotFoundException('Profile picture not uploaded');
    }
  }
}
