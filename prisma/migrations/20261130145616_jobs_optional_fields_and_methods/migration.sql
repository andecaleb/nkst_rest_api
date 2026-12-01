-- CreateEnum
CREATE TYPE "JobApplicationMethodType" AS ENUM ('ONLINE_PORTAL', 'APPLICATION_EMAIL', 'PHYSICAL_SUBMISSION', 'TELEPHONE', 'OTHER_INSTRUCTIONS');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "JobListingStatus" ADD VALUE 'DRAFT';
ALTER TYPE "JobListingStatus" ADD VALUE 'WITHDRAWN';

-- AlterTable
ALTER TABLE "job_listings" ADD COLUMN     "has_contact_person" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lga" TEXT,
ADD COLUMN     "state" TEXT,
ADD COLUMN     "street_address" TEXT,
ALTER COLUMN "qualifications" DROP NOT NULL,
ALTER COLUMN "employment_type" DROP NOT NULL,
ALTER COLUMN "location" DROP NOT NULL,
ALTER COLUMN "application_instructions" DROP NOT NULL,
ALTER COLUMN "deadline" DROP NOT NULL,
ALTER COLUMN "contact_name" DROP NOT NULL,
ALTER COLUMN "contact_position" DROP NOT NULL,
ALTER COLUMN "contact_organization" DROP NOT NULL,
ALTER COLUMN "contact_phone" DROP NOT NULL,
ALTER COLUMN "contact_email" DROP NOT NULL;

-- CreateTable
CREATE TABLE "job_application_methods" (
    "id" TEXT NOT NULL,
    "job_listing_id" TEXT NOT NULL,
    "method_type" "JobApplicationMethodType" NOT NULL,
    "application_url" TEXT,
    "application_email" TEXT,
    "application_phone" TEXT,
    "submission_address" TEXT,
    "instructions" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_application_methods_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "job_application_methods_job_listing_id_idx" ON "job_application_methods"("job_listing_id");

-- AddForeignKey
ALTER TABLE "job_application_methods" ADD CONSTRAINT "job_application_methods_job_listing_id_fkey" FOREIGN KEY ("job_listing_id") REFERENCES "job_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
