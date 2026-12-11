import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { PhotoCategory } from '@prisma/client';
import type { Response } from 'express';
import { GalleryService } from './gallery.service';
import {
  AddVideoLinkDto,
  BlockMemberFromGalleryDto,
  BulkApproveAlbumPendingDto,
  BulkMediaModerationDto,
  CreateAlbumDto,
  CreateMediaReportDto,
  FilterAdminAlbumsDto,
  FilterAdminMemberPhotosDto,
  FilterMediaReportsDto,
  FlagPhotoDto,
  ReportPhotoDto,
  ResolveMediaReportDto,
  ReviewPhotoDto,
  UpdateAlbumDto,
  UpdateAlbumStatusDto,
  UploadPhotoDto,
  VerifyMediaDto,
} from './gallery.dto';
import { Public } from '../../../common/decorators/public.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { ROLES } from '../../../common/constants/roles.constant';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../common/decorators/current-user.decorator';
import { NotSuspendedGuard } from '../../../common/guards/not-suspended.guard';
import { UuidValidationPipe } from '../../../common/pipes/uuid-validation.pipe';
import { MAX_IMAGE_BYTES, transcodeLegacyAvifToJpeg } from './media-processor.util';

@ApiTags('07 — Media Gallery')
@Controller('gallery')
export class GalleryController {
  constructor(private readonly galleryService: GalleryService) {}

  @Public()
  @Get('churches/:churchId/albums')
  @ApiOperation({ summary: 'List active public albums in a church gallery' })
  listAlbums(@Param('churchId', UuidValidationPipe) churchId: string) {
    return this.galleryService.listAlbums(churchId);
  }

  @ApiBearerAuth()
  @Post('churches/:churchId/albums')
  @ApiOperation({ summary: 'Create an official church album' })
  createAlbum(
    @Param('churchId', UuidValidationPipe) churchId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateAlbumDto,
  ) {
    return this.galleryService.createAlbum(churchId, actor, dto);
  }

  @ApiBearerAuth()
  @Get('admin/albums')
  @ApiOperation({
    summary: 'List albums for Media Gallery admin with server-side pagination, search, filters, and sorting',
  })
  listAdminAlbums(
    @Query() query: FilterAdminAlbumsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.galleryService.listAdminAlbums(query, actor);
  }

  @ApiBearerAuth()
  @Get('admin/albums/:albumId')
  @ApiOperation({ summary: 'Get full album detail, media items, logs, and reports for moderation' })
  getAdminAlbumDetail(
    @Param('albumId', UuidValidationPipe) albumId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.galleryService.getAdminAlbumDetail(albumId, actor);
  }

  @ApiBearerAuth()
  @Patch('admin/albums/:albumId')
  @ApiOperation({ summary: 'Update album metadata' })
  updateAlbum(
    @Param('albumId', UuidValidationPipe) albumId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpdateAlbumDto,
  ) {
    return this.galleryService.updateAlbum(albumId, actor, dto);
  }

  @ApiBearerAuth()
  @Delete('admin/albums/:albumId')
  @ApiOperation({ summary: 'Soft-delete an album' })
  deleteAlbum(
    @Param('albumId', UuidValidationPipe) albumId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.galleryService.deleteAlbum(albumId, actor);
  }

  @ApiBearerAuth()
  @Patch('admin/albums/:albumId/status')
  @ApiOperation({ summary: 'Change album-level status (ACTIVE, UNDER_REVIEW, BLOCKED, REJECTED)' })
  updateAlbumStatus(
    @Param('albumId', UuidValidationPipe) albumId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpdateAlbumStatusDto,
  ) {
    return this.galleryService.updateAlbumStatus(albumId, actor, dto);
  }

  @ApiBearerAuth()
  @UseGuards(NotSuspendedGuard)
  @Get('me/personal-album')
  @ApiOperation({ summary: 'Idempotently provision or retrieve member personal album and quota' })
  getMyPersonalAlbum(@CurrentUser() user: AuthenticatedUser) {
    return this.galleryService.getOrCreatePersonalAlbum(user);
  }

  @ApiBearerAuth()
  @Get('me/media')
  @ApiOperation({ summary: 'List member own submitted media and statuses' })
  listMyMedia(@CurrentUser() user: AuthenticatedUser) {
    return this.galleryService.listMyMedia(user);
  }

