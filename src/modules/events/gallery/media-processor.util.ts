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
  'image/pjpeg',
]);
const NEUTRAL_BINARY_MIME_TYPES = new Set([
  'application/octet-stream',
  'image/*',
  '',
]);
const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png']);
const ALLOWED_SHARP_FORMATS = new Set(['jpeg', 'png']);
const UNSUPPORTED_FORMAT_MSG =
  'Unsupported image format. Only JPEG, JPG, and PNG images are allowed.';

export const MEDIA_STORAGE_ROOT = path.resolve(
  process.env.MEDIA_STORAGE_DIR || path.join(process.cwd(), 'storage', 'media-gallery'),
);

export interface ProcessedImageResult {
  buffer: Buffer;
  extension: 'jpg' | 'png';
  width: number;
  height: number;
}

/**
 * Validates that a buffer is a genuine non-empty JPEG/JPG/PNG image within MAX_IMAGE_BYTES.
 */
export async function validateJpegOrPngImage(
  buffer: Buffer,
  mimeType?: string,
  filename?: string,
): Promise<Metadata> {
  if (!buffer || buffer.length === 0) {
    throw new BadRequestException('Uploaded image file is empty.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new BadRequestException('Image file exceeds maximum size of 10 MB.');
  }
  if (mimeType !== undefined) {
    const normalizedMime = mimeType.toLowerCase().trim();
    if (
      !ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime) &&
      !NEUTRAL_BINARY_MIME_TYPES.has(normalizedMime)
    ) {
      throw new BadRequestException(UNSUPPORTED_FORMAT_MSG);
    }
  }
  if (filename) {
    const ext = path.extname(filename).toLowerCase();
    if (ext && !ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
      throw new BadRequestException(UNSUPPORTED_FORMAT_MSG);
    }
  }

  let metadata: Metadata;
  try {
    metadata = await sharp(buffer, { failOn: 'error' }).metadata();
  } catch {
    throw new BadRequestException('Invalid or corrupted image file.');
  }

  const format = metadata.format;
  if (!format || !ALLOWED_SHARP_FORMATS.has(format)) {
    throw new BadRequestException(UNSUPPORTED_FORMAT_MSG);
  }
  return metadata;
}

/**
 * Validates JPEG/JPG/PNG input and normalizes EXIF orientation into JPEG or PNG
 * while preserving original dimensions and aspect ratio (universally decodable on Android/iOS/Web).
 */
export async function processGalleryImage(
  buffer: Buffer,
  mimeType?: string,
  filename?: string,
): Promise<ProcessedImageResult> {
  const metadata = await validateJpegOrPngImage(buffer, mimeType, filename);
  const isPng = metadata.format === 'png';
  const pipeline = sharp(buffer).rotate();
  const outBuffer = isPng
    ? await pipeline.png().toBuffer()
    : await pipeline.jpeg({ quality: 85 }).toBuffer();

  const outMeta = await sharp(outBuffer).metadata();

  return {
    buffer: outBuffer,
    extension: isPng ? 'png' : 'jpg',
    width: outMeta.width ?? metadata.width ?? 0,
    height: outMeta.height ?? metadata.height ?? 0,
  };
}

export async function transcodeLegacyAvifToJpeg(filePath: string): Promise<Buffer> {
  return sharp(filePath).jpeg({ quality: 85 }).toBuffer();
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

  const fileKey = path
    .join(relDir, `${itemUuid}.${processed.extension}`)
    .replace(/\\/g, '/');
  await fs.writeFile(path.join(MEDIA_STORAGE_ROOT, fileKey), processed.buffer);

  return {
    originalFileKey: fileKey,
    processedFileKey: fileKey,
    thumbnailFileKey: fileKey,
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
