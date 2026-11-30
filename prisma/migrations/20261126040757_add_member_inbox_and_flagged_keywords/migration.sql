-- CreateEnum
CREATE TYPE "DirectMessageStatus" AS ENUM ('pending_approval', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "KeywordSeverity" AS ENUM ('low', 'medium', 'high');

-- CreateTable
CREATE TABLE "flagged_keywords" (
    "id" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "severity" "KeywordSeverity" NOT NULL DEFAULT 'medium',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "flagged_keywords_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "direct_messages" (
    "id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "recipient_id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "status" "DirectMessageStatus" NOT NULL DEFAULT 'pending_approval',
    "is_flagged" BOOLEAN NOT NULL DEFAULT false,
    "matched_keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reviewed_by" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "review_note" TEXT,
    "rejection_reason" TEXT,
    "delivered_at" TIMESTAMP(3),
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "direct_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "flagged_keywords_keyword_key" ON "flagged_keywords"("keyword");

-- CreateIndex
CREATE INDEX "flagged_keywords_is_active_idx" ON "flagged_keywords"("is_active");

-- CreateIndex
CREATE INDEX "direct_messages_recipient_id_status_delivered_at_idx" ON "direct_messages"("recipient_id", "status", "delivered_at");

-- CreateIndex
CREATE INDEX "direct_messages_sender_id_created_at_idx" ON "direct_messages"("sender_id", "created_at");

-- CreateIndex
CREATE INDEX "direct_messages_church_id_status_created_at_idx" ON "direct_messages"("church_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "direct_messages_is_flagged_status_idx" ON "direct_messages"("is_flagged", "status");

-- AddForeignKey
ALTER TABLE "flagged_keywords" ADD CONSTRAINT "flagged_keywords_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_messages" ADD CONSTRAINT "direct_messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_messages" ADD CONSTRAINT "direct_messages_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_messages" ADD CONSTRAINT "direct_messages_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_messages" ADD CONSTRAINT "direct_messages_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;
