-- CreateEnum
CREATE TYPE "AlbumType" AS ENUM ('OFFICIAL', 'MEMBER');

-- CreateEnum
CREATE TYPE "AlbumCreatorType" AS ENUM ('MEMBER', 'ADMIN', 'SUPERADMIN');

-- CreateEnum
CREATE TYPE "AlbumStatus" AS ENUM ('ACTIVE', 'UNDER_REVIEW', 'BLOCKED', 'REJECTED');

-- CreateEnum
CREATE TYPE "MediaItemType" AS ENUM ('IMAGE', 'VIDEO');

-- CreateEnum
CREATE TYPE "MediaVerificationStatus" AS ENUM ('VERIFIED', 'UNVERIFIED');

-- CreateEnum
CREATE TYPE "MediaReportCategory" AS ENUM ('VIOLATES_PRINCIPLES', 'INAPPROPRIATE', 'MISREPRESENTATION', 'COPYRIGHT', 'SAFEGUARDING', 'OTHER');

-- CreateEnum
CREATE TYPE "MediaReportStatus" AS ENUM ('OPEN', 'DISMISSED', 'RESOLVED');

-- DropIndex
DROP INDEX "photos_album_id_idx";

-- AlterTable
ALTER TABLE "albums" ADD COLUMN     "album_type" "AlbumType" NOT NULL DEFAULT 'OFFICIAL',
ADD COLUMN     "church_id" TEXT,
ADD COLUMN     "created_by_id" TEXT,
ADD COLUMN     "creator_type" "AlbumCreatorType" NOT NULL DEFAULT 'ADMIN',
ADD COLUMN     "owner_member_id" TEXT,
ADD COLUMN     "status" "AlbumStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "status_changed_at" TIMESTAMP(3),
ADD COLUMN     "status_changed_by_id" TEXT,
ADD COLUMN     "status_reason" TEXT;

-- AlterTable
ALTER TABLE "photos" ADD COLUMN     "approved_at" TIMESTAMP(3),
ADD COLUMN     "approved_by_id" TEXT,
ADD COLUMN     "external_url" TEXT,
ADD COLUMN     "media_type" "MediaItemType" NOT NULL DEFAULT 'IMAGE',
ADD COLUMN     "original_file_key" TEXT,
ADD COLUMN     "processed_file_key" TEXT,
ADD COLUMN     "provider" TEXT,
ADD COLUMN     "provider_media_id" TEXT,
ADD COLUMN     "rejected_at" TIMESTAMP(3),
ADD COLUMN     "rejected_by_id" TEXT,
ADD COLUMN     "thumbnail_file_key" TEXT,
ADD COLUMN     "verification_status" "MediaVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
ADD COLUMN     "verified_at" TIMESTAMP(3),
ADD COLUMN     "verified_by_id" TEXT;

-- CreateTable
CREATE TABLE "media_moderation_logs" (
    "id" TEXT NOT NULL,
    "album_id" TEXT,
    "photo_id" TEXT,
    "actor_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "previous_value" TEXT,
    "new_value" TEXT,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_moderation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_reports" (
    "id" TEXT NOT NULL,
    "album_id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "reported_by_id" TEXT NOT NULL,
    "category" "MediaReportCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "details" TEXT,
    "status" "MediaReportStatus" NOT NULL DEFAULT 'OPEN',
    "resolved_by_id" TEXT,
    "resolution" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "media_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "media_moderation_logs_album_id_idx" ON "media_moderation_logs"("album_id");

-- CreateIndex
CREATE INDEX "media_moderation_logs_photo_id_idx" ON "media_moderation_logs"("photo_id");

-- CreateIndex
CREATE INDEX "media_reports_status_church_id_idx" ON "media_reports"("status", "church_id");

-- CreateIndex
CREATE INDEX "media_reports_album_id_idx" ON "media_reports"("album_id");

-- CreateIndex
CREATE INDEX "albums_church_id_status_album_type_idx" ON "albums"("church_id", "status", "album_type");

-- CreateIndex
CREATE INDEX "albums_owner_member_id_idx" ON "albums"("owner_member_id");

-- CreateIndex
CREATE UNIQUE INDEX "albums_church_id_owner_member_id_key" ON "albums"("church_id", "owner_member_id");

-- CreateIndex
CREATE INDEX "photos_album_id_status_verification_status_idx" ON "photos"("album_id", "status", "verification_status");

-- CreateIndex
CREATE INDEX "photos_uploader_id_idx" ON "photos"("uploader_id");

-- AddForeignKey
ALTER TABLE "albums" ADD CONSTRAINT "albums_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "albums" ADD CONSTRAINT "albums_owner_member_id_fkey" FOREIGN KEY ("owner_member_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "albums" ADD CONSTRAINT "albums_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "albums" ADD CONSTRAINT "albums_status_changed_by_id_fkey" FOREIGN KEY ("status_changed_by_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_rejected_by_id_fkey" FOREIGN KEY ("rejected_by_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_moderation_logs" ADD CONSTRAINT "media_moderation_logs_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "albums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_moderation_logs" ADD CONSTRAINT "media_moderation_logs_photo_id_fkey" FOREIGN KEY ("photo_id") REFERENCES "photos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_moderation_logs" ADD CONSTRAINT "media_moderation_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_reports" ADD CONSTRAINT "media_reports_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "albums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_reports" ADD CONSTRAINT "media_reports_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_reports" ADD CONSTRAINT "media_reports_reported_by_id_fkey" FOREIGN KEY ("reported_by_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_reports" ADD CONSTRAINT "media_reports_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill church_id on existing albums
UPDATE "albums" a SET "church_id" = g."church_id" FROM "galleries" g WHERE a."gallery_id" = g."id" AND a."church_id" IS NULL;
