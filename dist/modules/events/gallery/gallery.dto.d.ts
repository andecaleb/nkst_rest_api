import { AlbumCreatorType, AlbumStatus, MediaReportCategory, MediaReportStatus, MediaVerificationStatus, PhotoCategory } from '@prisma/client';
export declare class CreateAlbumDto {
    title: string;
    description?: string;
    eventName?: string;
    eventDate?: string;
}
export declare class UpdateAlbumDto {
    title?: string;
    description?: string;
    eventName?: string;
    eventDate?: string;
}
export declare class UpdateAlbumStatusDto {
    status: AlbumStatus;
    reason?: string;
}
export declare class UploadPhotoDto {
    fileUrl: string;
    caption?: string;
    category: PhotoCategory;
    albumId?: string;
    eventName?: string;
    consentConfirmed: boolean;
    hasMinors: boolean;
    parentalConsentConfirmed?: boolean;
}
export declare class AddVideoLinkDto {
    externalUrl: string;
    caption?: string;
    category?: PhotoCategory;
    eventName?: string;
}
export declare class ReviewPhotoDto {
    decision: 'approve' | 'reject';
    reason?: string;
    moveToAlbumId?: string;
}
export declare class VerifyMediaDto {
    verificationStatus: MediaVerificationStatus;
    reason?: string;
}
export declare class BulkMediaModerationDto {
    photoIds: string[];
    decision: 'approve' | 'reject';
    reason?: string;
}
export declare class BulkApproveAlbumPendingDto {
    verifyEligible?: boolean;
}
export declare class FilterAdminAlbumsDto {
    view?: 'all' | 'pending_review' | 'reviewed' | 'blocked' | 'reported';
    search?: string;
    status?: AlbumStatus;
    creatorType?: AlbumCreatorType;
    churchId?: string;
    dateFrom?: string;
    dateTo?: string;
    sortBy?: 'title' | 'createdAt' | 'mediaCount';
    sortOrder?: 'asc' | 'desc';
    page?: number;
    limit?: number;
}
export declare class CreateMediaReportDto {
    category: MediaReportCategory;
    description: string;
    details?: string;
}
export declare class ResolveMediaReportDto {
    decision: 'dismiss' | 'resolve';
    resolution?: string;
    albumStatus?: AlbumStatus;
}
export declare class FilterMediaReportsDto {
    status?: MediaReportStatus;
    churchId?: string;
    page?: number;
    limit?: number;
}
export declare class ReportPhotoDto {
    category: 'nudity' | 'lewd_content' | 'violation' | 'safeguarding' | 'other';
    detail?: string;
}
export declare class FlagPhotoDto {
    reason: string;
}
export declare class BlockMemberFromGalleryDto {
    reason: string;
}
export declare class FilterAdminMemberPhotosDto {
    churchId?: string;
    memberId?: string;
    search?: string;
    view?: 'all' | 'reported' | 'flagged' | 'approved' | 'pending';
}
