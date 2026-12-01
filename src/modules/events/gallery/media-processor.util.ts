import { BadRequestException } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import sharp, { type Metadata } from 'sharp';
import { randomUUID } from 'crypto';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export const MEDIA_STORAGE_ROOT = path.resolve(
  process.env.MEDIA_STORAGE_DIR || path.join(process.cwd(), 'storage', 'media-gallery'),
);

export interface ProcessedImageResult {
  avifBuffer: Buffer;
  width: number;
  height: number;
}

/**
 * Validates and converts an uploaded image to AVIF format while preserving
 * its original dimensions and aspect ratio (no resizing or canvas padding).
 */
export async function processGalleryImage(
  buffer: Buffer,
  mimeType?: string,
): Promise<ProcessedImageResult> {
  if (!buffer || buffer.length === 0) {
    throw new BadRequestException('Uploaded image file is empty.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new BadRequestException('Image file exceeds maximum size of 10 MB.');
  }
  if (mimeType && !ALLOWED_IMAGE_MIME_TYPES.has(mimeType.toLowerCase())) {
    throw new BadRequestException(
      'Unsupported image format. Only JPEG, PNG, WebP, and AVIF images are allowed.',
    );
  }

  let metadata: Metadata;
  try {
    metadata = await sharp(buffer, { failOn: 'error' }).metadata();
  } catch {
    throw new BadRequestException('Invalid or corrupted image file.');
  }

  const format = metadata.format;
  if (!format || !['jpeg', 'png', 'webp', 'avif', 'heif'].includes(format)) {
    throw new BadRequestException(
      'Unsupported or undecodable image format. Only JPEG, PNG, WebP, and AVIF are supported.',
    );
  }

  const avifBuffer = await sharp(buffer)
    .rotate() // Respect EXIF orientation without resizing or cropping
    .avif({ quality: 75 })
    .toBuffer();

  const avifMeta = await sharp(avifBuffer).metadata();

  return {
    avifBuffer,
    width: avifMeta.width ?? metadata.width ?? 0,
    height: avifMeta.height ?? metadata.height ?? 0,
  };
}

export async function storeProcessedGalleryImage(
  churchId: string,
  albumId: string,
  processed: ProcessedImageResult,
): Promise<{
  originalFileKey: string;
  processedFileKey: string;
  thumbnailFileKey: string;
}> {
  const itemUuid = randomUUID();
  const relDir = path.join(churchId, albumId);
  const absDir = path.join(MEDIA_STORAGE_ROOT, relDir);
  await fs.mkdir(absDir, { recursive: true });

  const avifFileKey = path.join(relDir, `${itemUuid}.avif`).replace(/\\/g, '/');
  await fs.writeFile(path.join(MEDIA_STORAGE_ROOT, avifFileKey), processed.avifBuffer);

  return {
    originalFileKey: avifFileKey,
    processedFileKey: avifFileKey,
    thumbnailFileKey: avifFileKey,
  };
}

export function resolveSafeStoragePath(fileKey: string): string {
  const normalized = path.normalize(fileKey).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(MEDIA_STORAGE_ROOT, normalized);
  if (!fullPath.startsWith(MEDIA_STORAGE_ROOT)) {
    throw new BadRequestException('Invalid storage key.');
  }
  return fullPath;
}

export async function deleteStoredMediaFiles(
  fileKeys: Array<string | null | undefined>,
): Promise<void> {
  const uniqueKeys = Array.from(
    new Set(fileKeys.filter((k): k is string => typeof k === 'string' && k.trim().length > 0)),
  );
  await Promise.all(
    uniqueKeys.map(async (key) => {
      try {
        const fullPath = resolveSafeStoragePath(key);
        await fs.rm(fullPath, { force: true });
      } catch {
        // Ignore missing/invalid files during cleanup
      }
    }),
  );
}

export async function deleteAlbumStorageDir(churchId: string, albumId: string): Promise<void> {
  try {
    const dirKey = path.join(churchId, albumId);
    const fullDir = resolveSafeStoragePath(dirKey);
    await fs.rm(fullDir, { recursive: true, force: true });
  } catch {
    // Ignore missing/invalid directory during cleanup
  }
}
