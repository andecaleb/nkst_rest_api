"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GalleryService = exports.MEMBER_PERSONAL_IMAGE_LIMIT = void 0;
exports.isMediaItemPubliclyVisible = isMediaItemPubliclyVisible;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../../database/prisma.service");
const roles_constant_1 = require("../../../common/constants/roles.constant");
const position_permissions_constant_1 = require("../../../common/constants/position-permissions.constant");
const pagination_util_1 = require("../../../common/utils/pagination.util");
const privacy_util_1 = require("../../../common/utils/privacy.util");
const media_processor_util_1 = require("./media-processor.util");
const video_link_util_1 = require("./video-link.util");
exports.MEMBER_PERSONAL_IMAGE_LIMIT = 10;
function isMediaItemPubliclyVisible(item) {
    if (item.deletedAt !== null)
        return false;
    if (item.status !== client_1.PhotoStatus.approved)
        return false;
    if (item.verificationStatus !== client_1.MediaVerificationStatus.VERIFIED)
        return false;
    if (item.uploader) {
        if (item.uploader.deletedAt || item.uploader.deactivatedAt)
            return false;
        if (item.uploader.verificationState === client_1.VerificationState.suspended)
            return false;
    }
    if (item.album) {
        if (item.album.deletedAt !== null)
            return false;
        if (item.album.status !== client_1.AlbumStatus.ACTIVE)
            return false;
    }
    if (item.church) {
        if (item.church.deletedAt !== null)
            return false;
        if (item.church.status !== client_1.ChurchStatus.active)
            return false;
    }
    return true;
}
let GalleryService = class GalleryService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async hasGalleryPermission(actor, churchId) {
        if (actor.isPlatformAdmin)
            return true;
        if (actor.roles.includes(roles_constant_1.ROLES.CHURCH_ADMIN) &&
            actor.administeredChurchIds.includes(churchId)) {
            return true;
        }
        if (actor.administeredChurchIds.includes(churchId))
            return true;
        const assignments = await this.prisma.positionAssignment.findMany({
            where: {
                memberId: actor.id,
                churchId,
                endedAt: null,
                position: { isActive: true },
            },
            select: { positionId: true },
        });
        if (assignments.length === 0)
            return false;
        const perms = await this.prisma.positionPermission.findMany({
            where: {
                churchId,
                positionId: { in: assignments.map((a) => a.positionId) },
                permissionKey: {
                    in: [
                        position_permissions_constant_1.POSITION_PERMISSIONS.MEDIA_GALLERY_MODERATE,
                        position_permissions_constant_1.POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN,
                    ],
                },
            },
            select: { id: true },
            take: 1,
        });
        return perms.length > 0;
    }
    async getAuthorizedChurchIds(actor) {
        if (actor.isPlatformAdmin)
            return [];
        const set = new Set(actor.administeredChurchIds);
        const assignments = await this.prisma.positionAssignment.findMany({
            where: { memberId: actor.id, endedAt: null, position: { isActive: true } },
            select: { churchId: true, positionId: true },
        });
        if (assignments.length > 0) {
            const perms = await this.prisma.positionPermission.findMany({
                where: {
                    OR: assignments.map((a) => ({
                        churchId: a.churchId,
                        positionId: a.positionId,
                    })),
                    permissionKey: {
                        in: [
                            position_permissions_constant_1.POSITION_PERMISSIONS.MEDIA_GALLERY_MODERATE,
                            position_permissions_constant_1.POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN,
                        ],
                    },
                },
                select: { churchId: true },
            });
            perms.forEach((p) => set.add(p.churchId));
        }
        return Array.from(set);
    }
    async assertChurchModerator(actor, churchId) {
        const allowed = await this.hasGalleryPermission(actor, churchId);
        if (!allowed) {
            throw new common_1.ForbiddenException('Only authorized church administrators or Superadmin may manage this church gallery.');
        }
    }
    assertSuperadmin(actor) {
        if (!actor.isPlatformAdmin) {
            throw new common_1.ForbiddenException('Only HQ Superadmin may perform this action.');
        }
    }
    buildMediaUrls(photo) {
        if (photo.mediaType === client_1.MediaItemType.VIDEO) {
            return {
                displayUrl: photo.fileUrl,
                thumbnailUrl: photo.thumbnailFileKey || null,
                externalUrl: photo.externalUrl,
            };
        }
        if (photo.processedFileKey) {
            return {
                displayUrl: `/api/v1/gallery/media/${photo.id}/file?variant=processed`,
                thumbnailUrl: `/api/v1/gallery/media/${photo.id}/file?variant=thumbnail`,
                externalUrl: null,
            };
        }
        return {
            displayUrl: photo.fileUrl,
            thumbnailUrl: photo.fileUrl,
            externalUrl: null,
        };
    }
    serializeMediaItem(photo, viewer) {
        const urls = this.buildMediaUrls(photo);
        return {
            id: photo.id,
            albumId: photo.albumId,
            churchId: photo.churchId,
            uploaderId: photo.uploaderId,
            mediaType: photo.mediaType,
            fileUrl: urls.displayUrl,
            thumbnailUrl: urls.thumbnailUrl,
            externalUrl: urls.externalUrl,
            provider: photo.provider ?? null,
            providerMediaId: photo.providerMediaId ?? null,
            caption: photo.caption,
            category: photo.category,
            eventName: photo.eventName,
            hasMinors: photo.hasMinors,
            consentConfirmed: photo.consentConfirmed,
            parentalConsentConfirmed: photo.parentalConsentConfirmed,
            status: photo.status,
            verificationStatus: photo.verificationStatus,
            rejectionReason: photo.rejectionReason,
            allowDownload: !photo.hasMinors,
            createdAt: photo.createdAt,
            updatedAt: photo.updatedAt,
            uploader: photo.uploader ? (0, privacy_util_1.serializeMemberCard)(photo.uploader, viewer) : undefined,
        };
    }
    async ensureChurchGallery(churchId) {
        const church = await this.prisma.church.findFirst({
            where: { id: churchId, deletedAt: null },
        });
        if (!church)
            throw new common_1.NotFoundException('Church not found.');
        return this.prisma.gallery.upsert({
            where: { churchId },
            update: {},
            create: { churchId },
        });
    }
    async createAlbum(churchId, actor, dto) {
        await this.assertChurchModerator(actor, churchId);
        const gallery = await this.ensureChurchGallery(churchId);
        const creatorType = actor.isPlatformAdmin
            ? client_1.AlbumCreatorType.SUPERADMIN
            : client_1.AlbumCreatorType.ADMIN;
        const album = await this.prisma.album.create({
            data: {
                galleryId: gallery.id,
                churchId,
                createdById: actor.id,
                creatorType,
                albumType: client_1.AlbumType.OFFICIAL,
                status: client_1.AlbumStatus.ACTIVE,
                title: dto.title.trim(),
                description: dto.description?.trim() || null,
                eventName: dto.eventName?.trim() || null,
                eventDate: dto.eventDate ? new Date(dto.eventDate) : undefined,
            },
        });
        await this.prisma.mediaModerationLog.create({
            data: {
                albumId: album.id,
                actorId: actor.id,
                action: 'album.created',
                newValue: album.status,
            },
        });
        return album;
    }
    async updateAlbum(albumId, actor, dto) {
        const existing = await this.prisma.album.findFirst({
            where: { id: albumId, deletedAt: null },
            include: { gallery: true },
        });
        if (!existing)
            throw new common_1.NotFoundException('Album not found.');
        const churchId = existing.churchId || existing.gallery.churchId;
        await this.assertChurchModerator(actor, churchId);
        const updated = await this.prisma.album.update({
            where: { id: albumId },
            data: {
                title: dto.title !== undefined ? dto.title.trim() : undefined,
                description: dto.description !== undefined ? dto.description?.trim() || null : undefined,
                eventName: dto.eventName !== undefined ? dto.eventName?.trim() || null : undefined,
                eventDate: dto.eventDate !== undefined ? new Date(dto.eventDate) : undefined,
            },
        });
        await this.prisma.mediaModerationLog.create({
            data: {
                albumId: updated.id,
                actorId: actor.id,
                action: 'album.updated',
            },
        });
        return updated;
    }
    async deleteAlbum(albumId, actor) {
        const existing = await this.prisma.album.findFirst({
            where: { id: albumId, deletedAt: null },
            include: {
                gallery: true,
                photos: {
                    select: {
                        id: true,
                        originalFileKey: true,
                        processedFileKey: true,
                        thumbnailFileKey: true,
                    },
                },
            },
        });
        if (!existing)
            throw new common_1.NotFoundException('Album not found.');
        const churchId = existing.churchId || existing.gallery.churchId;
        await this.assertChurchModerator(actor, churchId);
        const now = new Date();
        const fileKeys = existing.photos.flatMap((p) => [
            p.originalFileKey,
            p.processedFileKey,
            p.thumbnailFileKey,
        ]);
        await this.prisma.$transaction([
            this.prisma.photo.updateMany({
                where: { albumId, deletedAt: null },
                data: {
                    deletedAt: now,
                    originalFileKey: null,
                    processedFileKey: null,
                    thumbnailFileKey: null,
                },
            }),
            this.prisma.album.update({
                where: { id: albumId },
                data: { deletedAt: now },
            }),
            this.prisma.mediaModerationLog.create({
                data: {
                    albumId,
                    actorId: actor.id,
                    action: 'album.deleted',
                },
            }),
        ]);
        await (0, media_processor_util_1.deleteStoredMediaFiles)(fileKeys);
        await (0, media_processor_util_1.deleteAlbumStorageDir)(churchId, albumId);
        return { deleted: true };
    }
    async getOrCreatePersonalAlbum(user) {
        const member = await this.prisma.member.findUnique({
            where: { id: user.id },
            select: { id: true, firstName: true, surname: true, churchId: true },
        });
        if (!member)
            throw new common_1.NotFoundException('Member not found.');
        const churchId = user.churchId || member.churchId;
        const existing = await this.prisma.album.findFirst({
            where: {
                churchId,
                ownerMemberId: member.id,
                deletedAt: null,
            },
        });
        if (existing) {
            const imageCount = await this.prisma.photo.count({
                where: {
                    albumId: existing.id,
                    mediaType: client_1.MediaItemType.IMAGE,
                    deletedAt: null,
                },
            });
            return {
                ...existing,
                imageCount,
                imageLimit: exports.MEMBER_PERSONAL_IMAGE_LIMIT,
                remainingImageAllowance: Math.max(0, exports.MEMBER_PERSONAL_IMAGE_LIMIT - imageCount),
            };
        }
        const gallery = await this.ensureChurchGallery(churchId);
        const displayName = `${member.firstName} ${member.surname}`.trim() || 'Member Media';
        try {
            const created = await this.prisma.album.create({
                data: {
                    galleryId: gallery.id,
                    churchId,
                    ownerMemberId: member.id,
                    createdById: member.id,
                    creatorType: client_1.AlbumCreatorType.MEMBER,
                    albumType: client_1.AlbumType.MEMBER,
                    status: client_1.AlbumStatus.ACTIVE,
                    title: displayName,
                },
            });
            return {
                ...created,
                imageCount: 0,
                imageLimit: exports.MEMBER_PERSONAL_IMAGE_LIMIT,
                remainingImageAllowance: exports.MEMBER_PERSONAL_IMAGE_LIMIT,
            };
        }
        catch {
            const raceExisting = await this.prisma.album.findFirst({
                where: { churchId, ownerMemberId: member.id, deletedAt: null },
            });
            if (!raceExisting)
                throw new common_1.ConflictException('Unable to provision personal album.');
            const imageCount = await this.prisma.photo.count({
                where: {
                    albumId: raceExisting.id,
                    mediaType: client_1.MediaItemType.IMAGE,
                    deletedAt: null,
                },
            });
            return {
                ...raceExisting,
                imageCount,
                imageLimit: exports.MEMBER_PERSONAL_IMAGE_LIMIT,
                remainingImageAllowance: Math.max(0, exports.MEMBER_PERSONAL_IMAGE_LIMIT - imageCount),
            };
        }
    }
    async listAlbums(churchId) {
        const gallery = await this.prisma.gallery.findUnique({ where: { churchId } });
        if (!gallery)
            return [];
        return this.prisma.album.findMany({
            where: {
                galleryId: gallery.id,
                deletedAt: null,
                status: client_1.AlbumStatus.ACTIVE,
            },
            include: {
                _count: {
                    select: {
                        photos: {
                            where: {
                                status: client_1.PhotoStatus.approved,
                                verificationStatus: client_1.MediaVerificationStatus.VERIFIED,
                                deletedAt: null,
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    async listAdminAlbums(query, actor) {
        const page = query.page ?? 1;
        const limit = query.limit ?? 25;
        const where = { deletedAt: null };
        if (!actor.isPlatformAdmin) {
            const allowedChurchIds = await this.getAuthorizedChurchIds(actor);
            if (allowedChurchIds.length === 0) {
                throw new common_1.ForbiddenException('Missing permission to access Media Gallery admin.');
            }
            if (query.churchId && !allowedChurchIds.includes(query.churchId)) {
                throw new common_1.ForbiddenException('You can only view Media Gallery for your authorized church.');
            }
            where.churchId = query.churchId ? query.churchId : { in: allowedChurchIds };
        }
        else if (query.churchId) {
            where.churchId = query.churchId;
        }
        if (query.status)
            where.status = query.status;
        if (query.creatorType)
            where.creatorType = query.creatorType;
        if (query.dateFrom || query.dateTo) {
            where.createdAt = {
                ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
                ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
            };
        }
        if (query.search?.trim()) {
            const q = query.search.trim();
            where.OR = [
                { title: { contains: q, mode: 'insensitive' } },
                { ownerMember: { firstName: { contains: q, mode: 'insensitive' } } },
                { ownerMember: { surname: { contains: q, mode: 'insensitive' } } },
                { createdBy: { firstName: { contains: q, mode: 'insensitive' } } },
                { createdBy: { surname: { contains: q, mode: 'insensitive' } } },
            ];
        }
        if (query.view === 'pending_review') {
            where.AND = [
                {
                    OR: [
                        { status: client_1.AlbumStatus.UNDER_REVIEW },
                        {
                            photos: {
                                some: {
                                    deletedAt: null,
                                    status: { in: [client_1.PhotoStatus.pending_review, client_1.PhotoStatus.held_unverified] },
                                },
                            },
                        },
                    ],
                },
            ];
        }
        else if (query.view === 'reviewed') {
            where.photos = {
                none: {
                    deletedAt: null,
                    status: { in: [client_1.PhotoStatus.pending_review, client_1.PhotoStatus.held_unverified] },
                },
            };
        }
        else if (query.view === 'blocked') {
            where.status = { in: [client_1.AlbumStatus.BLOCKED, client_1.AlbumStatus.REJECTED] };
        }
        else if (query.view === 'reported') {
            where.reports = { some: { status: client_1.MediaReportStatus.OPEN } };
        }
        const orderBy = query.sortBy === 'title'
            ? { title: query.sortOrder ?? 'asc' }
            : query.sortBy === 'mediaCount'
                ? { photos: { _count: query.sortOrder ?? 'desc' } }
                : { createdAt: query.sortOrder ?? 'desc' };
        const [total, rows] = await Promise.all([
            this.prisma.album.count({ where }),
            this.prisma.album.findMany({
                where,
                include: {
                    church: { select: { id: true, name: true } },
                    ownerMember: { select: { id: true, firstName: true, surname: true } },
                    createdBy: { select: { id: true, firstName: true, surname: true } },
                    _count: {
                        select: {
                            photos: { where: { deletedAt: null } },
                            reports: { where: { status: client_1.MediaReportStatus.OPEN } },
                        },
                    },
                    photos: {
                        where: { deletedAt: null },
                        select: { status: true, verificationStatus: true },
                    },
                },
                orderBy,
                skip: (page - 1) * limit,
                take: limit,
            }),
        ]);
        const data = rows.map((a) => {
            const pendingCount = a.photos.filter((p) => p.status === client_1.PhotoStatus.pending_review ||
                p.status === client_1.PhotoStatus.held_unverified).length;
            const approvedCount = a.photos.filter((p) => p.status === client_1.PhotoStatus.approved &&
                p.verificationStatus === client_1.MediaVerificationStatus.VERIFIED).length;
            const owner = a.ownerMember || a.createdBy;
            return {
                id: a.id,
                churchId: a.churchId,
                church: a.church,
                title: a.title,
                description: a.description,
                eventName: a.eventName,
                eventDate: a.eventDate,
                albumType: a.albumType,
                creatorType: a.creatorType,
                status: a.status,
                statusReason: a.statusReason,
                ownerName: owner ? `${owner.firstName} ${owner.surname}`.trim() : 'Church Admin',
                totalMediaCount: a._count.photos,
                pendingCount,
                approvedCount,
                openReportsCount: a._count.reports,
                createdAt: a.createdAt,
                updatedAt: a.updatedAt,
            };
        });
        return {
            data,
            meta: (0, pagination_util_1.buildPaginationMeta)(total, page, limit),
        };
    }
    async getAdminAlbumDetail(albumId, actor) {
        const album = await this.prisma.album.findFirst({
            where: { id: albumId, deletedAt: null },
            include: {
                gallery: true,
                church: { select: { id: true, name: true } },
                ownerMember: { select: { id: true, firstName: true, surname: true } },
                createdBy: { select: { id: true, firstName: true, surname: true } },
                photos: {
                    where: { deletedAt: null },
                    include: { uploader: true },
                    orderBy: { createdAt: 'desc' },
                },
                reports: {
                    include: {
                        reportedBy: { select: { id: true, firstName: true, surname: true } },
                        resolvedBy: { select: { id: true, firstName: true, surname: true } },
                    },
                    orderBy: { createdAt: 'desc' },
                },
                moderationLogs: {
                    include: {
                        actor: { select: { id: true, firstName: true, surname: true } },
                    },
                    orderBy: { createdAt: 'desc' },
                    take: 50,
                },
            },
        });
        if (!album)
            throw new common_1.NotFoundException('Album not found.');
        const churchId = album.churchId || album.gallery.churchId;
        await this.assertChurchModerator(actor, churchId);
        return {
            ...album,
            churchId,
            photos: album.photos.map((p) => this.serializeMediaItem(p, actor)),
        };
    }
    async uploadImagesToAlbum(albumId, files, actor, meta) {
        if (!files || files.length === 0) {
            throw new common_1.BadRequestException('At least one image file is required.');
        }
        let targetAlbum = null;
        if (albumId) {
            targetAlbum = await this.prisma.album.findFirst({
                where: { id: albumId, deletedAt: null },
                include: { gallery: true },
            });
            if (!targetAlbum)
                throw new common_1.NotFoundException('Target album not found.');
        }
        else {
            const personal = await this.getOrCreatePersonalAlbum(actor);
            targetAlbum = await this.prisma.album.findFirst({
                where: { id: personal.id },
                include: { gallery: true },
            });
        }
        if (!targetAlbum)
            throw new common_1.NotFoundException('Target album not found.');
        const churchId = targetAlbum.churchId || targetAlbum.gallery.churchId;
        const isModerator = await this.hasGalleryPermission(actor, churchId);
        const isPersonalOwner = targetAlbum.albumType === client_1.AlbumType.MEMBER && targetAlbum.ownerMemberId === actor.id;
        if (!isModerator && !isPersonalOwner) {
            throw new common_1.ForbiddenException('You do not have permission to upload media to this album.');
        }
        if (!isModerator && meta.consentConfirmed === false) {
            throw new common_1.BadRequestException('Consent confirmation is required for member submissions.');
        }
        const uploaded = [];
        const failed = [];
        for (const file of files) {
            try {
                const processed = await (0, media_processor_util_1.processGalleryImage)(file.buffer, file.mimetype, file.originalname);
                const storedKeys = await (0, media_processor_util_1.storeProcessedGalleryImage)(churchId, targetAlbum.id, processed);
                const autoApprovePersonal = isPersonalOwner &&
                    actor.verificationState === client_1.VerificationState.verified &&
                    !meta.hasMinors;
                const defaultStatus = isModerator || autoApprovePersonal
                    ? client_1.PhotoStatus.approved
                    : actor.verificationState === client_1.VerificationState.verified
                        ? client_1.PhotoStatus.pending_review
                        : client_1.PhotoStatus.held_unverified;
                const defaultVerification = isModerator || autoApprovePersonal
                    ? client_1.MediaVerificationStatus.VERIFIED
                    : client_1.MediaVerificationStatus.UNVERIFIED;
                const now = new Date();
                const created = await this.prisma.$transaction(async (tx) => {
                    if (targetAlbum.albumType === client_1.AlbumType.MEMBER) {
                        const currentCount = await tx.photo.count({
                            where: {
                                albumId: targetAlbum.id,
                                mediaType: client_1.MediaItemType.IMAGE,
                                deletedAt: null,
                            },
                        });
                        if (currentCount >= exports.MEMBER_PERSONAL_IMAGE_LIMIT) {
                            throw new common_1.BadRequestException(`Personal album image limit of ${exports.MEMBER_PERSONAL_IMAGE_LIMIT} images reached.`);
                        }
                    }
                    return tx.photo.create({
                        data: {
                            albumId: targetAlbum.id,
                            churchId,
                            uploaderId: actor.id,
                            mediaType: client_1.MediaItemType.IMAGE,
                            fileUrl: '',
                            originalFileKey: storedKeys.originalFileKey,
                            processedFileKey: storedKeys.processedFileKey,
                            thumbnailFileKey: storedKeys.thumbnailFileKey,
                            caption: meta.caption?.trim() || null,
                            category: meta.category ?? client_1.PhotoCategory.other,
                            eventName: meta.eventName?.trim() || null,
                            hasMinors: Boolean(meta.hasMinors),
                            consentConfirmed: meta.consentConfirmed ?? true,
                            parentalConsentConfirmed: Boolean(meta.parentalConsentConfirmed),
                            status: defaultStatus,
                            verificationStatus: defaultVerification,
                            approvedById: isModerator ? actor.id : null,
                            approvedAt: isModerator ? now : null,
                            verifiedById: isModerator ? actor.id : null,
                            verifiedAt: isModerator ? now : null,
                        },
                        include: { uploader: true },
                    });
                });
                const updatedWithUrl = await this.prisma.photo.update({
                    where: { id: created.id },
                    data: {
                        fileUrl: `/api/v1/gallery/media/${created.id}/file?variant=processed`,
                    },
                    include: { uploader: true },
                });
                uploaded.push(this.serializeMediaItem(updatedWithUrl, actor));
            }
            catch (err) {
                failed.push({
                    fileName: file.originalname || 'unknown',
                    error: err instanceof Error ? err.message : 'Upload failed',
                });
            }
        }
        const totalPersonalImages = targetAlbum.albumType === client_1.AlbumType.MEMBER
            ? await this.prisma.photo.count({
                where: {
                    albumId: targetAlbum.id,
                    mediaType: client_1.MediaItemType.IMAGE,
                    deletedAt: null,
                },
            })
            : null;
        return {
            albumId: targetAlbum.id,
            uploaded,
            failed,
            ...(totalPersonalImages !== null
                ? {
                    imageCount: totalPersonalImages,
                    imageLimit: exports.MEMBER_PERSONAL_IMAGE_LIMIT,
                    remainingImageAllowance: Math.max(0, exports.MEMBER_PERSONAL_IMAGE_LIMIT - totalPersonalImages),
                }
                : {}),
        };
    }
    async addVideoLink(albumId, actor, dto) {
        const parsedVideo = (0, video_link_util_1.parseAndValidateVideoUrl)(dto.externalUrl);
        let targetAlbum = null;
        if (albumId) {
            targetAlbum = await this.prisma.album.findFirst({
                where: { id: albumId, deletedAt: null },
                include: { gallery: true },
            });
            if (!targetAlbum)
                throw new common_1.NotFoundException('Target album not found.');
        }
        else {
            const personal = await this.getOrCreatePersonalAlbum(actor);
            targetAlbum = await this.prisma.album.findFirst({
                where: { id: personal.id },
                include: { gallery: true },
            });
        }
        if (!targetAlbum)
            throw new common_1.NotFoundException('Target album not found.');
        const churchId = targetAlbum.churchId || targetAlbum.gallery.churchId;
        const isModerator = await this.hasGalleryPermission(actor, churchId);
        const isPersonalOwner = targetAlbum.albumType === client_1.AlbumType.MEMBER && targetAlbum.ownerMemberId === actor.id;
        if (!isModerator && !isPersonalOwner) {
            throw new common_1.ForbiddenException('You do not have permission to add video links to this album.');
        }
        const defaultStatus = isModerator
            ? client_1.PhotoStatus.approved
            : actor.verificationState === client_1.VerificationState.verified
                ? client_1.PhotoStatus.pending_review
                : client_1.PhotoStatus.held_unverified;
        const defaultVerification = isModerator
            ? client_1.MediaVerificationStatus.VERIFIED
            : client_1.MediaVerificationStatus.UNVERIFIED;
        const now = new Date();
        const created = await this.prisma.photo.create({
            data: {
                albumId: targetAlbum.id,
                churchId,
                uploaderId: actor.id,
                mediaType: client_1.MediaItemType.VIDEO,
                fileUrl: parsedVideo.embedUrl,
                thumbnailFileKey: parsedVideo.thumbnailUrl,
                externalUrl: parsedVideo.canonicalUrl,
                provider: parsedVideo.provider,
                providerMediaId: parsedVideo.providerMediaId,
                caption: dto.caption?.trim() || null,
                category: dto.category ?? client_1.PhotoCategory.events,
                eventName: dto.eventName?.trim() || null,
                consentConfirmed: true,
                hasMinors: false,
                status: defaultStatus,
                verificationStatus: defaultVerification,
                approvedById: isModerator ? actor.id : null,
                approvedAt: isModerator ? now : null,
                verifiedById: isModerator ? actor.id : null,
                verifiedAt: isModerator ? now : null,
            },
            include: { uploader: true },
        });
        return this.serializeMediaItem(created, actor);
    }
    async getAuthorizedMediaFilePath(photoId, variant, viewer) {
        const photo = await this.prisma.photo.findUnique({
            where: { id: photoId },
            include: {
                album: { select: { status: true, deletedAt: true } },
                church: { select: { status: true, deletedAt: true } },
                uploader: {
                    select: {
                        verificationState: true,
                        deletedAt: true,
                        deactivatedAt: true,
                    },
                },
            },
        });
        if (!photo || photo.mediaType !== client_1.MediaItemType.IMAGE) {
            throw new common_1.NotFoundException('Media image not found.');
        }
        const isPublic = isMediaItemPubliclyVisible(photo);
        if (!isPublic) {
            if (!viewer) {
                throw new common_1.ForbiddenException('This media item is not publicly accessible.');
            }
            const isOwner = photo.uploaderId === viewer.id;
            const isModerator = await this.hasGalleryPermission(viewer, photo.churchId);
            if (!isOwner && !isModerator) {
                throw new common_1.ForbiddenException('You do not have permission to access this media item.');
            }
        }
        const key = variant === 'original'
            ? photo.originalFileKey || photo.processedFileKey
            : variant === 'thumbnail'
                ? photo.thumbnailFileKey || photo.processedFileKey
                : photo.processedFileKey || photo.originalFileKey;
        if (!key)
            throw new common_1.NotFoundException('Stored image file not found.');
        return (0, media_processor_util_1.resolveSafeStoragePath)(key);
    }
    async uploadPhoto(user, dto) {
        if (!dto.consentConfirmed) {
            throw new common_1.BadRequestException('You must confirm: "I have the right to share this photo, and people in it have agreed where required." (GAL-11)');
        }
        const isChurchAdmin = await this.hasGalleryPermission(user, user.churchId);
        let albumId = dto.albumId;
        if (!albumId && !isChurchAdmin) {
            const personal = await this.getOrCreatePersonalAlbum(user);
            albumId = personal.id;
        }
        if (albumId && !isChurchAdmin) {
            const album = await this.prisma.album.findFirst({
                where: { id: albumId, deletedAt: null },
            });
            if (!album || album.ownerMemberId !== user.id) {
                throw new common_1.ForbiddenException('Members may only submit media to their own personal album.');
            }
            const count = await this.prisma.photo.count({
                where: { albumId, mediaType: client_1.MediaItemType.IMAGE, deletedAt: null },
            });
            if (count >= exports.MEMBER_PERSONAL_IMAGE_LIMIT) {
                throw new common_1.BadRequestException(`Personal album image limit of ${exports.MEMBER_PERSONAL_IMAGE_LIMIT} images reached.`);
            }
        }
        let status = client_1.PhotoStatus.pending_review;
        let verificationStatus = client_1.MediaVerificationStatus.UNVERIFIED;
        if (user.verificationState !== client_1.VerificationState.verified && !isChurchAdmin) {
            status = client_1.PhotoStatus.held_unverified;
        }
        else if (isChurchAdmin && !dto.hasMinors) {
            status = client_1.PhotoStatus.approved;
            verificationStatus = client_1.MediaVerificationStatus.VERIFIED;
        }
        const photo = await this.prisma.photo.create({
            data: {
                churchId: user.churchId,
                albumId,
                uploaderId: user.id,
                mediaType: client_1.MediaItemType.IMAGE,
                fileUrl: dto.fileUrl,
                caption: dto.caption,
                category: dto.category,
                eventName: dto.eventName,
                hasMinors: dto.hasMinors,
                consentConfirmed: dto.consentConfirmed,
                parentalConsentConfirmed: Boolean(dto.parentalConsentConfirmed),
                status,
                verificationStatus,
            },
            include: { uploader: true },
        });
        return this.serializeMediaItem(photo, user);
    }
    async listPhotos(filters, viewer) {
        const photos = await this.prisma.photo.findMany({
            where: {
                status: client_1.PhotoStatus.approved,
                verificationStatus: client_1.MediaVerificationStatus.VERIFIED,
                deletedAt: null,
                church: { status: client_1.ChurchStatus.active, deletedAt: null },
                uploader: {
                    deletedAt: null,
                    deactivatedAt: null,
                    verificationState: { not: client_1.VerificationState.suspended },
                },
                OR: [
                    { albumId: null },
                    { album: { status: client_1.AlbumStatus.ACTIVE, deletedAt: null } },
                ],
                ...(filters.churchId ? { churchId: filters.churchId } : {}),
                ...(filters.category ? { category: filters.category } : {}),
                ...(filters.albumId ? { albumId: filters.albumId } : {}),
                ...(filters.eventName
                    ? { eventName: { contains: filters.eventName, mode: 'insensitive' } }
                    : {}),
                ...(filters.uploaderId ? { uploaderId: filters.uploaderId } : {}),
            },
            include: {
                uploader: true,
                church: { select: { id: true, name: true, status: true, deletedAt: true } },
                album: { select: { id: true, title: true, status: true, deletedAt: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 60,
        });
        return photos.map((p) => ({
            ...this.serializeMediaItem(p, viewer),
            church: p.church ? { id: p.church.id, name: p.church.name } : undefined,
            album: p.album ? { id: p.album.id, title: p.album.title } : undefined,
        }));
    }
    async listMyMedia(user) {
        const personalAlbum = await this.getOrCreatePersonalAlbum(user);
        const items = await this.prisma.photo.findMany({
            where: { uploaderId: user.id, deletedAt: null },
            orderBy: { createdAt: 'desc' },
        });
        return {
            personalAlbum,
            items: items.map((i) => this.serializeMediaItem(i, user)),
        };
    }
    async getReviewQueue(actor) {
        const authorizedChurchIds = await this.getAuthorizedChurchIds(actor);
        if (!actor.isPlatformAdmin && authorizedChurchIds.length === 0) {
            throw new common_1.ForbiddenException('Missing permission to access Media Gallery review queue.');
        }
        const photos = await this.prisma.photo.findMany({
            where: {
                deletedAt: null,
                status: { in: [client_1.PhotoStatus.pending_review, client_1.PhotoStatus.held_unverified] },
                ...(!actor.isPlatformAdmin ? { churchId: { in: authorizedChurchIds } } : {}),
            },
            include: {
                uploader: true,
                church: { select: { id: true, name: true } },
                album: { select: { id: true, title: true, status: true } },
            },
            orderBy: [{ hasMinors: 'desc' }, { createdAt: 'asc' }],
        });
        return photos.map((p) => ({
            ...this.serializeMediaItem(p, actor),
            church: p.church,
            album: p.album,
        }));
    }
    async reviewPhoto(photoId, actor, dto) {
        const photo = await this.prisma.photo.findFirst({
            where: { id: photoId, deletedAt: null },
        });
        if (!photo)
            throw new common_1.NotFoundException('Media item not found.');
        await this.assertChurchModerator(actor, photo.churchId);
        if (dto.decision === 'reject' && !dto.reason) {
            throw new common_1.BadRequestException('Rejection reason is required.');
        }
        const nextStatus = dto.decision === 'approve' ? client_1.PhotoStatus.approved : client_1.PhotoStatus.rejected;
        const now = new Date();
        const updated = await this.prisma.photo.update({
            where: { id: photoId },
            data: {
                status: nextStatus,
                rejectionReason: dto.decision === 'reject' ? dto.reason : null,
                albumId: dto.moveToAlbumId ?? photo.albumId,
                approvedById: dto.decision === 'approve' ? actor.id : photo.approvedById,
                approvedAt: dto.decision === 'approve' ? now : photo.approvedAt,
                rejectedById: dto.decision === 'reject' ? actor.id : photo.rejectedById,
                rejectedAt: dto.decision === 'reject' ? now : photo.rejectedAt,
            },
        });
        await this.prisma.$transaction([
            this.prisma.moderationAction.create({
                data: {
                    subjectType: client_1.ModerationSubjectType.photo,
                    subjectId: photoId,
                    moderatorId: actor.id,
                    action: dto.decision === 'approve'
                        ? client_1.ModerationActionType.approve
                        : client_1.ModerationActionType.reject,
                    reason: dto.reason,
                },
            }),
            this.prisma.mediaModerationLog.create({
                data: {
                    photoId,
                    albumId: photo.albumId,
                    actorId: actor.id,
                    action: `media.${dto.decision}`,
                    previousValue: photo.status,
                    newValue: nextStatus,
                    reason: dto.reason,
                },
            }),
        ]);
        return this.serializeMediaItem(updated, actor);
    }
    async verifyMedia(photoId, actor, dto) {
        const photo = await this.prisma.photo.findFirst({
            where: { id: photoId, deletedAt: null },
        });
        if (!photo)
            throw new common_1.NotFoundException('Media item not found.');
        await this.assertChurchModerator(actor, photo.churchId);
        const updated = await this.prisma.photo.update({
            where: { id: photoId },
            data: {
                verificationStatus: dto.verificationStatus,
                verifiedById: actor.id,
                verifiedAt: new Date(),
            },
        });
        await this.prisma.mediaModerationLog.create({
            data: {
                photoId,
                albumId: photo.albumId,
                actorId: actor.id,
                action: dto.verificationStatus === client_1.MediaVerificationStatus.VERIFIED
                    ? 'media.verified'
                    : 'media.unverified',
                previousValue: photo.verificationStatus,
                newValue: dto.verificationStatus,
                reason: dto.reason?.trim() || null,
            },
        });
        return this.serializeMediaItem(updated, actor);
    }
    async deleteMedia(photoId, actor) {
        const photo = await this.prisma.photo.findFirst({
            where: { id: photoId, deletedAt: null },
        });
        if (!photo)
            throw new common_1.NotFoundException('Media item not found.');
        const isOwner = photo.uploaderId === actor.id;
        const isMod = await this.hasGalleryPermission(actor, photo.churchId);
        if (!isOwner && !isMod) {
            throw new common_1.ForbiddenException('You do not have permission to delete this media item.');
        }
        await this.prisma.$transaction([
            this.prisma.photo.update({
                where: { id: photoId },
                data: {
                    deletedAt: new Date(),
                    originalFileKey: null,
                    processedFileKey: null,
                    thumbnailFileKey: null,
                },
            }),
            this.prisma.mediaModerationLog.create({
                data: {
                    photoId,
                    albumId: photo.albumId,
                    actorId: actor.id,
                    action: 'media.soft_deleted',
                },
            }),
            ...(isMod && this.prisma.report
                ? [
                    this.prisma.report.updateMany({
                        where: {
                            subjectType: client_1.ReportSubjectType.photo,
                            subjectId: photoId,
                            status: client_1.ReportStatus.open,
                        },
                        data: {
                            status: client_1.ReportStatus.actioned,
                            handledById: actor.id,
                            handledAt: new Date(),
                            resolutionNote: 'Photo deleted by administrator',
                        },
                    }),
                ]
                : []),
        ]);
        await (0, media_processor_util_1.deleteStoredMediaFiles)([
            photo.originalFileKey,
            photo.processedFileKey,
            photo.thumbnailFileKey,
        ]);
        return { deleted: true };
    }
    async bulkModerateMedia(actor, dto) {
        if (dto.decision === 'reject' && !dto.reason?.trim()) {
            throw new common_1.BadRequestException('A rejection reason is required for bulk reject.');
        }
        const items = await this.prisma.photo.findMany({
            where: { id: { in: dto.photoIds }, deletedAt: null },
        });
        let succeeded = 0;
        let skipped = 0;
        const failed = [];
        for (const item of items) {
            try {
                await this.assertChurchModerator(actor, item.churchId);
                if (dto.decision === 'approve' &&
                    item.status === client_1.PhotoStatus.rejected) {
                    skipped++;
                    continue;
                }
                await this.reviewPhoto(item.id, actor, {
                    decision: dto.decision,
                    reason: dto.reason,
                });
                succeeded++;
            }
            catch (err) {
                failed.push({
                    photoId: item.id,
                    error: err instanceof Error ? err.message : 'Failed',
                });
            }
        }
        skipped += Math.max(0, dto.photoIds.length - items.length);
        return { succeeded, skipped, failed };
    }
    async bulkApproveAlbumPending(albumId, actor, dto) {
        const album = await this.prisma.album.findFirst({
            where: { id: albumId, deletedAt: null },
            include: { gallery: true },
        });
        if (!album)
            throw new common_1.NotFoundException('Album not found.');
        const churchId = album.churchId || album.gallery.churchId;
        await this.assertChurchModerator(actor, churchId);
        const eligiblePending = await this.prisma.photo.findMany({
            where: {
                albumId,
                deletedAt: null,
                status: client_1.PhotoStatus.pending_review,
            },
        });
        const rejectedOrUnverifiedCount = await this.prisma.photo.count({
            where: {
                albumId,
                deletedAt: null,
                status: { in: [client_1.PhotoStatus.rejected, client_1.PhotoStatus.held_unverified] },
            },
        });
        const now = new Date();
        let succeeded = 0;
        for (const item of eligiblePending) {
            await this.prisma.$transaction([
                this.prisma.photo.update({
                    where: { id: item.id },
                    data: {
                        status: client_1.PhotoStatus.approved,
                        approvedById: actor.id,
                        approvedAt: now,
                        ...(dto.verifyEligible
                            ? {
                                verificationStatus: client_1.MediaVerificationStatus.VERIFIED,
                                verifiedById: actor.id,
                                verifiedAt: now,
                            }
                            : {}),
                    },
                }),
                this.prisma.mediaModerationLog.create({
                    data: {
                        photoId: item.id,
                        albumId,
                        actorId: actor.id,
                        action: dto.verifyEligible
                            ? 'media.bulk_approve_and_verify'
                            : 'media.bulk_approve',
                        previousValue: item.status,
                        newValue: client_1.PhotoStatus.approved,
                    },
                }),
            ]);
            succeeded++;
        }
        return {
            succeeded,
            skipped: rejectedOrUnverifiedCount,
            failed: [],
        };
    }
    async updateAlbumStatus(albumId, actor, dto) {
        const album = await this.prisma.album.findFirst({
            where: { id: albumId, deletedAt: null },
            include: { gallery: true },
        });
        if (!album)
            throw new common_1.NotFoundException('Album not found.');
        const churchId = album.churchId || album.gallery.churchId;
        await this.assertChurchModerator(actor, churchId);
        if ((dto.status === client_1.AlbumStatus.BLOCKED || dto.status === client_1.AlbumStatus.REJECTED) &&
            !dto.reason?.trim()) {
            throw new common_1.BadRequestException('A reason is required when blocking or rejecting an album.');
        }
        const updated = await this.prisma.$transaction([
            this.prisma.album.update({
                where: { id: albumId },
                data: {
                    status: dto.status,
                    statusReason: dto.reason?.trim() || null,
                    statusChangedById: actor.id,
                    statusChangedAt: new Date(),
                },
            }),
            this.prisma.mediaModerationLog.create({
                data: {
                    albumId,
                    actorId: actor.id,
                    action: 'album.status_changed',
                    previousValue: album.status,
                    newValue: dto.status,
                    reason: dto.reason?.trim() || null,
                },
            }),
        ]);
        return updated[0];
    }
    async reportAlbumToSuperadmin(albumId, actor, dto) {
        const album = await this.prisma.album.findFirst({
            where: { id: albumId, deletedAt: null },
            include: { gallery: true },
        });
        if (!album)
            throw new common_1.NotFoundException('Album not found.');
        const churchId = album.churchId || album.gallery.churchId;
        await this.assertChurchModerator(actor, churchId);
        const existingOpen = await this.prisma.mediaReport.findFirst({
            where: {
                albumId,
                reportedById: actor.id,
                status: client_1.MediaReportStatus.OPEN,
            },
        });
        if (existingOpen) {
            throw new common_1.ConflictException('You already have an open report on this album awaiting Superadmin review.');
        }
        const report = await this.prisma.mediaReport.create({
            data: {
                albumId,
                churchId,
                reportedById: actor.id,
                category: dto.category,
                description: dto.description.trim(),
                details: dto.details?.trim() || null,
            },
        });
        await this.prisma.mediaModerationLog.create({
            data: {
                albumId,
                actorId: actor.id,
                action: 'album.reported_to_superadmin',
                reason: dto.category,
            },
        });
        return report;
    }
    async listSuperadminReports(query, actor) {
        this.assertSuperadmin(actor);
        const page = query.page ?? 1;
        const limit = query.limit ?? 25;
        const where = {};
        if (query.status)
            where.status = query.status;
        if (query.churchId)
            where.churchId = query.churchId;
        const [total, rows] = await Promise.all([
            this.prisma.mediaReport.count({ where }),
            this.prisma.mediaReport.findMany({
                where,
                include: {
                    album: { select: { id: true, title: true, status: true } },
                    church: { select: { id: true, name: true } },
                    reportedBy: { select: { id: true, firstName: true, surname: true } },
                    resolvedBy: { select: { id: true, firstName: true, surname: true } },
                },
                orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
            }),
        ]);
        return {
            data: rows,
            meta: (0, pagination_util_1.buildPaginationMeta)(total, page, limit),
        };
    }
    async resolveSuperadminReport(reportId, actor, dto) {
        this.assertSuperadmin(actor);
        const report = await this.prisma.mediaReport.findUnique({
            where: { id: reportId },
        });
        if (!report)
            throw new common_1.NotFoundException('Media report not found.');
        const nextReportStatus = dto.decision === 'dismiss'
            ? client_1.MediaReportStatus.DISMISSED
            : client_1.MediaReportStatus.RESOLVED;
        const updatedReport = await this.prisma.mediaReport.update({
            where: { id: reportId },
            data: {
                status: nextReportStatus,
                resolvedById: actor.id,
                resolution: dto.resolution?.trim() || null,
                resolvedAt: new Date(),
            },
        });
        if (dto.albumStatus) {
            await this.updateAlbumStatus(report.albumId, actor, {
                status: dto.albumStatus,
                reason: dto.resolution || `Updated via report ${reportId}`,
            });
        }
        await this.prisma.mediaModerationLog.create({
            data: {
                albumId: report.albumId,
                actorId: actor.id,
                action: `report.${dto.decision}`,
                previousValue: report.status,
                newValue: nextReportStatus,
                reason: dto.resolution?.trim() || null,
            },
        });
        return updatedReport;
    }
    async replacePersonalPhoto(photoId, file, actor, meta) {
        if (!file) {
            throw new common_1.BadRequestException('Replacement image file is required.');
        }
        const existing = await this.prisma.photo.findFirst({
            where: {
                id: photoId,
                deletedAt: null,
                mediaType: client_1.MediaItemType.IMAGE,
            },
            include: { album: true },
        });
        if (!existing) {
            throw new common_1.NotFoundException('Photo to replace was not found.');
        }
        if (existing.uploaderId !== actor.id) {
            throw new common_1.ForbiddenException('You can only replace your own uploaded photos.');
        }
        if (meta.consentConfirmed === false) {
            throw new common_1.BadRequestException('Consent confirmation is required.');
        }
        const personalAlbum = existing.album ?? (await this.getOrCreatePersonalAlbum(actor));
        const churchId = existing.churchId || actor.churchId;
        const processed = await (0, media_processor_util_1.processGalleryImage)(file.buffer, file.mimetype, file.originalname);
        const storedKeys = await (0, media_processor_util_1.storeProcessedGalleryImage)(churchId, personalAlbum.id, processed);
        const autoApprove = actor.verificationState === client_1.VerificationState.verified && !meta.hasMinors;
        const now = new Date();
        const created = await this.prisma.$transaction(async (tx) => {
            await tx.photo.update({
                where: { id: existing.id },
                data: {
                    deletedAt: now,
                    originalFileKey: null,
                    processedFileKey: null,
                    thumbnailFileKey: null,
                },
            });
            const replacement = await tx.photo.create({
                data: {
                    albumId: personalAlbum.id,
                    churchId,
                    uploaderId: actor.id,
                    mediaType: client_1.MediaItemType.IMAGE,
                    fileUrl: '',
                    originalFileKey: storedKeys.originalFileKey,
                    processedFileKey: storedKeys.processedFileKey,
                    thumbnailFileKey: storedKeys.thumbnailFileKey,
                    caption: meta.caption !== undefined
                        ? meta.caption.trim() || null
                        : existing.caption,
                    category: existing.category ?? client_1.PhotoCategory.other,
                    hasMinors: Boolean(meta.hasMinors),
                    consentConfirmed: meta.consentConfirmed ?? true,
                    parentalConsentConfirmed: Boolean(meta.hasMinors),
                    status: autoApprove
                        ? client_1.PhotoStatus.approved
                        : actor.verificationState === client_1.VerificationState.verified
                            ? client_1.PhotoStatus.pending_review
                            : client_1.PhotoStatus.held_unverified,
                    verificationStatus: autoApprove
                        ? client_1.MediaVerificationStatus.VERIFIED
                        : client_1.MediaVerificationStatus.UNVERIFIED,
                    approvedAt: autoApprove ? now : null,
                },
                include: { uploader: true },
            });
            await tx.mediaModerationLog.create({
                data: {
                    photoId: replacement.id,
                    albumId: personalAlbum.id,
                    actorId: actor.id,
                    action: 'media.replaced_slot',
                    previousValue: existing.id,
                    newValue: replacement.id,
                },
            });
            return replacement;
        });
        const updatedWithUrl = await this.prisma.photo.update({
            where: { id: created.id },
            data: {
                fileUrl: `/api/v1/gallery/media/${created.id}/file?variant=processed`,
            },
            include: { uploader: true },
        });
        await (0, media_processor_util_1.deleteStoredMediaFiles)([
            existing.originalFileKey,
            existing.processedFileKey,
            existing.thumbnailFileKey,
        ]);
        const imageCount = await this.prisma.photo.count({
            where: {
                albumId: personalAlbum.id,
                mediaType: client_1.MediaItemType.IMAGE,
                deletedAt: null,
            },
        });
        return {
            photo: this.serializeMediaItem(updatedWithUrl, actor),
            replacedPhotoId: existing.id,
            imageCount,
            imageLimit: exports.MEMBER_PERSONAL_IMAGE_LIMIT,
            remainingImageAllowance: Math.max(0, exports.MEMBER_PERSONAL_IMAGE_LIMIT - imageCount),
        };
    }
    async reportPhoto(photoId, reporter, dto) {
        const photo = await this.prisma.photo.findFirst({
            where: { id: photoId, deletedAt: null },
            include: {
                church: { select: { id: true, name: true, adminMemberId: true } },
                uploader: { select: { id: true, firstName: true, surname: true } },
            },
        });
        if (!photo)
            throw new common_1.NotFoundException('Photo not found.');
        if (photo.uploaderId === reporter.id) {
            throw new common_1.BadRequestException('You cannot report your own photo.');
        }
        const mappedReason = dto.category === 'safeguarding'
            ? client_1.ReportReason.minor_removal_request
            : dto.category === 'other'
                ? client_1.ReportReason.other
                : client_1.ReportReason.inappropriate;
        const categoryLabel = dto.category === 'nudity'
            ? 'NUDITY'
            : dto.category === 'lewd_content'
                ? 'LEWD CONTENT'
                : dto.category === 'violation'
                    ? 'COMMUNITY VIOLATION'
                    : dto.category === 'safeguarding'
                        ? 'SAFEGUARDING'
                        : 'OTHER';
        const detail = dto.detail?.trim()
            ? `[${categoryLabel}] ${dto.detail.trim()}`
            : `[${categoryLabel}] Reported by member`;
        const report = await this.prisma.report.create({
            data: {
                subjectType: client_1.ReportSubjectType.photo,
                subjectId: photoId,
                reporterId: reporter.id,
                reason: mappedReason,
                detail,
            },
        });
        if (dto.category === 'safeguarding') {
            await this.prisma.photo.update({
                where: { id: photoId },
                data: { status: client_1.PhotoStatus.pending_review },
            });
        }
        await this.prisma.mediaModerationLog.create({
            data: {
                photoId,
                albumId: photo.albumId,
                actorId: reporter.id,
                action: 'media.reported',
                reason: detail,
            },
        });
        if (this.prisma.notification) {
            const superAdmins = await this.prisma.member.findMany({
                where: { isPlatformAdmin: true, deletedAt: null },
                select: { id: true },
            });
            const recipientIds = new Set(superAdmins.map((s) => s.id));
            if (photo.church?.adminMemberId) {
                recipientIds.add(photo.church.adminMemberId);
            }
            const uploaderName = photo.uploader
                ? `${photo.uploader.firstName} ${photo.uploader.surname}`.trim()
                : 'Member';
            await Promise.all(Array.from(recipientIds).map((memberId) => this.prisma.notification.create({
                data: {
                    memberId,
                    type: 'photo_reported',
                    subjectType: 'photo',
                    subjectId: photoId,
                    title: `Photo Reported (${categoryLabel})`,
                    body: `A photo uploaded by ${uploaderName} was reported for ${categoryLabel.toLowerCase()}.`,
                },
            })));
        }
        return report;
    }
    async listAdminMemberPhotos(actor, query) {
        const authorizedChurchIds = await this.getAuthorizedChurchIds(actor);
        if (!actor.isPlatformAdmin && authorizedChurchIds.length === 0) {
            throw new common_1.ForbiddenException('Only Church Admins or Super Admins can inspect all member photos.');
        }
        if (query.churchId &&
            !actor.isPlatformAdmin &&
            !authorizedChurchIds.includes(query.churchId)) {
            throw new common_1.ForbiddenException('You can only inspect member photos in your assigned church.');
        }
        const where = {
            deletedAt: null,
            mediaType: client_1.MediaItemType.IMAGE,
            ...(!actor.isPlatformAdmin
                ? { churchId: { in: authorizedChurchIds } }
                : query.churchId
                    ? { churchId: query.churchId }
                    : {}),
            ...(query.memberId ? { uploaderId: query.memberId } : {}),
        };
        if (query.view === 'flagged') {
            where.status = { in: [client_1.PhotoStatus.rejected, client_1.PhotoStatus.removed] };
        }
        else if (query.view === 'approved') {
            where.status = client_1.PhotoStatus.approved;
        }
        else if (query.view === 'pending') {
            where.status = { in: [client_1.PhotoStatus.pending_review, client_1.PhotoStatus.held_unverified] };
        }
        const photos = await this.prisma.photo.findMany({
            where,
            include: {
                uploader: {
                    select: {
                        id: true,
                        firstName: true,
                        middleName: true,
                        surname: true,
                        photoUrl: true,
                        churchId: true,
                        verificationState: true,
                        suspensionReason: true,
                        profileVisibility: true,
                    },
                },
                church: { select: { id: true, name: true } },
                album: { select: { id: true, title: true, albumType: true, status: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 200,
        });
        const photoIds = photos.map((p) => p.id);
        const reports = photoIds.length > 0 && this.prisma.report
            ? await this.prisma.report.findMany({
                where: {
                    subjectType: client_1.ReportSubjectType.photo,
                    subjectId: { in: photoIds },
                },
                include: {
                    reporter: { select: { id: true, firstName: true, surname: true } },
                },
                orderBy: { createdAt: 'desc' },
            })
            : [];
        const reportsByPhoto = new Map();
        for (const r of reports) {
            const list = reportsByPhoto.get(r.subjectId) ?? [];
            list.push(r);
            reportsByPhoto.set(r.subjectId, list);
        }
        const search = query.search?.trim().toLowerCase() ?? '';
        const items = photos
            .map((p) => {
            const photoReports = reportsByPhoto.get(p.id) ?? [];
            const openReportsCount = photoReports.filter((r) => r.status === client_1.ReportStatus.open).length;
            const uploaderName = p.uploader
                ? [p.uploader.firstName, p.uploader.middleName, p.uploader.surname]
                    .filter(Boolean)
                    .join(' ')
                    .trim()
                : 'Member';
            const isBlockedUser = p.uploader?.verificationState === client_1.VerificationState.suspended &&
                typeof p.uploader?.suspensionReason === 'string' &&
                p.uploader.suspensionReason.startsWith('[BLOCKED]');
            return {
                ...this.serializeMediaItem(p, actor),
                church: p.church,
                album: p.album,
                uploaderProfile: p.uploader
                    ? {
                        id: p.uploader.id,
                        fullName: uploaderName,
                        photoUrl: p.uploader.photoUrl,
                        verificationState: p.uploader.verificationState,
                        isBlocked: isBlockedUser,
                        isSuspended: p.uploader.verificationState === client_1.VerificationState.suspended,
                    }
                    : null,
                isFlagged: p.status === client_1.PhotoStatus.rejected || p.status === client_1.PhotoStatus.removed,
                openReportsCount,
                reports: photoReports.map((r) => ({
                    id: r.id,
                    reason: r.reason,
                    detail: r.detail,
                    status: r.status,
                    createdAt: r.createdAt,
                    reporterName: r.reporter
                        ? `${r.reporter.firstName} ${r.reporter.surname}`.trim()
                        : 'Member',
                })),
            };
        })
            .filter((item) => {
            if (query.view === 'reported' && item.openReportsCount === 0) {
                return false;
            }
            if (search.length > 0) {
                const hay = `${item.uploaderProfile?.fullName ?? ''} ${item.caption ?? ''} ${item.church?.name ?? ''}`.toLowerCase();
                if (!hay.includes(search))
                    return false;
            }
            return true;
        });
        return items;
    }
    async flagPhoto(photoId, actor, dto) {
        const photo = await this.prisma.photo.findFirst({
            where: { id: photoId, deletedAt: null },
        });
        if (!photo)
            throw new common_1.NotFoundException('Media item not found.');
        await this.assertChurchModerator(actor, photo.churchId);
        const reason = dto.reason.trim();
        const flagReason = reason.startsWith('Flagged:')
            ? reason
            : `Flagged: ${reason}`;
        const now = new Date();
        const updated = await this.prisma.$transaction(async (tx) => {
            const updatedPhoto = await tx.photo.update({
                where: { id: photoId },
                data: {
                    status: client_1.PhotoStatus.rejected,
                    rejectionReason: flagReason,
                    rejectedById: actor.id,
                    rejectedAt: now,
                },
                include: { uploader: true },
            });
            if (tx.report) {
                await tx.report.updateMany({
                    where: {
                        subjectType: client_1.ReportSubjectType.photo,
                        subjectId: photoId,
                        status: client_1.ReportStatus.open,
                    },
                    data: {
                        status: client_1.ReportStatus.actioned,
                        handledById: actor.id,
                        handledAt: now,
                        resolutionNote: flagReason,
                    },
                });
            }
            await tx.moderationAction.create({
                data: {
                    subjectType: client_1.ModerationSubjectType.photo,
                    subjectId: photoId,
                    moderatorId: actor.id,
                    action: client_1.ModerationActionType.reject,
                    reason: flagReason,
                },
            });
            await tx.mediaModerationLog.create({
                data: {
                    photoId,
                    albumId: photo.albumId,
                    actorId: actor.id,
                    action: 'media.flagged',
                    previousValue: photo.status,
                    newValue: client_1.PhotoStatus.rejected,
                    reason: flagReason,
                },
            });
            return updatedPhoto;
        });
        if (this.prisma.notification) {
            await this.prisma.notification.create({
                data: {
                    memberId: photo.uploaderId,
                    type: 'photo_flagged',
                    subjectType: 'photo',
                    subjectId: photoId,
                    title: 'Photo Flagged by Admin',
                    body: `Your uploaded photo was flagged and hidden: ${reason}`,
                },
            });
        }
        return this.serializeMediaItem(updated, actor);
    }
    async blockMemberFromGallery(memberId, actor, dto) {
        const target = await this.prisma.member.findFirst({
            where: { id: memberId, deletedAt: null },
        });
        if (!target)
            throw new common_1.NotFoundException('Member not found.');
        if (target.isPlatformAdmin) {
            throw new common_1.ForbiddenException('Cannot block the Super Admin.');
        }
        if (target.id === actor.id) {
            throw new common_1.BadRequestException('You cannot block your own account.');
        }
        await this.assertChurchModerator(actor, target.churchId);
        const reason = dto.reason.trim();
        const blockedReason = reason.startsWith('[BLOCKED]')
            ? reason
            : `[BLOCKED] ${reason}`;
        const now = new Date();
        const updatedMember = await this.prisma.$transaction(async (tx) => {
            const m = await tx.member.update({
                where: { id: memberId },
                data: {
                    verificationState: client_1.VerificationState.suspended,
                    suspensionReason: blockedReason,
                    suspendedAt: now,
                    suspendedById: actor.id,
                },
            });
            await tx.session.updateMany({
                where: { memberId, revokedAt: null },
                data: { revokedAt: now },
            });
            const userPhotos = await tx.photo.findMany({
                where: { uploaderId: memberId, deletedAt: null },
                select: { id: true },
            });
            const userPhotoIds = userPhotos.map((p) => p.id);
            await tx.photo.updateMany({
                where: { uploaderId: memberId, deletedAt: null },
                data: {
                    status: client_1.PhotoStatus.removed,
                    rejectionReason: blockedReason,
                    rejectedById: actor.id,
                    rejectedAt: now,
                },
            });
            if (userPhotoIds.length > 0 && tx.report) {
                await tx.report.updateMany({
                    where: {
                        subjectType: client_1.ReportSubjectType.photo,
                        subjectId: { in: userPhotoIds },
                        status: client_1.ReportStatus.open,
                    },
                    data: {
                        status: client_1.ReportStatus.actioned,
                        handledById: actor.id,
                        handledAt: now,
                        resolutionNote: `Account blocked: ${reason}`,
                    },
                });
            }
            if (tx.auditLog) {
                await tx.auditLog.create({
                    data: {
                        actorId: actor.id,
                        action: 'member:block',
                        entityType: 'member',
                        entityId: memberId,
                        metadata: { reason },
                    },
                });
            }
            return m;
        });
        return {
            blocked: true,
            memberId: updatedMember.id,
            verificationState: updatedMember.verificationState,
            reason,
        };
    }
};
exports.GalleryService = GalleryService;
exports.GalleryService = GalleryService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], GalleryService);
//# sourceMappingURL=gallery.service.js.map