  @ApiBearerAuth()
  @UseGuards(NotSuspendedGuard)
  @Post('albums/:albumId/photos/upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FilesInterceptor('files', 20, {
      limits: { fileSize: MAX_IMAGE_BYTES },
    }),
  )
  @ApiOperation({ summary: 'Upload one or multiple images into an album (processed to 800x600)' })
  uploadImagesToAlbum(
    @Param('albumId', UuidValidationPipe) albumId: string,
    @UploadedFiles() files: Array<{ originalname: string; mimetype: string; buffer: Buffer }>,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.galleryService.uploadImagesToAlbum(albumId, files, actor, {
      caption: body?.caption,
      category: body?.category,
      eventName: body?.eventName,
      hasMinors: body?.hasMinors === 'true' || body?.hasMinors === true,
      consentConfirmed:
        body?.consentConfirmed === undefined
          ? true
          : body?.consentConfirmed === 'true' || body?.consentConfirmed === true,
      parentalConsentConfirmed:
        body?.parentalConsentConfirmed === 'true' || body?.parentalConsentConfirmed === true,
    });
  }

  @ApiBearerAuth()
  @UseGuards(NotSuspendedGuard)
  @Post('me/photos/upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      limits: { fileSize: MAX_IMAGE_BYTES },
    }),
  )
  @ApiOperation({ summary: 'Member uploads images to their personal album (10-image limit)' })
  uploadImagesToPersonalAlbum(
    @UploadedFiles() files: Array<{ originalname: string; mimetype: string; buffer: Buffer }>,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.galleryService.uploadImagesToAlbum(null, files, actor, {
      caption: body?.caption,
      category: body?.category,
      eventName: body?.eventName,
      hasMinors: body?.hasMinors === 'true' || body?.hasMinors === true,
      consentConfirmed:
        body?.consentConfirmed === undefined
          ? true
          : body?.consentConfirmed === 'true' || body?.consentConfirmed === true,
      parentalConsentConfirmed:
        body?.parentalConsentConfirmed === 'true' || body?.parentalConsentConfirmed === true,
    });
  }

  @ApiBearerAuth()
  @UseGuards(NotSuspendedGuard)
  @Post('me/photos/:photoId/replace')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_BYTES },
    }),
  )
  @ApiOperation({ summary: 'Replace an existing personal profile photo slot (10-image limit)' })
  replacePersonalPhoto(
    @Param('photoId', UuidValidationPipe) photoId: string,
    @UploadedFile() file: { originalname: string; mimetype: string; buffer: Buffer },
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.galleryService.replacePersonalPhoto(photoId, file, actor, {
      caption: body?.caption,
      hasMinors: body?.hasMinors === 'true' || body?.hasMinors === true,
      consentConfirmed:
        body?.consentConfirmed === undefined
          ? true
          : body?.consentConfirmed === 'true' || body?.consentConfirmed === true,
    });
  }

  @ApiBearerAuth()
  @UseGuards(NotSuspendedGuard)
  @Post('albums/:albumId/videos')
  @ApiOperation({ summary: 'Add a validated YouTube or Dailymotion video link to an album' })
  addVideoToAlbum(
    @Param('albumId', UuidValidationPipe) albumId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: AddVideoLinkDto,
  ) {
    return this.galleryService.addVideoLink(albumId, actor, dto);
  }

  @ApiBearerAuth()
  @UseGuards(NotSuspendedGuard)
  @Post('me/videos')
  @ApiOperation({ summary: 'Member adds a validated video link to their personal album' })
  addVideoToPersonalAlbum(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: AddVideoLinkDto,
  ) {
    return this.galleryService.addVideoLink(null, actor, dto);
  }

  @Public()
  @Get('media/:photoId/file')
  @ApiOperation({ summary: 'Controlled media file endpoint enforcing centralized visibility policy' })
  async serveMediaFile(
    @Param('photoId', UuidValidationPipe) photoId: string,
    @Query('variant') variant: 'processed' | 'thumbnail' | 'original' = 'processed',
    @Res() res: Response,
    @CurrentUser() viewer?: AuthenticatedUser,
  ) {
    const filePath = await this.galleryService.getAuthorizedMediaFilePath(
      photoId,
      variant,
      viewer,
    );
    if (filePath.endsWith('.avif')) {
      const jpegBuffer = await transcodeLegacyAvifToJpeg(filePath);
      res.type('image/jpeg');
      return res.send(jpegBuffer);
    }
    if (filePath.endsWith('.png')) {
      res.type('image/png');
    } else if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) {
      res.type('image/jpeg');
    }
    return res.sendFile(filePath);
  }

  @Public()
  @Get('photos')
  @ApiQuery({ name: 'churchId', required: false })
  @ApiQuery({ name: 'category', enum: PhotoCategory, required: false })
  @ApiQuery({ name: 'albumId', required: false })
  @ApiQuery({ name: 'eventName', required: false })
  @ApiQuery({ name: 'uploaderId', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiOperation({ summary: 'Browse publicly visible approved & verified media' })
  listPhotos(
    @Query('churchId') churchId?: string,
    @Query('category') category?: PhotoCategory,
    @Query('albumId') albumId?: string,
    @Query('eventName') eventName?: string,
    @Query('uploaderId') uploaderId?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @CurrentUser() viewer?: AuthenticatedUser,
  ) {
    return this.galleryService.listPhotos(
      { churchId, category, albumId, eventName, uploaderId, page, limit },
      viewer,
    );
  }

  @ApiBearerAuth()
  @UseGuards(NotSuspendedGuard)
  @Post('photos')
  @ApiOperation({ summary: 'Legacy JSON photo submission endpoint' })
  uploadPhoto(@CurrentUser() user: AuthenticatedUser, @Body() dto: UploadPhotoDto) {
    return this.galleryService.uploadPhoto(user, dto);
  }

  @ApiBearerAuth()
  @Get('review-queue')
  @ApiOperation({ summary: 'View Media Gallery review queue' })
  getReviewQueue(@CurrentUser() actor: AuthenticatedUser) {
    return this.galleryService.getReviewQueue(actor);
  }

  @ApiBearerAuth()
  @Patch('photos/:photoId/review')
  @ApiOperation({ summary: 'Approve, reject, or move a media item' })
  reviewPhoto(
    @Param('photoId', UuidValidationPipe) photoId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: ReviewPhotoDto,
  ) {
    return this.galleryService.reviewPhoto(photoId, actor, dto);
  }

  @ApiBearerAuth()
  @Patch('photos/:photoId/verify')
  @ApiOperation({ summary: 'Verify or unverify a media item independently of moderation' })
  verifyMedia(
    @Param('photoId', UuidValidationPipe) photoId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: VerifyMediaDto,
  ) {
    return this.galleryService.verifyMedia(photoId, actor, dto);
  }

  @ApiBearerAuth()
  @UseGuards(NotSuspendedGuard)
  @Post('photos/:photoId/report')
  @ApiOperation({ summary: 'Report a user photo for nudity, lewd content, or community violation' })
  reportPhoto(
    @Param('photoId', UuidValidationPipe) photoId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: ReportPhotoDto,
  ) {
    return this.galleryService.reportPhoto(photoId, actor, dto);
  }

  @ApiBearerAuth()
  @Get('admin/member-photos')
  @ApiOperation({
    summary: 'List all member uploaded photos with reports and flag state (Church Admin or Super Admin)',
  })
  listAdminMemberPhotos(
    @Query() query: FilterAdminMemberPhotosDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.galleryService.listAdminMemberPhotos(actor, query);
  }

  @ApiBearerAuth()
  @Patch('admin/photos/:photoId/flag')
  @ApiOperation({ summary: 'Flag and hide a member photo (Church Admin or Super Admin)' })
  flagMemberPhoto(
    @Param('photoId', UuidValidationPipe) photoId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: FlagPhotoDto,
  ) {
    return this.galleryService.flagPhoto(photoId, actor, dto);
  }

  @ApiBearerAuth()
  @Post('admin/members/:memberId/block')
  @ApiOperation({ summary: 'Block a member from the platform (Church Admin or Super Admin)' })
  blockMemberFromGallery(
    @Param('memberId', UuidValidationPipe) memberId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: BlockMemberFromGalleryDto,
  ) {
    return this.galleryService.blockMemberFromGallery(memberId, actor, dto);
  }

  @ApiBearerAuth()
  @Delete('photos/:photoId')
  @ApiOperation({ summary: 'Soft-delete a media item' })
  deleteMedia(
    @Param('photoId', UuidValidationPipe) photoId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.galleryService.deleteMedia(photoId, actor);
  }

  @ApiBearerAuth()
  @Post('admin/media/bulk')
  @ApiOperation({ summary: 'Bulk approve or reject selected media items' })
  bulkModerateMedia(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: BulkMediaModerationDto,
  ) {
    return this.galleryService.bulkModerateMedia(actor, dto);
  }

  @ApiBearerAuth()
  @Post('admin/albums/:albumId/approve-pending')
  @ApiOperation({ summary: 'Bulk approve all eligible pending media items in an album' })
  bulkApproveAlbumPending(
    @Param('albumId', UuidValidationPipe) albumId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: BulkApproveAlbumPendingDto,
  ) {
    return this.galleryService.bulkApproveAlbumPending(albumId, actor, dto);
  }

  @ApiBearerAuth()
  @Post('albums/:albumId/report')
  @ApiOperation({ summary: 'Report an album to Superadmin' })
  reportAlbumToSuperadmin(
    @Param('albumId', UuidValidationPipe) albumId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateMediaReportDto,
  ) {
    return this.galleryService.reportAlbumToSuperadmin(albumId, actor, dto);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Get('superadmin/reports')
  @ApiOperation({ summary: 'List album reports escalated to Superadmin' })
  listSuperadminReports(
    @Query() query: FilterMediaReportsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.galleryService.listSuperadminReports(query, actor);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Patch('superadmin/reports/:reportId')
  @ApiOperation({ summary: 'Dismiss or resolve an album report (Superadmin only)' })
  resolveSuperadminReport(
    @Param('reportId', UuidValidationPipe) reportId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: ResolveMediaReportDto,
  ) {
    return this.galleryService.resolveSuperadminReport(reportId, actor, dto);
  }
}
