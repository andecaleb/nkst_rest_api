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
exports.FilterAdminMemberPhotosDto = exports.BlockMemberFromGalleryDto = exports.FlagPhotoDto = exports.ReportPhotoDto = exports.FilterMediaReportsDto = exports.ResolveMediaReportDto = exports.CreateMediaReportDto = exports.FilterAdminAlbumsDto = exports.BulkApproveAlbumPendingDto = exports.BulkMediaModerationDto = exports.VerifyMediaDto = exports.ReviewPhotoDto = exports.AddVideoLinkDto = exports.UploadPhotoDto = exports.UpdateAlbumStatusDto = exports.UpdateAlbumDto = exports.CreateAlbumDto = void 0;
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
class CreateAlbumDto {
    title;
    description;
    eventName;
    eventDate;
}
exports.CreateAlbumDto = CreateAlbumDto;
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Harvest 2026 Photos' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(160),
    __metadata("design:type", String)
], CreateAlbumDto.prototype, "title", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], CreateAlbumDto.prototype, "description", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(160),
    __metadata("design:type", String)
], CreateAlbumDto.prototype, "eventName", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreateAlbumDto.prototype, "eventDate", void 0);
class UpdateAlbumDto {
    title;
    description;
    eventName;
    eventDate;
}
exports.UpdateAlbumDto = UpdateAlbumDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(160),
    __metadata("design:type", String)
], UpdateAlbumDto.prototype, "title", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], UpdateAlbumDto.prototype, "description", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(160),
    __metadata("design:type", String)
], UpdateAlbumDto.prototype, "eventName", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], UpdateAlbumDto.prototype, "eventDate", void 0);
class UpdateAlbumStatusDto {
    status;
    reason;
}
exports.UpdateAlbumStatusDto = UpdateAlbumStatusDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: client_1.AlbumStatus }),
    (0, class_validator_1.IsEnum)(client_1.AlbumStatus),
    __metadata("design:type", String)
], UpdateAlbumStatusDto.prototype, "status", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], UpdateAlbumStatusDto.prototype, "reason", void 0);
class UploadPhotoDto {
    fileUrl;
    caption;
    category;
    albumId;
    eventName;
    consentConfirmed;
    hasMinors;
    parentalConsentConfirmed;
}
exports.UploadPhotoDto = UploadPhotoDto;
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], UploadPhotoDto.prototype, "fileUrl", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UploadPhotoDto.prototype, "caption", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ enum: client_1.PhotoCategory, default: client_1.PhotoCategory.worship_service }),
    (0, class_validator_1.IsEnum)(client_1.PhotoCategory),
    __metadata("design:type", String)
], UploadPhotoDto.prototype, "category", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], UploadPhotoDto.prototype, "albumId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UploadPhotoDto.prototype, "eventName", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Confirm right to share and consent of pictured people',
        example: true,
    }),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UploadPhotoDto.prototype, "consentConfirmed", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ default: false }),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UploadPhotoDto.prototype, "hasMinors", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ default: false }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UploadPhotoDto.prototype, "parentalConsentConfirmed", void 0);
