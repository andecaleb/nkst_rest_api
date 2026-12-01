-- CreateEnum
CREATE TYPE "EmploymentStatus" AS ENUM ('EMPLOYED', 'UNEMPLOYED', 'SEEKING_EMPLOYMENT');

-- CreateEnum
CREATE TYPE "SkillCategory" AS ENUM ('PROFESSIONAL', 'VOCATIONAL');

-- CreateEnum
CREATE TYPE "SkillExperienceLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'EXPERT');

-- CreateEnum
CREATE TYPE "JobListingType" AS ENUM ('MEMBER_POSTING', 'ADMIN_VACANCY');

-- CreateEnum
CREATE TYPE "JobListingStatus" AS ENUM ('PENDING_REVIEW', 'NEEDS_INFORMATION', 'APPROVED', 'PUBLISHED', 'REJECTED', 'EXPIRED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "JobAudience" AS ENUM ('CHURCH_ONLY', 'ENTIRE_NKST');

-- CreateEnum
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'TEMPORARY', 'VOLUNTEER');

-- AlterTable
ALTER TABLE "members" ADD COLUMN     "employment_status" "EmploymentStatus";

-- CreateTable
CREATE TABLE "industries" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "industries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skills" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "SkillCategory" NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "member_industries" (
    "id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "industry_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "member_industries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "member_skills" (
    "id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "skill_id" TEXT NOT NULL,
    "experience_level" "SkillExperienceLevel",
    "years_of_experience" INTEGER,
    "certifications" TEXT,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "member_skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_listings" (
    "id" TEXT NOT NULL,
    "listing_type" "JobListingType" NOT NULL,
    "status" "JobListingStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "audience" "JobAudience" NOT NULL DEFAULT 'CHURCH_ONLY',
    "church_id" TEXT,
    "title" TEXT NOT NULL,
    "organization" TEXT NOT NULL,
    "industry_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "qualifications" TEXT NOT NULL,
    "employment_type" "EmploymentType" NOT NULL,
    "location" TEXT NOT NULL,
    "application_instructions" TEXT NOT NULL,
    "deadline" TIMESTAMP(3) NOT NULL,
    "contact_name" TEXT NOT NULL,
    "contact_position" TEXT NOT NULL,
    "contact_organization" TEXT NOT NULL,
    "contact_phone" TEXT NOT NULL,
    "contact_email" TEXT NOT NULL,
    "submitted_by_id" TEXT,
    "reviewed_by_id" TEXT,
    "published_by_id" TEXT,
    "review_notes" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "published_at" TIMESTAMP(3),
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "job_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_listing_skills" (
    "id" TEXT NOT NULL,
    "job_listing_id" TEXT NOT NULL,
    "skill_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_listing_skills_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "industries_name_key" ON "industries"("name");

-- CreateIndex
CREATE INDEX "industries_is_active_idx" ON "industries"("is_active");

-- CreateIndex
CREATE INDEX "skills_category_is_active_idx" ON "skills"("category", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "skills_name_category_key" ON "skills"("name", "category");

-- CreateIndex
CREATE INDEX "member_industries_industry_id_idx" ON "member_industries"("industry_id");

-- CreateIndex
CREATE UNIQUE INDEX "member_industries_member_id_industry_id_key" ON "member_industries"("member_id", "industry_id");

-- CreateIndex
CREATE INDEX "member_skills_skill_id_idx" ON "member_skills"("skill_id");

-- CreateIndex
CREATE UNIQUE INDEX "member_skills_member_id_skill_id_key" ON "member_skills"("member_id", "skill_id");

-- CreateIndex
CREATE INDEX "job_listings_status_audience_idx" ON "job_listings"("status", "audience");

-- CreateIndex
CREATE INDEX "job_listings_church_id_idx" ON "job_listings"("church_id");

-- CreateIndex
CREATE INDEX "job_listings_industry_id_idx" ON "job_listings"("industry_id");

-- CreateIndex
CREATE INDEX "job_listings_deadline_idx" ON "job_listings"("deadline");

-- CreateIndex
CREATE INDEX "job_listing_skills_skill_id_idx" ON "job_listing_skills"("skill_id");

-- CreateIndex
CREATE UNIQUE INDEX "job_listing_skills_job_listing_id_skill_id_key" ON "job_listing_skills"("job_listing_id", "skill_id");

-- AddForeignKey
ALTER TABLE "member_industries" ADD CONSTRAINT "member_industries_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_industries" ADD CONSTRAINT "member_industries_industry_id_fkey" FOREIGN KEY ("industry_id") REFERENCES "industries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_skills" ADD CONSTRAINT "member_skills_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_skills" ADD CONSTRAINT "member_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_listings" ADD CONSTRAINT "job_listings_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_listings" ADD CONSTRAINT "job_listings_industry_id_fkey" FOREIGN KEY ("industry_id") REFERENCES "industries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_listings" ADD CONSTRAINT "job_listings_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_listings" ADD CONSTRAINT "job_listings_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_listings" ADD CONSTRAINT "job_listings_published_by_id_fkey" FOREIGN KEY ("published_by_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_listing_skills" ADD CONSTRAINT "job_listing_skills_job_listing_id_fkey" FOREIGN KEY ("job_listing_id") REFERENCES "job_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_listing_skills" ADD CONSTRAINT "job_listing_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
