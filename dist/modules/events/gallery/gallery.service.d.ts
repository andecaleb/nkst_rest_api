import { AlbumStatus, ChurchStatus, MediaVerificationStatus, PhotoCategory, PhotoStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { AddVideoLinkDto, BulkApproveAlbumPendingDto, BulkMediaModerationDto, CreateAlbumDto, CreateMediaReportDto, FilterAdminAlbumsDto, FilterMediaReportsDto, ResolveMediaReportDto, ReviewPhotoDto, UpdateAlbumDto, UpdateAlbumStatusDto, UploadPhotoDto, VerifyMediaDto } from './gallery.dto';
import { AuthenticatedUser } from '../../../common/decorators/current-user.decorator';
export declare const MEMBER_PERSONAL_IMAGE_LIMIT = 20;
export declare function isMediaItemPubliclyVisible(item: {
    status: PhotoStatus;
    verificationStatus: MediaVerificationStatus;
    deletedAt: Date | null;
    album?: {
        status: AlbumStatus;
        deletedAt: Date | null;
    } | null;
    church?: {
        status: ChurchStatus;
        deletedAt: Date | null;
    } | null;
}): boolean;
export declare class GalleryService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private hasGalleryPermission;
    private getAuthorizedChurchIds;
    private assertChurchModerator;
    private assertSuperadmin;
    private buildMediaUrls;
    private serializeMediaItem;
    private ensureChurchGallery;
    createAlbum(churchId: string, actor: AuthenticatedUser, dto: CreateAlbumDto): Promise<{
        description: string | null;
        title: string;
        churchId: string | null;
        id: string;
        status: import(".prisma/client").$Enums.AlbumStatus;
        createdAt: Date;
        updatedAt: Date;
        deletedAt: Date | null;
        eventName: string | null;
        createdById: string | null;
        eventDate: Date | null;
        creatorType: import(".prisma/client").$Enums.AlbumCreatorType;
        albumType: import(".prisma/client").$Enums.AlbumType;
        statusReason: string | null;
        statusChangedAt: Date | null;
        coverPhotoId: string | null;
        galleryId: string;
        ownerMemberId: string | null;
        statusChangedById: string | null;
    }>;
    updateAlbum(albumId: string, actor: AuthenticatedUser, dto: UpdateAlbumDto): Promise<{
        description: string | null;
        title: string;
        churchId: string | null;
        id: string;
        status: import(".prisma/client").$Enums.AlbumStatus;
        createdAt: Date;
        updatedAt: Date;
        deletedAt: Date | null;
        eventName: string | null;
        createdById: string | null;
        eventDate: Date | null;
        creatorType: import(".prisma/client").$Enums.AlbumCreatorType;
        albumType: import(".prisma/client").$Enums.AlbumType;
        statusReason: string | null;
        statusChangedAt: Date | null;
        coverPhotoId: string | null;
        galleryId: string;
        ownerMemberId: string | null;
        statusChangedById: string | null;
    }>;
    deleteAlbum(albumId: string, actor: AuthenticatedUser): Promise<{
        deleted: boolean;
    }>;
    getOrCreatePersonalAlbum(user: AuthenticatedUser): Promise<{
        imageCount: number;
        imageLimit: number;
        remainingImageAllowance: number;
        description: string | null;
        title: string;
        churchId: string | null;
        id: string;
        status: import(".prisma/client").$Enums.AlbumStatus;
        createdAt: Date;
        updatedAt: Date;
        deletedAt: Date | null;
        eventName: string | null;
        createdById: string | null;
        eventDate: Date | null;
        creatorType: import(".prisma/client").$Enums.AlbumCreatorType;
        albumType: import(".prisma/client").$Enums.AlbumType;
        statusReason: string | null;
        statusChangedAt: Date | null;
        coverPhotoId: string | null;
        galleryId: string;
        ownerMemberId: string | null;
        statusChangedById: string | null;
    }>;
    listAlbums(churchId: string): Promise<({
        _count: {
            photos: number;
        };
    } & {
        description: string | null;
        title: string;
        churchId: string | null;
        id: string;
        status: import(".prisma/client").$Enums.AlbumStatus;
        createdAt: Date;
        updatedAt: Date;
        deletedAt: Date | null;
        eventName: string | null;
        createdById: string | null;
        eventDate: Date | null;
        creatorType: import(".prisma/client").$Enums.AlbumCreatorType;
        albumType: import(".prisma/client").$Enums.AlbumType;
        statusReason: string | null;
        statusChangedAt: Date | null;
        coverPhotoId: string | null;
        galleryId: string;
        ownerMemberId: string | null;
        statusChangedById: string | null;
    })[]>;
    listAdminAlbums(query: FilterAdminAlbumsDto, actor: AuthenticatedUser): Promise<{
        data: {
            id: string;
            churchId: string | null;
            church: {
                name: string;
                id: string;
            } | null;
            title: string;
            description: string | null;
            eventName: string | null;
            eventDate: Date | null;
            albumType: import(".prisma/client").$Enums.AlbumType;
            creatorType: import(".prisma/client").$Enums.AlbumCreatorType;
            status: import(".prisma/client").$Enums.AlbumStatus;
            statusReason: string | null;
            ownerName: string;
            totalMediaCount: number;
            pendingCount: number;
            approvedCount: number;
            openReportsCount: number;
            createdAt: Date;
            updatedAt: Date;
        }[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
    }>;
    getAdminAlbumDetail(albumId: string, actor: AuthenticatedUser): Promise<{
        churchId: string;
        photos: {
            id: any;
            albumId: any;
            churchId: any;
            uploaderId: any;
            mediaType: any;
            fileUrl: string;
            thumbnailUrl: string | null;
            externalUrl: string | null;
            provider: any;
            providerMediaId: any;
            caption: any;
            category: any;
            eventName: any;
            hasMinors: any;
            consentConfirmed: any;
            parentalConsentConfirmed: any;
            status: any;
            verificationStatus: any;
            rejectionReason: any;
            allowDownload: boolean;
            createdAt: any;
            updatedAt: any;
            uploader: {
                id: string;
                fullName: string;
                photoUrl: string;
                churchId: string;
                church: {
                    id: string;
                    name: string;
                    state?: string;
                    lga?: string;
                } | undefined;
                isVerified: boolean;
                verificationBadge: string;
                profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
            } | null | undefined;
        }[];
        church: {
            name: string;
            id: string;
        } | null;
        gallery: {
            churchId: string;
            id: string;
            createdAt: Date;
            updatedAt: Date;
        };
        moderationLogs: ({
            actor: {
                firstName: string;
                surname: string;
                id: string;
            };
        } & {
            id: string;
            createdAt: Date;
            albumId: string | null;
            action: string;
            actorId: string;
            reason: string | null;
            previousValue: string | null;
            newValue: string | null;
            photoId: string | null;
        })[];
        createdBy: {
            firstName: string;
            surname: string;
            id: string;
        } | null;
        reports: ({
            reportedBy: {
                firstName: string;
                surname: string;
                id: string;
            };
            resolvedBy: {
                firstName: string;
                surname: string;
                id: string;
            } | null;
        } & {
            description: string;
            churchId: string;
            id: string;
            status: import(".prisma/client").$Enums.MediaReportStatus;
            createdAt: Date;
            category: import(".prisma/client").$Enums.MediaReportCategory;
            albumId: string;
            details: string | null;
            resolution: string | null;
            reportedById: string;
            resolvedById: string | null;
            resolvedAt: Date | null;
        })[];
        ownerMember: {
            firstName: string;
            surname: string;
            id: string;
        } | null;
        description: string | null;
        title: string;
        id: string;
        status: import(".prisma/client").$Enums.AlbumStatus;
        createdAt: Date;
        updatedAt: Date;
        deletedAt: Date | null;
        eventName: string | null;
        createdById: string | null;
        eventDate: Date | null;
        creatorType: import(".prisma/client").$Enums.AlbumCreatorType;
        albumType: import(".prisma/client").$Enums.AlbumType;
        statusReason: string | null;
        statusChangedAt: Date | null;
        coverPhotoId: string | null;
        galleryId: string;
        ownerMemberId: string | null;
        statusChangedById: string | null;
    }>;
    uploadImagesToAlbum(albumId: string | null, files: Array<{
        originalname: string;
        mimetype: string;
        buffer: Buffer;
    }>, actor: AuthenticatedUser, meta: {
        caption?: string;
        category?: PhotoCategory;
        eventName?: string;
        hasMinors?: boolean;
        consentConfirmed?: boolean;
        parentalConsentConfirmed?: boolean;
    }): Promise<{
        imageCount?: number | undefined;
        imageLimit?: number | undefined;
        remainingImageAllowance?: number | undefined;
        albumId: string;
        uploaded: any[];
        failed: {
            fileName: string;
            error: string;
        }[];
    }>;
    addVideoLink(albumId: string | null, actor: AuthenticatedUser, dto: AddVideoLinkDto): Promise<{
        id: any;
        albumId: any;
        churchId: any;
        uploaderId: any;
        mediaType: any;
        fileUrl: string;
        thumbnailUrl: string | null;
        externalUrl: string | null;
        provider: any;
        providerMediaId: any;
        caption: any;
        category: any;
        eventName: any;
        hasMinors: any;
        consentConfirmed: any;
        parentalConsentConfirmed: any;
        status: any;
        verificationStatus: any;
        rejectionReason: any;
        allowDownload: boolean;
        createdAt: any;
        updatedAt: any;
        uploader: {
            id: string;
            fullName: string;
            photoUrl: string;
            churchId: string;
            church: {
                id: string;
                name: string;
                state?: string;
                lga?: string;
            } | undefined;
            isVerified: boolean;
            verificationBadge: string;
            profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
        } | null | undefined;
    }>;
    getAuthorizedMediaFilePath(photoId: string, variant: 'processed' | 'thumbnail' | 'original', viewer?: AuthenticatedUser): Promise<string>;
    uploadPhoto(user: AuthenticatedUser, dto: UploadPhotoDto): Promise<{
        id: any;
        albumId: any;
        churchId: any;
        uploaderId: any;
        mediaType: any;
        fileUrl: string;
        thumbnailUrl: string | null;
        externalUrl: string | null;
        provider: any;
        providerMediaId: any;
        caption: any;
        category: any;
        eventName: any;
        hasMinors: any;
        consentConfirmed: any;
        parentalConsentConfirmed: any;
        status: any;
        verificationStatus: any;
        rejectionReason: any;
        allowDownload: boolean;
        createdAt: any;
        updatedAt: any;
        uploader: {
            id: string;
            fullName: string;
            photoUrl: string;
            churchId: string;
            church: {
                id: string;
                name: string;
                state?: string;
                lga?: string;
            } | undefined;
            isVerified: boolean;
            verificationBadge: string;
            profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
        } | null | undefined;
    }>;
    listPhotos(filters: {
        churchId?: string;
        category?: PhotoCategory;
        albumId?: string;
        eventName?: string;
        uploaderId?: string;
    }, viewer?: AuthenticatedUser): Promise<{
        church: {
            id: string;
            name: string;
        } | undefined;
        album: {
            id: string;
            title: string;
        } | undefined;
        id: any;
        albumId: any;
        churchId: any;
        uploaderId: any;
        mediaType: any;
        fileUrl: string;
        thumbnailUrl: string | null;
        externalUrl: string | null;
        provider: any;
        providerMediaId: any;
        caption: any;
        category: any;
        eventName: any;
        hasMinors: any;
        consentConfirmed: any;
        parentalConsentConfirmed: any;
        status: any;
        verificationStatus: any;
        rejectionReason: any;
        allowDownload: boolean;
        createdAt: any;
        updatedAt: any;
        uploader: {
            id: string;
            fullName: string;
            photoUrl: string;
            churchId: string;
            church: {
                id: string;
                name: string;
                state?: string;
                lga?: string;
            } | undefined;
            isVerified: boolean;
            verificationBadge: string;
            profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
        } | null | undefined;
    }[]>;
    listMyMedia(user: AuthenticatedUser): Promise<{
        personalAlbum: {
            imageCount: number;
            imageLimit: number;
            remainingImageAllowance: number;
            description: string | null;
            title: string;
            churchId: string | null;
            id: string;
            status: import(".prisma/client").$Enums.AlbumStatus;
            createdAt: Date;
            updatedAt: Date;
            deletedAt: Date | null;
            eventName: string | null;
            createdById: string | null;
            eventDate: Date | null;
            creatorType: import(".prisma/client").$Enums.AlbumCreatorType;
            albumType: import(".prisma/client").$Enums.AlbumType;
            statusReason: string | null;
            statusChangedAt: Date | null;
            coverPhotoId: string | null;
            galleryId: string;
            ownerMemberId: string | null;
            statusChangedById: string | null;
        };
        items: {
            id: any;
            albumId: any;
            churchId: any;
            uploaderId: any;
            mediaType: any;
            fileUrl: string;
            thumbnailUrl: string | null;
            externalUrl: string | null;
            provider: any;
            providerMediaId: any;
            caption: any;
            category: any;
            eventName: any;
            hasMinors: any;
            consentConfirmed: any;
            parentalConsentConfirmed: any;
            status: any;
            verificationStatus: any;
            rejectionReason: any;
            allowDownload: boolean;
            createdAt: any;
            updatedAt: any;
            uploader: {
                id: string;
                fullName: string;
                photoUrl: string;
                churchId: string;
                church: {
                    id: string;
                    name: string;
                    state?: string;
                    lga?: string;
                } | undefined;
                isVerified: boolean;
                verificationBadge: string;
                profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
            } | null | undefined;
        }[];
    }>;
    getReviewQueue(actor: AuthenticatedUser): Promise<{
        church: {
            name: string;
            id: string;
        };
        album: {
            title: string;
            id: string;
            status: import(".prisma/client").$Enums.AlbumStatus;
        } | null;
        id: any;
        albumId: any;
        churchId: any;
        uploaderId: any;
        mediaType: any;
        fileUrl: string;
        thumbnailUrl: string | null;
        externalUrl: string | null;
        provider: any;
        providerMediaId: any;
        caption: any;
        category: any;
        eventName: any;
        hasMinors: any;
        consentConfirmed: any;
        parentalConsentConfirmed: any;
        status: any;
        verificationStatus: any;
        rejectionReason: any;
        allowDownload: boolean;
        createdAt: any;
        updatedAt: any;
        uploader: {
            id: string;
            fullName: string;
            photoUrl: string;
            churchId: string;
            church: {
                id: string;
                name: string;
                state?: string;
                lga?: string;
            } | undefined;
            isVerified: boolean;
            verificationBadge: string;
            profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
        } | null | undefined;
    }[]>;
    reviewPhoto(photoId: string, actor: AuthenticatedUser, dto: ReviewPhotoDto): Promise<{
        id: any;
        albumId: any;
        churchId: any;
        uploaderId: any;
        mediaType: any;
        fileUrl: string;
        thumbnailUrl: string | null;
        externalUrl: string | null;
        provider: any;
        providerMediaId: any;
        caption: any;
        category: any;
        eventName: any;
        hasMinors: any;
        consentConfirmed: any;
        parentalConsentConfirmed: any;
        status: any;
        verificationStatus: any;
        rejectionReason: any;
        allowDownload: boolean;
        createdAt: any;
        updatedAt: any;
        uploader: {
            id: string;
            fullName: string;
            photoUrl: string;
            churchId: string;
            church: {
                id: string;
                name: string;
                state?: string;
                lga?: string;
            } | undefined;
            isVerified: boolean;
            verificationBadge: string;
            profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
        } | null | undefined;
    }>;
    verifyMedia(photoId: string, actor: AuthenticatedUser, dto: VerifyMediaDto): Promise<{
        id: any;
        albumId: any;
        churchId: any;
        uploaderId: any;
        mediaType: any;
        fileUrl: string;
        thumbnailUrl: string | null;
        externalUrl: string | null;
        provider: any;
        providerMediaId: any;
        caption: any;
        category: any;
        eventName: any;
        hasMinors: any;
        consentConfirmed: any;
        parentalConsentConfirmed: any;
        status: any;
        verificationStatus: any;
        rejectionReason: any;
        allowDownload: boolean;
        createdAt: any;
        updatedAt: any;
        uploader: {
            id: string;
            fullName: string;
            photoUrl: string;
            churchId: string;
            church: {
                id: string;
                name: string;
                state?: string;
                lga?: string;
            } | undefined;
            isVerified: boolean;
            verificationBadge: string;
            profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
        } | null | undefined;
    }>;
    deleteMedia(photoId: string, actor: AuthenticatedUser): Promise<{
        deleted: boolean;
    }>;
    bulkModerateMedia(actor: AuthenticatedUser, dto: BulkMediaModerationDto): Promise<{
        succeeded: number;
        skipped: number;
        failed: {
            photoId: string;
            error: string;
        }[];
    }>;
    bulkApproveAlbumPending(albumId: string, actor: AuthenticatedUser, dto: BulkApproveAlbumPendingDto): Promise<{
        succeeded: number;
        skipped: number;
        failed: never[];
    }>;
    updateAlbumStatus(albumId: string, actor: AuthenticatedUser, dto: UpdateAlbumStatusDto): Promise<{
        description: string | null;
        title: string;
        churchId: string | null;
        id: string;
        status: import(".prisma/client").$Enums.AlbumStatus;
        createdAt: Date;
        updatedAt: Date;
        deletedAt: Date | null;
        eventName: string | null;
        createdById: string | null;
        eventDate: Date | null;
        creatorType: import(".prisma/client").$Enums.AlbumCreatorType;
        albumType: import(".prisma/client").$Enums.AlbumType;
        statusReason: string | null;
        statusChangedAt: Date | null;
        coverPhotoId: string | null;
        galleryId: string;
        ownerMemberId: string | null;
        statusChangedById: string | null;
    }>;
    reportAlbumToSuperadmin(albumId: string, actor: AuthenticatedUser, dto: CreateMediaReportDto): Promise<{
        description: string;
        churchId: string;
        id: string;
        status: import(".prisma/client").$Enums.MediaReportStatus;
        createdAt: Date;
        category: import(".prisma/client").$Enums.MediaReportCategory;
        albumId: string;
        details: string | null;
        resolution: string | null;
        reportedById: string;
        resolvedById: string | null;
        resolvedAt: Date | null;
    }>;
    listSuperadminReports(query: FilterMediaReportsDto, actor: AuthenticatedUser): Promise<{
        data: ({
            church: {
                name: string;
                id: string;
            };
            album: {
                title: string;
                id: string;
                status: import(".prisma/client").$Enums.AlbumStatus;
            };
            reportedBy: {
                firstName: string;
                surname: string;
                id: string;
            };
            resolvedBy: {
                firstName: string;
                surname: string;
                id: string;
            } | null;
        } & {
            description: string;
            churchId: string;
            id: string;
            status: import(".prisma/client").$Enums.MediaReportStatus;
            createdAt: Date;
            category: import(".prisma/client").$Enums.MediaReportCategory;
            albumId: string;
            details: string | null;
            resolution: string | null;
            reportedById: string;
            resolvedById: string | null;
            resolvedAt: Date | null;
        })[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
    }>;
    resolveSuperadminReport(reportId: string, actor: AuthenticatedUser, dto: ResolveMediaReportDto): Promise<{
        description: string;
        churchId: string;
        id: string;
        status: import(".prisma/client").$Enums.MediaReportStatus;
        createdAt: Date;
        category: import(".prisma/client").$Enums.MediaReportCategory;
        albumId: string;
        details: string | null;
        resolution: string | null;
        reportedById: string;
        resolvedById: string | null;
        resolvedAt: Date | null;
    }>;
}
