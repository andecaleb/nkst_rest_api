"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MembersService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const fs = __importStar(require("fs/promises"));
const path = __importStar(require("path"));
const sharp_1 = __importDefault(require("sharp"));
const media_processor_util_1 = require("../events/gallery/media-processor.util");
const prisma_service_1 = require("../../database/prisma.service");
const privacy_util_1 = require("../../common/utils/privacy.util");
const pagination_util_1 = require("../../common/utils/pagination.util");
const roles_constant_1 = require("../../common/constants/roles.constant");
const bcrypt = __importStar(require("bcryptjs"));
const DEFAULT_RESET_PASSWORD = 'NKST_123456_USR';
let MembersService = class MembersService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async listMembers(query, actor) {
        const page = query.page ?? 1;
        const limit = query.limit ?? 25;
        const where = { deletedAt: null };
        if (!actor.isPlatformAdmin) {
            const allowedChurchIds = actor.administeredChurchIds.length > 0
                ? actor.administeredChurchIds
                : [actor.churchId];
            where.churchId = { in: allowedChurchIds };
        }
        else if (query.churchId) {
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
        const getPriority = (m) => {
            if (m.isPlatformAdmin)
                return 0;
            const isChurchAdmin = m.administeredChurches.length > 0 ||
                m.church?.adminMemberId === m.id ||
                m.memberRoles.some((mr) => mr.role.name === roles_constant_1.ROLES.CHURCH_ADMIN);
            if (isChurchAdmin)
                return 1;
            const isGroupAdmin = m.groupMemberships.length > 0 ||
                m.memberRoles.some((mr) => mr.role.name === roles_constant_1.ROLES.GROUP_ADMIN);
            if (isGroupAdmin)
                return 2;
            return 3;
        };
        allMatched.sort((a, b) => {
            const diff = getPriority(a) - getPriority(b);
            if (diff !== 0)
                return diff;
            const nameA = `${a.firstName} ${a.surname}`.toLowerCase();
            const nameB = `${b.firstName} ${b.surname}`.toLowerCase();
            return nameA.localeCompare(nameB);
        });
        const total = allMatched.length;
        const paged = allMatched.slice((page - 1) * limit, page * limit);
        return {
            data: paged.map((m) => {
                const roleSet = new Set([roles_constant_1.ROLES.MEMBER]);
                m.memberRoles.forEach((mr) => roleSet.add(mr.role.name));
                if (m.isPlatformAdmin)
                    roleSet.add(roles_constant_1.ROLES.PLATFORM_ADMIN);
                if (m.administeredChurches.length > 0 || m.church?.adminMemberId === m.id) {
                    roleSet.add(roles_constant_1.ROLES.CHURCH_ADMIN);
                }
                if (m.groupMemberships.length > 0)
                    roleSet.add(roles_constant_1.ROLES.GROUP_ADMIN);
                return {
                    ...(0, privacy_util_1.serializeMember)(m, actor),
                    roles: Array.from(roleSet),
                };
            }),
            meta: (0, pagination_util_1.buildPaginationMeta)(total, page, limit),
        };
    }
    async getMyProfile(user) {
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
        if (!member)
            throw new common_1.NotFoundException('Member not found');
        return (0, privacy_util_1.serializeMember)(member, user);
    }
    async getMemberProfile(memberId, viewer) {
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
        if (!member)
            throw new common_1.NotFoundException('Member not found');
        const isSelf = viewer?.id === memberId;
        const isPlatformAdmin = Boolean(viewer?.isPlatformAdmin);
        const isOwnChurchAdmin = Boolean(viewer?.administeredChurchIds?.includes(member.churchId));
        const isRestricted = member.profileVisibility === client_1.ProfileVisibility.private &&
            !isSelf &&
            !isPlatformAdmin &&
            !isOwnChurchAdmin;
        if (isRestricted) {
            return {
                restricted: true,
                profile: (0, privacy_util_1.serializeMember)(member, viewer),
                community: {
                    posts: [],
                    groups: [],
                    resources: [],
                    photos: [],
                },
            };
        }
        const isBlockedUser = member.verificationState === client_1.VerificationState.suspended &&
            typeof member.suspensionReason === 'string' &&
            member.suspensionReason.startsWith('[BLOCKED]');
        const [approvedPosts, publicGroups, approvedResources, visiblePhotos] = await Promise.all([
            this.prisma.post.findMany({
                where: {
                    authorId: memberId,
                    status: client_1.PostStatus.approved,
                    deletedAt: null,
                    ...(viewer?.id === memberId || viewer?.isPlatformAdmin
                        ? {}
                        : {
                            OR: [
                                { audience: client_1.Audience.general },
                                ...(viewer
                                    ? [{ audience: client_1.Audience.church, audienceChurchId: viewer.churchId }]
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
                where: { ownerId: memberId, status: client_1.ResourceStatus.approved, deletedAt: null },
                orderBy: { createdAt: 'desc' },
                take: 10,
            }),
            isBlockedUser && !isSelf && !isPlatformAdmin && !isOwnChurchAdmin
                ? Promise.resolve([])
                : this.prisma.photo.findMany({
                    where: {
                        uploaderId: memberId,
                        deletedAt: null,
                        mediaType: client_1.MediaItemType.IMAGE,
                        ...(isSelf || isPlatformAdmin || isOwnChurchAdmin
                            ? {}
                            : {
                                status: client_1.PhotoStatus.approved,
                                verificationStatus: client_1.MediaVerificationStatus.VERIFIED,
                                OR: [
                                    { albumId: null },
                                    { album: { status: client_1.AlbumStatus.ACTIVE, deletedAt: null } },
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
            profile: (0, privacy_util_1.serializeMember)(member, viewer),
            community: {
                posts: approvedPosts,
                groups: publicGroups.map((gm) => gm.group),
                resources: approvedResources,
                photos: serializedPhotos,
            },
        };
    }
    async syncProfessionalProfile(memberId, dto) {
        if (dto.industryIds !== undefined) {
            if (dto.industryIds.length > 0) {
                const count = await this.prisma.industry.count({
                    where: { id: { in: dto.industryIds }, isActive: true },
                });
                if (count !== dto.industryIds.length) {
                    throw new common_1.BadRequestException('One or more selected industries are invalid or inactive.');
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
                    throw new common_1.BadRequestException('One or more selected skills are invalid or inactive.');
                }
            }
            await this.prisma.$transaction([
                this.prisma.memberSkill.deleteMany({ where: { memberId } }),
                ...(uniqueSkillIds.length > 0
                    ? [
                        this.prisma.memberSkill.createMany({
                            data: uniqueSkillIds.map((skillId) => {
                                const item = dto.skills.find((s) => s.skillId === skillId);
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
    async updateMyProfile(user, dto) {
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
            profile: (0, privacy_util_1.serializeMember)(updated, user),
            removedFromIneligibleGroups: removedGroups,
        };
    }
    async togglePrivacy(user, dto) {
        const updated = await this.prisma.member.update({
            where: { id: user.id },
            data: { profileVisibility: dto.profileVisibility },
            include: { church: true, socialLinks: true },
        });
        return (0, privacy_util_1.serializeMember)(updated, user);
    }
    async addSocialLink(user, dto) {
        return this.prisma.memberSocialLink.create({
            data: {
                memberId: user.id,
                label: dto.label,
                url: dto.url,
            },
        });
    }
    async deleteSocialLink(user, linkId) {
        const link = await this.prisma.memberSocialLink.findFirst({
            where: { id: linkId, memberId: user.id },
        });
        if (!link)
            throw new common_1.NotFoundException('Social link not found');
        await this.prisma.memberSocialLink.delete({ where: { id: linkId } });
        return { deleted: true, id: linkId };
    }
    async changeChurch(user, dto) {
        const [member, newChurch] = await Promise.all([
            this.prisma.member.findUnique({ where: { id: user.id } }),
            this.prisma.church.findFirst({ where: { id: dto.churchId, deletedAt: null } }),
        ]);
        if (!member)
            throw new common_1.NotFoundException('Member not found');
        if (!newChurch)
            throw new common_1.NotFoundException('Target church not found');
        if (newChurch.status !== client_1.ChurchStatus.active) {
            throw new common_1.BadRequestException('Cannot transfer to an inactive church (CHR-07)');
        }
        if (member.churchId === newChurch.id) {
            throw new common_1.BadRequestException('You are already affiliated with this church');
        }
        const nextVerificationState = member.verificationState === client_1.VerificationState.verified && !member.platformVerified
            ? client_1.VerificationState.pending_verification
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
            profile: (0, privacy_util_1.serializeMember)(updated, user),
            verificationReset: nextVerificationState !== member.verificationState,
            platformVerificationRetained: member.platformVerified,
            removedFromIneligibleGroups: removedGroups,
        };
    }
    async suspendMember(targetId, dto, actor) {
        const target = await this.prisma.member.findFirst({ where: { id: targetId, deletedAt: null } });
        if (!target)
            throw new common_1.NotFoundException('Member not found');
        if (target.isPlatformAdmin) {
            throw new common_1.ForbiddenException('Cannot suspend the Platform Admin');
        }
        const canManage = actor.isPlatformAdmin || actor.administeredChurchIds.includes(target.churchId);
        if (!canManage) {
            throw new common_1.ForbiddenException('You can only suspend members of your own church');
        }
        const updated = await this.prisma.member.update({
            where: { id: targetId },
            data: {
                verificationState: client_1.VerificationState.suspended,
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
        return (0, privacy_util_1.serializeMember)(updated, actor);
    }
    async reinstateMember(targetId, actor) {
        const target = await this.prisma.member.findFirst({ where: { id: targetId, deletedAt: null } });
        if (!target)
            throw new common_1.NotFoundException('Member not found');
        const canManage = actor.isPlatformAdmin || actor.administeredChurchIds.includes(target.churchId);
        if (!canManage) {
            throw new common_1.ForbiddenException('You can only reinstate members of your own church');
        }
        const hasApprovedVerification = await this.prisma.verificationRequest.findFirst({
            where: { memberId: targetId, status: 'approved' },
        });
        const restoredState = target.platformVerified || hasApprovedVerification
            ? client_1.VerificationState.verified
            : client_1.VerificationState.registered;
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
        return (0, privacy_util_1.serializeMember)(updated, actor);
    }
    async enforceGroupEligibilityAfterProfileChange(member) {
        const memberships = await this.prisma.groupMember.findMany({
            where: { memberId: member.id },
            include: {
                group: { include: { allowedChurches: true } },
            },
        });
        const age = (0, privacy_util_1.calculateAge)(member.dateOfBirth);
        const removedGroupIds = [];
        for (const gm of memberships) {
            const g = gm.group;
            let eligible = true;
            if (g.genderRestriction !== 'any' && g.genderRestriction !== member.gender)
                eligible = false;
            if (g.minAge !== null && age < g.minAge)
                eligible = false;
            if (g.maxAge !== null && age > g.maxAge)
                eligible = false;
            if (g.verifiedOnly && member.verificationState !== client_1.VerificationState.verified) {
                eligible = false;
            }
            if (g.allowedChurches.length > 0) {
                const allowed = g.allowedChurches.some((ac) => ac.churchId === member.churchId);
                if (!allowed)
                    eligible = false;
            }
            else if (g.scope === 'church' && g.churchId && g.churchId !== member.churchId) {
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
    async updateMemberByBranchLeader(memberId, dto, actor) {
        const target = await this.prisma.member.findFirst({
            where: { id: memberId, deletedAt: null },
        });
        if (!target)
            throw new common_1.NotFoundException('Member not found');
        if (!actor.isPlatformAdmin) {
            const allowedBranchId = actor.administeredChurchIds.length > 0 ? actor.administeredChurchIds[0] : actor.churchId;
            if (target.churchId !== allowedBranchId) {
                throw new common_1.ForbiddenException('You can only edit members belonging to your own church');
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
        return (0, privacy_util_1.serializeMember)(updated, actor);
    }
    async resetToDefaultPassword(memberId, actor) {
        const target = await this.prisma.member.findFirst({
            where: { id: memberId, deletedAt: null },
            include: { church: { select: { id: true, name: true } } },
        });
        if (!target)
            throw new common_1.NotFoundException('Member not found');
        if (!actor.isPlatformAdmin) {
            const allowedBranchId = actor.administeredChurchIds.length > 0 ? actor.administeredChurchIds[0] : actor.churchId;
            if (target.churchId !== allowedBranchId) {
                throw new common_1.ForbiddenException('You can only reset passwords for members belonging to your own church');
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
    async uploadMyAvatar(user, file) {
        if (!file || !file.buffer || file.buffer.length === 0) {
            throw new common_1.BadRequestException('Please select an image file to upload.');
        }
        await (0, media_processor_util_1.validateJpegOrPngImage)(file.buffer, file.mimetype, file.originalname);
        let jpegBuffer;
        try {
            jpegBuffer = await (0, sharp_1.default)(file.buffer, { failOn: 'error' })
                .rotate()
                .resize(512, 512, { fit: 'cover' })
                .jpeg({ quality: 85 })
                .toBuffer();
        }
        catch {
            throw new common_1.BadRequestException('Invalid or corrupted image file.');
        }
        const relKey = path.join('avatars', `${user.id}.jpg`).replace(/\\/g, '/');
        const absDir = path.join(media_processor_util_1.MEDIA_STORAGE_ROOT, 'avatars');
        await fs.mkdir(absDir, { recursive: true });
        await fs.writeFile((0, media_processor_util_1.resolveSafeStoragePath)(relKey), jpegBuffer);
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
        return (0, privacy_util_1.serializeMember)(updated, user);
    }
    async sendMemberAvatar(memberId, res, viewer) {
        const member = await this.prisma.member.findFirst({
            where: { id: memberId, deletedAt: null, deactivatedAt: null },
            select: { id: true, churchId: true, profileVisibility: true, photoUrl: true },
        });
        if (!member) {
            throw new common_1.NotFoundException('Member not found');
        }
        const isSelf = viewer?.id === memberId;
        const isPlatformAdmin = Boolean(viewer?.isPlatformAdmin);
        const isOwnChurchAdmin = Boolean(viewer?.administeredChurchIds?.includes(member.churchId));
        if (member.profileVisibility === client_1.ProfileVisibility.private &&
            !isSelf &&
            !isPlatformAdmin &&
            !isOwnChurchAdmin) {
            throw new common_1.ForbiddenException('This profile picture is private.');
        }
        const absPath = (0, media_processor_util_1.resolveSafeStoragePath)(path.join('avatars', `${member.id}.jpg`).replace(/\\/g, '/'));
        try {
            await fs.access(absPath);
            res.setHeader('Content-Type', 'image/jpeg');
            res.setHeader('Cache-Control', 'public, max-age=300');
            return res.sendFile(absPath);
        }
        catch {
            throw new common_1.NotFoundException('Profile picture not uploaded');
        }
    }
};
exports.MembersService = MembersService;
exports.MembersService = MembersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MembersService);
//# sourceMappingURL=members.service.js.map