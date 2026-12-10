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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GalleryController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const gallery_service_1 = require("./gallery.service");
const gallery_dto_1 = require("./gallery.dto");
const public_decorator_1 = require("../../../common/decorators/public.decorator");
const roles_decorator_1 = require("../../../common/decorators/roles.decorator");
const roles_constant_1 = require("../../../common/constants/roles.constant");
const current_user_decorator_1 = require("../../../common/decorators/current-user.decorator");
const not_suspended_guard_1 = require("../../../common/guards/not-suspended.guard");
const uuid_validation_pipe_1 = require("../../../common/pipes/uuid-validation.pipe");
const media_processor_util_1 = require("./media-processor.util");
let GalleryController = class GalleryController {
    galleryService;
    constructor(galleryService) {
        this.galleryService = galleryService;
    }
    listAlbums(churchId) {
        return this.galleryService.listAlbums(churchId);
    }
    createAlbum(churchId, actor, dto) {
        return this.galleryService.createAlbum(churchId, actor, dto);
    }
    listAdminAlbums(query, actor) {
        return this.galleryService.listAdminAlbums(query, actor);
    }
    getAdminAlbumDetail(albumId, actor) {
        return this.galleryService.getAdminAlbumDetail(albumId, actor);
    }
    updateAlbum(albumId, actor, dto) {
        return this.galleryService.updateAlbum(albumId, actor, dto);
    }
    deleteAlbum(albumId, actor) {
        return this.galleryService.deleteAlbum(albumId, actor);
    }
    updateAlbumStatus(albumId, actor, dto) {
        return this.galleryService.updateAlbumStatus(albumId, actor, dto);
    }
    getMyPersonalAlbum(user) {
        return this.galleryService.getOrCreatePersonalAlbum(user);
    }
    listMyMedia(user) {
        return this.galleryService.listMyMedia(user);
    }
    uploadImagesToAlbum(albumId, files, actor, body) {
        return this.galleryService.uploadImagesToAlbum(albumId, files, actor, {
            caption: body?.caption,
            category: body?.category,
            eventName: body?.eventName,
            hasMinors: body?.hasMinors === 'true' || body?.hasMinors === true,
            consentConfirmed: body?.consentConfirmed === undefined
                ? true
                : body?.consentConfirmed === 'true' || body?.consentConfirmed === true,
            parentalConsentConfirmed: body?.parentalConsentConfirmed === 'true' || body?.parentalConsentConfirmed === true,
        });
    }
    uploadImagesToPersonalAlbum(files, actor, body) {
        return this.galleryService.uploadImagesToAlbum(null, files, actor, {
            caption: body?.caption,
            category: body?.category,
            eventName: body?.eventName,
            hasMinors: body?.hasMinors === 'true' || body?.hasMinors === true,
            consentConfirmed: body?.consentConfirmed === undefined
                ? true
                : body?.consentConfirmed === 'true' || body?.consentConfirmed === true,
            parentalConsentConfirmed: body?.parentalConsentConfirmed === 'true' || body?.parentalConsentConfirmed === true,
        });
    }
    replacePersonalPhoto(photoId, file, actor, body) {
        return this.galleryService.replacePersonalPhoto(photoId, file, actor, {
            caption: body?.caption,
            hasMinors: body?.hasMinors === 'true' || body?.hasMinors === true,
            consentConfirmed: body?.consentConfirmed === undefined
                ? true
                : body?.consentConfirmed === 'true' || body?.consentConfirmed === true,
        });
    }
    addVideoToAlbum(albumId, actor, dto) {
        return this.galleryService.addVideoLink(albumId, actor, dto);
    }
    addVideoToPersonalAlbum(actor, dto) {
        return this.galleryService.addVideoLink(null, actor, dto);
    }
    async serveMediaFile(photoId, variant = 'processed', res, viewer) {
        const filePath = await this.galleryService.getAuthorizedMediaFilePath(photoId, variant, viewer);
        if (filePath.endsWith('.avif')) {
            const jpegBuffer = await (0, media_processor_util_1.transcodeLegacyAvifToJpeg)(filePath);
            res.type('image/jpeg');
            return res.send(jpegBuffer);
        }
        if (filePath.endsWith('.png')) {
            res.type('image/png');
        }
        else if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) {
            res.type('image/jpeg');
        }
        return res.sendFile(filePath);
    }
    listPhotos(churchId, category, albumId, eventName, uploaderId, viewer) {
        return this.galleryService.listPhotos({ churchId, category, albumId, eventName, uploaderId }, viewer);
    }
    uploadPhoto(user, dto) {
        return this.galleryService.uploadPhoto(user, dto);
    }
    getReviewQueue(actor) {
        return this.galleryService.getReviewQueue(actor);
    }
    reviewPhoto(photoId, actor, dto) {
        return this.galleryService.reviewPhoto(photoId, actor, dto);
    }
    verifyMedia(photoId, actor, dto) {
        return this.galleryService.verifyMedia(photoId, actor, dto);
    }
    reportPhoto(photoId, actor, dto) {
        return this.galleryService.reportPhoto(photoId, actor, dto);
    }
    listAdminMemberPhotos(query, actor) {
        return this.galleryService.listAdminMemberPhotos(actor, query);
    }
    flagMemberPhoto(photoId, actor, dto) {
        return this.galleryService.flagPhoto(photoId, actor, dto);
    }
    blockMemberFromGallery(memberId, actor, dto) {
        return this.galleryService.blockMemberFromGallery(memberId, actor, dto);
    }
    deleteMedia(photoId, actor) {
        return this.galleryService.deleteMedia(photoId, actor);
    }
    bulkModerateMedia(actor, dto) {
        return this.galleryService.bulkModerateMedia(actor, dto);
    }
    bulkApproveAlbumPending(albumId, actor, dto) {
        return this.galleryService.bulkApproveAlbumPending(albumId, actor, dto);
    }
    reportAlbumToSuperadmin(albumId, actor, dto) {
        return this.galleryService.reportAlbumToSuperadmin(albumId, actor, dto);
    }
    listSuperadminReports(query, actor) {
        return this.galleryService.listSuperadminReports(query, actor);
    }
    resolveSuperadminReport(reportId, actor, dto) {
        return this.galleryService.resolveSuperadminReport(reportId, actor, dto);
    }
};
exports.GalleryController = GalleryController;
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Get)('churches/:churchId/albums'),
    (0, swagger_1.ApiOperation)({ summary: 'List active public albums in a church gallery' }),
    __param(0, (0, common_1.Param)('churchId', uuid_validation_pipe_1.UuidValidationPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "listAlbums", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Post)('churches/:churchId/albums'),
    (0, swagger_1.ApiOperation)({ summary: 'Create an official church album' }),
    __param(0, (0, common_1.Param)('churchId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.CreateAlbumDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "createAlbum", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Get)('admin/albums'),
    (0, swagger_1.ApiOperation)({
        summary: 'List albums for Media Gallery admin with server-side pagination, search, filters, and sorting',
    }),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [gallery_dto_1.FilterAdminAlbumsDto, Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "listAdminAlbums", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Get)('admin/albums/:albumId'),
    (0, swagger_1.ApiOperation)({ summary: 'Get full album detail, media items, logs, and reports for moderation' }),
    __param(0, (0, common_1.Param)('albumId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "getAdminAlbumDetail", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Patch)('admin/albums/:albumId'),
    (0, swagger_1.ApiOperation)({ summary: 'Update album metadata' }),
    __param(0, (0, common_1.Param)('albumId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.UpdateAlbumDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "updateAlbum", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Delete)('admin/albums/:albumId'),
    (0, swagger_1.ApiOperation)({ summary: 'Soft-delete an album' }),
    __param(0, (0, common_1.Param)('albumId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "deleteAlbum", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Patch)('admin/albums/:albumId/status'),
    (0, swagger_1.ApiOperation)({ summary: 'Change album-level status (ACTIVE, UNDER_REVIEW, BLOCKED, REJECTED)' }),
    __param(0, (0, common_1.Param)('albumId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.UpdateAlbumStatusDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "updateAlbumStatus", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(not_suspended_guard_1.NotSuspendedGuard),
    (0, common_1.Get)('me/personal-album'),
    (0, swagger_1.ApiOperation)({ summary: 'Idempotently provision or retrieve member personal album and quota' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "getMyPersonalAlbum", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Get)('me/media'),
    (0, swagger_1.ApiOperation)({ summary: 'List member own submitted media and statuses' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "listMyMedia", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(not_suspended_guard_1.NotSuspendedGuard),
    (0, common_1.Post)('albums/:albumId/photos/upload'),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FilesInterceptor)('files', 20, {
        limits: { fileSize: media_processor_util_1.MAX_IMAGE_BYTES },
    })),
    (0, swagger_1.ApiOperation)({ summary: 'Upload one or multiple images into an album (processed to 800x600)' }),
    __param(0, (0, common_1.Param)('albumId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, common_1.UploadedFiles)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Array, Object, Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "uploadImagesToAlbum", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(not_suspended_guard_1.NotSuspendedGuard),
    (0, common_1.Post)('me/photos/upload'),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FilesInterceptor)('files', 10, {
        limits: { fileSize: media_processor_util_1.MAX_IMAGE_BYTES },
    })),
    (0, swagger_1.ApiOperation)({ summary: 'Member uploads images to their personal album (10-image limit)' }),
    __param(0, (0, common_1.UploadedFiles)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Array, Object, Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "uploadImagesToPersonalAlbum", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(not_suspended_guard_1.NotSuspendedGuard),
    (0, common_1.Post)('me/photos/:photoId/replace'),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        limits: { fileSize: media_processor_util_1.MAX_IMAGE_BYTES },
    })),
    (0, swagger_1.ApiOperation)({ summary: 'Replace an existing personal profile photo slot (10-image limit)' }),
    __param(0, (0, common_1.Param)('photoId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, common_1.UploadedFile)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "replacePersonalPhoto", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(not_suspended_guard_1.NotSuspendedGuard),
    (0, common_1.Post)('albums/:albumId/videos'),
    (0, swagger_1.ApiOperation)({ summary: 'Add a validated YouTube or Dailymotion video link to an album' }),
    __param(0, (0, common_1.Param)('albumId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.AddVideoLinkDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "addVideoToAlbum", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(not_suspended_guard_1.NotSuspendedGuard),
    (0, common_1.Post)('me/videos'),
    (0, swagger_1.ApiOperation)({ summary: 'Member adds a validated video link to their personal album' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, gallery_dto_1.AddVideoLinkDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "addVideoToPersonalAlbum", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Get)('media/:photoId/file'),
    (0, swagger_1.ApiOperation)({ summary: 'Controlled media file endpoint enforcing centralized visibility policy' }),
    __param(0, (0, common_1.Param)('photoId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, common_1.Query)('variant')),
    __param(2, (0, common_1.Res)()),
    __param(3, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object]),
    __metadata("design:returntype", Promise)
], GalleryController.prototype, "serveMediaFile", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Get)('photos'),
    (0, swagger_1.ApiQuery)({ name: 'churchId', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'category', enum: client_1.PhotoCategory, required: false }),
    (0, swagger_1.ApiQuery)({ name: 'albumId', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'eventName', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'uploaderId', required: false }),
    (0, swagger_1.ApiOperation)({ summary: 'Browse publicly visible approved & verified media' }),
    __param(0, (0, common_1.Query)('churchId')),
    __param(1, (0, common_1.Query)('category')),
    __param(2, (0, common_1.Query)('albumId')),
    __param(3, (0, common_1.Query)('eventName')),
    __param(4, (0, common_1.Query)('uploaderId')),
    __param(5, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "listPhotos", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(not_suspended_guard_1.NotSuspendedGuard),
    (0, common_1.Post)('photos'),
    (0, swagger_1.ApiOperation)({ summary: 'Legacy JSON photo submission endpoint' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, gallery_dto_1.UploadPhotoDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "uploadPhoto", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Get)('review-queue'),
    (0, swagger_1.ApiOperation)({ summary: 'View Media Gallery review queue' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "getReviewQueue", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Patch)('photos/:photoId/review'),
    (0, swagger_1.ApiOperation)({ summary: 'Approve, reject, or move a media item' }),
    __param(0, (0, common_1.Param)('photoId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.ReviewPhotoDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "reviewPhoto", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Patch)('photos/:photoId/verify'),
    (0, swagger_1.ApiOperation)({ summary: 'Verify or unverify a media item independently of moderation' }),
    __param(0, (0, common_1.Param)('photoId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.VerifyMediaDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "verifyMedia", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(not_suspended_guard_1.NotSuspendedGuard),
    (0, common_1.Post)('photos/:photoId/report'),
    (0, swagger_1.ApiOperation)({ summary: 'Report a user photo for nudity, lewd content, or community violation' }),
    __param(0, (0, common_1.Param)('photoId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.ReportPhotoDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "reportPhoto", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Get)('admin/member-photos'),
    (0, swagger_1.ApiOperation)({
        summary: 'List all member uploaded photos with reports and flag state (Church Admin or Super Admin)',
    }),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [gallery_dto_1.FilterAdminMemberPhotosDto, Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "listAdminMemberPhotos", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Patch)('admin/photos/:photoId/flag'),
    (0, swagger_1.ApiOperation)({ summary: 'Flag and hide a member photo (Church Admin or Super Admin)' }),
    __param(0, (0, common_1.Param)('photoId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.FlagPhotoDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "flagMemberPhoto", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Post)('admin/members/:memberId/block'),
    (0, swagger_1.ApiOperation)({ summary: 'Block a member from the platform (Church Admin or Super Admin)' }),
    __param(0, (0, common_1.Param)('memberId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.BlockMemberFromGalleryDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "blockMemberFromGallery", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Delete)('photos/:photoId'),
    (0, swagger_1.ApiOperation)({ summary: 'Soft-delete a media item' }),
    __param(0, (0, common_1.Param)('photoId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "deleteMedia", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Post)('admin/media/bulk'),
    (0, swagger_1.ApiOperation)({ summary: 'Bulk approve or reject selected media items' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, gallery_dto_1.BulkMediaModerationDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "bulkModerateMedia", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Post)('admin/albums/:albumId/approve-pending'),
    (0, swagger_1.ApiOperation)({ summary: 'Bulk approve all eligible pending media items in an album' }),
    __param(0, (0, common_1.Param)('albumId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.BulkApproveAlbumPendingDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "bulkApproveAlbumPending", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Post)('albums/:albumId/report'),
    (0, swagger_1.ApiOperation)({ summary: 'Report an album to Superadmin' }),
    __param(0, (0, common_1.Param)('albumId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.CreateMediaReportDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "reportAlbumToSuperadmin", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, roles_decorator_1.Roles)(roles_constant_1.ROLES.PLATFORM_ADMIN),
    (0, common_1.Get)('superadmin/reports'),
    (0, swagger_1.ApiOperation)({ summary: 'List album reports escalated to Superadmin' }),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [gallery_dto_1.FilterMediaReportsDto, Object]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "listSuperadminReports", null);
__decorate([
    (0, swagger_1.ApiBearerAuth)(),
    (0, roles_decorator_1.Roles)(roles_constant_1.ROLES.PLATFORM_ADMIN),
    (0, common_1.Patch)('superadmin/reports/:reportId'),
    (0, swagger_1.ApiOperation)({ summary: 'Dismiss or resolve an album report (Superadmin only)' }),
    __param(0, (0, common_1.Param)('reportId', uuid_validation_pipe_1.UuidValidationPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, gallery_dto_1.ResolveMediaReportDto]),
    __metadata("design:returntype", void 0)
], GalleryController.prototype, "resolveSuperadminReport", null);
exports.GalleryController = GalleryController = __decorate([
    (0, swagger_1.ApiTags)('07 — Media Gallery'),
    (0, common_1.Controller)('gallery'),
    __metadata("design:paramtypes", [gallery_service_1.GalleryService])
], GalleryController);
//# sourceMappingURL=gallery.controller.js.map