class AddVideoLinkDto {
    externalUrl;
    caption;
    category;
    eventName;
}
exports.AddVideoLinkDto = AddVideoLinkDto;
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], AddVideoLinkDto.prototype, "externalUrl", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], AddVideoLinkDto.prototype, "caption", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: client_1.PhotoCategory, default: client_1.PhotoCategory.events }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.PhotoCategory),
    __metadata("design:type", String)
], AddVideoLinkDto.prototype, "category", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(160),
    __metadata("design:type", String)
], AddVideoLinkDto.prototype, "eventName", void 0);
class ReviewPhotoDto {
    decision;
    reason;
    moveToAlbumId;
}
exports.ReviewPhotoDto = ReviewPhotoDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['approve', 'reject'] }),
    (0, class_validator_1.IsIn)(['approve', 'reject']),
    __metadata("design:type", String)
], ReviewPhotoDto.prototype, "decision", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], ReviewPhotoDto.prototype, "reason", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], ReviewPhotoDto.prototype, "moveToAlbumId", void 0);
class VerifyMediaDto {
    verificationStatus;
    reason;
}
exports.VerifyMediaDto = VerifyMediaDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: client_1.MediaVerificationStatus }),
    (0, class_validator_1.IsEnum)(client_1.MediaVerificationStatus),
    __metadata("design:type", String)
], VerifyMediaDto.prototype, "verificationStatus", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], VerifyMediaDto.prototype, "reason", void 0);
class BulkMediaModerationDto {
    photoIds;
    decision;
    reason;
}
exports.BulkMediaModerationDto = BulkMediaModerationDto;
__decorate([
    (0, swagger_1.ApiProperty)({ type: [String] }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayNotEmpty)(),
    (0, class_validator_1.ArrayUnique)(),
    (0, class_validator_1.IsUUID)('4', { each: true }),
    __metadata("design:type", Array)
], BulkMediaModerationDto.prototype, "photoIds", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['approve', 'reject'] }),
    (0, class_validator_1.IsIn)(['approve', 'reject']),
    __metadata("design:type", String)
], BulkMediaModerationDto.prototype, "decision", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], BulkMediaModerationDto.prototype, "reason", void 0);
class BulkApproveAlbumPendingDto {
    verifyEligible;
}
exports.BulkApproveAlbumPendingDto = BulkApproveAlbumPendingDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ default: false }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], BulkApproveAlbumPendingDto.prototype, "verifyEligible", void 0);
class FilterAdminAlbumsDto {
    view;
    search;
    status;
    creatorType;
    churchId;
    dateFrom;
    dateTo;
    sortBy;
    sortOrder;
    page;
    limit;
}
exports.FilterAdminAlbumsDto = FilterAdminAlbumsDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        enum: ['all', 'pending_review', 'reviewed', 'blocked', 'reported'],
        default: 'all',
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['all', 'pending_review', 'reviewed', 'blocked', 'reported']),
    __metadata("design:type", String)
], FilterAdminAlbumsDto.prototype, "view", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], FilterAdminAlbumsDto.prototype, "search", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: client_1.AlbumStatus }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.AlbumStatus),
    __metadata("design:type", String)
], FilterAdminAlbumsDto.prototype, "status", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: client_1.AlbumCreatorType }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.AlbumCreatorType),
    __metadata("design:type", String)
], FilterAdminAlbumsDto.prototype, "creatorType", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], FilterAdminAlbumsDto.prototype, "churchId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], FilterAdminAlbumsDto.prototype, "dateFrom", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], FilterAdminAlbumsDto.prototype, "dateTo", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['title', 'createdAt', 'mediaCount'], default: 'createdAt' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['title', 'createdAt', 'mediaCount']),
    __metadata("design:type", String)
], FilterAdminAlbumsDto.prototype, "sortBy", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['asc', 'desc'], default: 'desc' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['asc', 'desc']),
    __metadata("design:type", String)
], FilterAdminAlbumsDto.prototype, "sortOrder", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ default: 1 }),
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Number)
], FilterAdminAlbumsDto.prototype, "page", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ default: 25 }),
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], FilterAdminAlbumsDto.prototype, "limit", void 0);
class CreateMediaReportDto {
    category;
    description;
    details;
}
exports.CreateMediaReportDto = CreateMediaReportDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: client_1.MediaReportCategory }),
    (0, class_validator_1.IsEnum)(client_1.MediaReportCategory),
    __metadata("design:type", String)
], CreateMediaReportDto.prototype, "category", void 0);
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(1500),
    __metadata("design:type", String)
], CreateMediaReportDto.prototype, "description", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1500),
    __metadata("design:type", String)
], CreateMediaReportDto.prototype, "details", void 0);
class ResolveMediaReportDto {
    decision;
    resolution;
    albumStatus;
}
exports.ResolveMediaReportDto = ResolveMediaReportDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['dismiss', 'resolve'] }),
    (0, class_validator_1.IsIn)(['dismiss', 'resolve']),
    __metadata("design:type", String)
], ResolveMediaReportDto.prototype, "decision", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], ResolveMediaReportDto.prototype, "resolution", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: client_1.AlbumStatus }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.AlbumStatus),
    __metadata("design:type", String)
], ResolveMediaReportDto.prototype, "albumStatus", void 0);
class FilterMediaReportsDto {
    status;
    churchId;
    page;
    limit;
}
exports.FilterMediaReportsDto = FilterMediaReportsDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: client_1.MediaReportStatus }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.MediaReportStatus),
    __metadata("design:type", String)
], FilterMediaReportsDto.prototype, "status", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], FilterMediaReportsDto.prototype, "churchId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ default: 1 }),
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Number)
], FilterMediaReportsDto.prototype, "page", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ default: 25 }),
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], FilterMediaReportsDto.prototype, "limit", void 0);
class ReportPhotoDto {
    category;
    detail;
}
exports.ReportPhotoDto = ReportPhotoDto;
__decorate([
    (0, swagger_1.ApiProperty)({
        enum: ['nudity', 'lewd_content', 'violation', 'safeguarding', 'other'],
    }),
    (0, class_validator_1.IsIn)(['nudity', 'lewd_content', 'violation', 'safeguarding', 'other']),
    __metadata("design:type", String)
], ReportPhotoDto.prototype, "category", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], ReportPhotoDto.prototype, "detail", void 0);
class FlagPhotoDto {
    reason;
}
exports.FlagPhotoDto = FlagPhotoDto;
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Contains inappropriate or lewd content' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], FlagPhotoDto.prototype, "reason", void 0);
class BlockMemberFromGalleryDto {
    reason;
}
exports.BlockMemberFromGalleryDto = BlockMemberFromGalleryDto;
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Repeated upload of nudity or abusive photos' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], BlockMemberFromGalleryDto.prototype, "reason", void 0);
class FilterAdminMemberPhotosDto {
    churchId;
    memberId;
    search;
    view;
}
exports.FilterAdminMemberPhotosDto = FilterAdminMemberPhotosDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], FilterAdminMemberPhotosDto.prototype, "churchId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], FilterAdminMemberPhotosDto.prototype, "memberId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], FilterAdminMemberPhotosDto.prototype, "search", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['all', 'reported', 'flagged', 'approved', 'pending'] }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['all', 'reported', 'flagged', 'approved', 'pending']),
    __metadata("design:type", String)
], FilterAdminMemberPhotosDto.prototype, "view", void 0);
//# sourceMappingURL=gallery.dto.js.map