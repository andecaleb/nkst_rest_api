import { BadRequestException } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import {
  AlbumStatus,
  AlbumType,
  ChurchStatus,
  MediaItemType,
  MediaVerificationStatus,
  PhotoStatus,
  VerificationState,
} from '@prisma/client';
import sharp from 'sharp';
import { AuthenticatedUser } from '../../src/common/decorators/current-user.decorator';
import {
  GalleryService,
  isMediaItemPubliclyVisible,
  MEMBER_PERSONAL_IMAGE_LIMIT,
} from '../../src/modules/events/gallery/gallery.service';
import {
  MEDIA_STORAGE_ROOT,
  processGalleryImage,
} from '../../src/modules/events/gallery/media-processor.util';
import { parseAndValidateVideoUrl } from '../../src/modules/events/gallery/video-link.util';

describe('Media Gallery (Unit)', () => {
  describe('processGalleryImage', () => {
    it('encodes landscape PNG image to PNG while preserving natural 1600x900 dimensions', async () => {
      const landscape = await sharp({
        create: {
          width: 1600,
          height: 900,
          channels: 3,
          background: { r: 220, g: 40, b: 40 },
        },
      })
        .png()
        .toBuffer();

      const result = await processGalleryImage(landscape, 'image/png');
      expect(result.width).toBe(1600);
      expect(result.height).toBe(900);
      expect(result.extension).toBe('png');

      const outMeta = await sharp(result.buffer).metadata();
      expect(outMeta.width).toBe(1600);
      expect(outMeta.height).toBe(900);
      expect(outMeta.format).toBe('png');
    });

    it('encodes portrait JPEG image to JPEG while preserving natural 400x1000 dimensions', async () => {
      const portrait = await sharp({
        create: {
          width: 400,
          height: 1000,
          channels: 3,
          background: { r: 30, g: 160, b: 80 },
        },
      })
        .jpeg()
        .toBuffer();

      const result = await processGalleryImage(portrait, 'image/jpeg');
      expect(result.width).toBe(400);
      expect(result.height).toBe(1000);
      expect(result.extension).toBe('jpg');

      const outMeta = await sharp(result.buffer).metadata();
      expect(outMeta.width).toBe(400);
      expect(outMeta.height).toBe(1000);
      expect(outMeta.format).toBe('jpeg');
    });

    it('rejects empty or non-image buffers and filters out non-JPEG/PNG formats', async () => {
      await expect(processGalleryImage(Buffer.alloc(0), 'image/png')).rejects.toThrow(
        BadRequestException,
      );
      await expect(
        processGalleryImage(Buffer.from('not-an-image'), 'image/png'),
      ).rejects.toThrow(BadRequestException);

      const webpBuf = await sharp({
        create: { width: 64, height: 64, channels: 3, background: { r: 10, g: 20, b: 30 } },
      })
        .webp()
        .toBuffer();

      await expect(
        processGalleryImage(webpBuf, 'image/webp', 'photo.webp'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        processGalleryImage(webpBuf, 'image/png', 'disguised.png'),
      ).rejects.toThrow(BadRequestException);

      const pngBuf = await sharp({
        create: { width: 64, height: 64, channels: 3, background: { r: 10, g: 20, b: 30 } },
      })
        .png()
        .toBuffer();
      await expect(
        processGalleryImage(pngBuf, 'image/png', 'photo.gif'),
      ).rejects.toThrow(BadRequestException);

      // Genuine PNG uploaded with application/octet-stream (e.g. mobile MultipartFile) is accepted,
      // while WebP bytes under application/octet-stream are still rejected.
      const octetPng = await processGalleryImage(
        pngBuf,
        'application/octet-stream',
        'upload.png',
      );
      expect(octetPng.width).toBe(64);
      await expect(
        processGalleryImage(webpBuf, 'application/octet-stream', 'upload.webp'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('parseAndValidateVideoUrl', () => {
    it('accepts YouTube, Dailymotion, Facebook, Twitter/X, Vimeo, and generic https video embed URLs', () => {
      const yt = parseAndValidateVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
      expect(yt.provider).toBe('youtube');
      expect(yt.providerMediaId).toBe('dQw4w9WgXcQ');
      expect(yt.embedUrl).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

      const ytShort = parseAndValidateVideoUrl('https://youtu.be/dQw4w9WgXcQ');
      expect(ytShort.provider).toBe('youtube');
      expect(ytShort.providerMediaId).toBe('dQw4w9WgXcQ');

      const dm = parseAndValidateVideoUrl('https://www.dailymotion.com/video/x8abc12');
      expect(dm.provider).toBe('dailymotion');
      expect(dm.providerMediaId).toBe('x8abc12');
      expect(dm.embedUrl).toBe('https://www.dailymotion.com/embed/video/x8abc12');

      const fb = parseAndValidateVideoUrl('https://www.facebook.com/watch/?v=1234567890');
      expect(fb.provider).toBe('facebook');
      expect(fb.embedUrl).toContain('facebook.com/plugins/video.php');

      const xVid = parseAndValidateVideoUrl('https://x.com/nkst/status/123456789');
      expect(xVid.provider).toBe('twitter');
      expect(xVid.embedUrl).toContain('twitframe.com/show');

      const generic = parseAndValidateVideoUrl('https://player.vimeo.com/video/987654321');
      expect(generic.provider).toBe('vimeo');
      expect(generic.embedUrl).toBe('https://player.vimeo.com/video/987654321');

      const custom = parseAndValidateVideoUrl('https://streamable.com/e/abc123');
      expect(custom.provider).toBe('streamable.com');
      expect(custom.embedUrl).toBe('https://streamable.com/e/abc123');
    });

    it('rejects raw HTML and unsafe non-http(s) URIs', () => {
      expect(() => parseAndValidateVideoUrl('<iframe src="https://evil.com"></iframe>')).toThrow(
        BadRequestException,
      );
      expect(() => parseAndValidateVideoUrl('javascript:alert(1)')).toThrow(BadRequestException);
      expect(() => parseAndValidateVideoUrl('data:text/html,<script>alert(1)</script>')).toThrow(
        BadRequestException,
      );
    });
  });

  describe('isMediaItemPubliclyVisible', () => {
    const baseItem = {
      status: PhotoStatus.approved,
      verificationStatus: MediaVerificationStatus.VERIFIED,
      deletedAt: null,
      album: { status: AlbumStatus.ACTIVE, deletedAt: null },
      church: { status: ChurchStatus.active, deletedAt: null },
    };

    it('returns true only when approved, verified, active album, active church, not deleted', () => {
      expect(isMediaItemPubliclyVisible(baseItem)).toBe(true);
    });

    it('returns false for pending, rejected, unverified, deleted, or non-active album', () => {
      expect(
        isMediaItemPubliclyVisible({ ...baseItem, status: PhotoStatus.pending_review }),
      ).toBe(false);
      expect(isMediaItemPubliclyVisible({ ...baseItem, status: PhotoStatus.rejected })).toBe(false);
      expect(
        isMediaItemPubliclyVisible({
          ...baseItem,
          verificationStatus: MediaVerificationStatus.UNVERIFIED,
        }),
      ).toBe(false);
      expect(
        isMediaItemPubliclyVisible({
          ...baseItem,
          album: { status: AlbumStatus.UNDER_REVIEW, deletedAt: null },
        }),
      ).toBe(false);
      expect(
        isMediaItemPubliclyVisible({
          ...baseItem,
          album: { status: AlbumStatus.BLOCKED, deletedAt: null },
        }),
      ).toBe(false);
      expect(isMediaItemPubliclyVisible({ ...baseItem, deletedAt: new Date() })).toBe(false);
    });
  });

  describe('GalleryService album quota & bulk moderation', () => {
    let service: GalleryService;
    let prisma: any;

    const memberActor: AuthenticatedUser = {
      id: 'member-1',
      email: 'member@nkst.org.ng',
      phone: '+2348001112222',
      churchId: 'church-1',
      verificationState: VerificationState.verified,
      isPlatformAdmin: false,
      administeredChurchIds: [],
      roles: ['MEMBER'],
    };

    const adminActor: AuthenticatedUser = {
      id: 'admin-1',
      email: 'admin@nkst.org.ng',
      phone: '+2348009998888',
      churchId: 'church-1',
      verificationState: VerificationState.verified,
      isPlatformAdmin: false,
      administeredChurchIds: ['church-1'],
      roles: ['CHURCH_ADMIN'],
    };

    beforeEach(() => {
      prisma = {
        church: {
          findFirst: jest.fn().mockResolvedValue({ id: 'church-1' }),
        },
        member: {
          findFirst: jest.fn(),
          update: jest.fn(),
          findUnique: jest.fn().mockResolvedValue({
            id: 'member-1',
            firstName: 'Terseer',
            surname: 'Aondo',
            churchId: 'church-1',
          }),
        },
        positionAssignment: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        positionPermission: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        album: {
          findUnique: jest.fn(),
          findFirst: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
        },
        gallery: {
          findUnique: jest.fn(),
          findFirst: jest.fn().mockResolvedValue({ id: 'gallery-1', churchId: 'church-1' }),
          upsert: jest.fn().mockResolvedValue({ id: 'gallery-1', churchId: 'church-1' }),
          create: jest.fn(),
        },
        photo: {
          count: jest.fn(),
          findFirst: jest.fn(),
          findMany: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn(),
        },
        mediaModerationLog: {
          create: jest.fn(),
        },
        moderationAction: {
          create: jest.fn(),
        },
        report: {
          create: jest.fn(),
          findMany: jest.fn().mockResolvedValue([]),
          updateMany: jest.fn(),
        },
        notification: {
          create: jest.fn(),
        },
        session: {
          updateMany: jest.fn(),
        },
        auditLog: {
          create: jest.fn(),
        },
        $transaction: jest.fn(async (fnOrOps: any) =>
          typeof fnOrOps === 'function' ? fnOrOps(prisma) : Promise.all(fnOrOps),
        ),
      };
      service = new GalleryService(prisma);
    });

    it('getOrCreatePersonalAlbum is idempotent and returns existing personal album', async () => {
      const existing = {
        id: 'album-personal-1',
        churchId: 'church-1',
        ownerMemberId: 'member-1',
        albumType: AlbumType.MEMBER,
        title: 'My Personal Gallery',
        _count: { photos: 4 },
      };
      prisma.album.findUnique.mockResolvedValue(existing);
      prisma.album.findFirst.mockResolvedValue(existing);
      prisma.photo.count.mockResolvedValue(4);

      const res = await service.getOrCreatePersonalAlbum(memberActor);
      expect(res.id).toBe('album-personal-1');
      expect(prisma.album.create).not.toHaveBeenCalled();
    });

    it('enforces 10-image quota on personal member album while excluding deleted images and videos', async () => {
      prisma.album.findFirst.mockResolvedValue({
        id: 'album-personal-1',
        churchId: 'church-1',
        albumType: AlbumType.MEMBER,
        ownerMemberId: 'member-1',
        gallery: { churchId: 'church-1' },
      });
      prisma.photo.count.mockResolvedValue(MEMBER_PERSONAL_IMAGE_LIMIT);

      const tinyPng = await sharp({
        create: { width: 100, height: 100, channels: 3, background: { r: 255, g: 0, b: 0 } },
      })
        .png()
        .toBuffer();

      const res = await service.uploadImagesToAlbum(
        'album-personal-1',
        [{ originalname: 'over.png', mimetype: 'image/png', buffer: tinyPng }],
        memberActor,
        { consentConfirmed: true },
      );

      expect(MEMBER_PERSONAL_IMAGE_LIMIT).toBe(10);
      expect(res.uploaded).toHaveLength(0);
      expect(res.failed).toHaveLength(1);
      expect(res.failed[0].error).toContain('10');

      expect(prisma.photo.count).toHaveBeenCalledWith({
        where: {
          albumId: 'album-personal-1',
          mediaType: MediaItemType.IMAGE,
          deletedAt: null,
        },
      });
    });

    it('bulkApproveAlbumPending approves pending items and skips rejected/unverified items', async () => {
      prisma.album.findFirst.mockResolvedValue({
        id: 'album-1',
        churchId: 'church-1',
        gallery: { churchId: 'church-1' },
      });
      prisma.photo.findMany.mockResolvedValue([
        { id: 'p-1', status: PhotoStatus.pending_review },
        { id: 'p-2', status: PhotoStatus.pending_review },
      ]);
      prisma.photo.count.mockResolvedValue(2); // 1 rejected + 1 held_unverified
      prisma.photo.update.mockResolvedValue({});
      prisma.mediaModerationLog.create.mockResolvedValue({});

      const result = await service.bulkApproveAlbumPending('album-1', adminActor, {
        verifyEligible: true,
      });

      expect(result.succeeded).toBe(2);
      expect(result.skipped).toBe(2);
      expect(prisma.photo.update).toHaveBeenCalledTimes(2);
    });

    it('deleteMedia deletes the physical AVIF file from disk and clears file keys', async () => {
      const testDir = path.join(MEDIA_STORAGE_ROOT, 'church-test-del', 'album-test-del');
      await fs.mkdir(testDir, { recursive: true });
      const fileKey = 'church-test-del/album-test-del/sample.avif';
      const fullPath = path.join(MEDIA_STORAGE_ROOT, fileKey);
      await fs.writeFile(fullPath, Buffer.from('avif-bytes'));

      prisma.photo.findFirst.mockResolvedValue({
        id: 'photo-del-1',
        churchId: 'church-1',
        albumId: 'album-test-del',
        uploaderId: 'admin-1',
        originalFileKey: fileKey,
        processedFileKey: fileKey,
        thumbnailFileKey: fileKey,
      });
      prisma.photo.update.mockResolvedValue({});
      prisma.mediaModerationLog.create.mockResolvedValue({});

      const res = await service.deleteMedia('photo-del-1', adminActor);
      expect(res.deleted).toBe(true);
      await expect(fs.stat(fullPath)).rejects.toThrow();
      await fs.rm(path.join(MEDIA_STORAGE_ROOT, 'church-test-del'), { recursive: true, force: true });
    });

    it('deleteAlbum deletes all physical files and album directory from disk', async () => {
      const albumDir = path.join(MEDIA_STORAGE_ROOT, 'church-test-album', 'album-del-2');
      await fs.mkdir(albumDir, { recursive: true });
      const fileKey = 'church-test-album/album-del-2/item1.avif';
      const fullPath = path.join(MEDIA_STORAGE_ROOT, fileKey);
      await fs.writeFile(fullPath, Buffer.from('avif-bytes'));

      prisma.album.findFirst.mockResolvedValue({
        id: 'album-del-2',
        churchId: 'church-test-album',
        gallery: { churchId: 'church-test-album' },
        photos: [
          {
            id: 'p1',
            originalFileKey: fileKey,
            processedFileKey: fileKey,
            thumbnailFileKey: fileKey,
          },
        ],
      });
      prisma.positionAssignment.findMany.mockResolvedValue([]);
      // Grant permission via adminActor.administeredChurchIds
      const scopedAdmin: AuthenticatedUser = {
        ...adminActor,
        administeredChurchIds: ['church-test-album'],
      };
      prisma.photo.updateMany.mockResolvedValue({ count: 1 });
      prisma.album.update.mockResolvedValue({});
      prisma.mediaModerationLog.create.mockResolvedValue({});

      const res = await service.deleteAlbum('album-del-2', scopedAdmin);
      expect(res.deleted).toBe(true);
      await expect(fs.stat(fullPath)).rejects.toThrow();
      await expect(fs.stat(albumDir)).rejects.toThrow();
      await fs.rm(path.join(MEDIA_STORAGE_ROOT, 'church-test-album'), {
        recursive: true,
        force: true,
      });
    });

    it('flagPhoto marks photo rejected with reason and resolves open photo reports', async () => {
      prisma.photo.findFirst.mockResolvedValue({
        id: 'photo-flag-1',
        churchId: 'church-1',
        albumId: 'album-1',
        uploaderId: 'member-1',
        status: PhotoStatus.approved,
      });
      prisma.photo.update.mockResolvedValue({
        id: 'photo-flag-1',
        churchId: 'church-1',
        albumId: 'album-1',
        uploaderId: 'member-1',
        mediaType: MediaItemType.IMAGE,
        fileUrl: '/api/v1/gallery/media/photo-flag-1/file?variant=processed',
        status: PhotoStatus.rejected,
        verificationStatus: MediaVerificationStatus.VERIFIED,
        rejectionReason: 'Flagged: Lewd content',
      });
      prisma.report.updateMany.mockResolvedValue({ count: 1 });
      prisma.moderationAction.create.mockResolvedValue({});
      prisma.mediaModerationLog.create.mockResolvedValue({});
      prisma.notification.create.mockResolvedValue({});

      const flagged = await service.flagPhoto('photo-flag-1', adminActor, {
        reason: 'Lewd content',
      });
      expect(flagged.status).toBe(PhotoStatus.rejected);
      expect(flagged.rejectionReason).toBe('Flagged: Lewd content');
      expect(prisma.report.updateMany).toHaveBeenCalled();
    });

    it('blockMemberFromGallery suspends user with [BLOCKED], revokes sessions, and hides photos', async () => {
      prisma.member.findFirst.mockResolvedValue({
        id: 'member-1',
        churchId: 'church-1',
        isPlatformAdmin: false,
      });
      prisma.member.update.mockResolvedValue({
        id: 'member-1',
        verificationState: VerificationState.suspended,
      });
      prisma.session.updateMany.mockResolvedValue({ count: 2 });
      prisma.photo.findMany.mockResolvedValue([{ id: 'p-1' }]);
      prisma.photo.updateMany.mockResolvedValue({ count: 1 });
      prisma.report.updateMany.mockResolvedValue({ count: 1 });
      prisma.auditLog.create.mockResolvedValue({});

      const result = await service.blockMemberFromGallery('member-1', adminActor, {
        reason: 'Uploaded nudity repeatedly',
      });
      expect(result.blocked).toBe(true);
      expect(prisma.member.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'member-1' },
          data: expect.objectContaining({
            verificationState: VerificationState.suspended,
            suspensionReason: '[BLOCKED] Uploaded nudity repeatedly',
          }),
        }),
      );
      expect(prisma.session.updateMany).toHaveBeenCalled();
      expect(prisma.photo.updateMany).toHaveBeenCalled();
    });
  });
});
