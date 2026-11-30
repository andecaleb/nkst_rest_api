-- CreateTable
CREATE TABLE "positions" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "max_seats" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "positions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "position_assignments" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "position_id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "assigned_by" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "position_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "position_permissions" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "position_id" TEXT NOT NULL,
    "permission_key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "position_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "positions_title_key" ON "positions"("title");

-- CreateIndex
CREATE INDEX "positions_is_active_idx" ON "positions"("is_active");

-- CreateIndex
CREATE INDEX "position_assignments_church_id_position_id_idx" ON "position_assignments"("church_id", "position_id");

-- CreateIndex
CREATE INDEX "position_assignments_member_id_idx" ON "position_assignments"("member_id");

-- CreateIndex
CREATE INDEX "position_permissions_church_id_position_id_idx" ON "position_permissions"("church_id", "position_id");

-- CreateIndex
CREATE UNIQUE INDEX "position_permissions_church_id_position_id_permission_key_key" ON "position_permissions"("church_id", "position_id", "permission_key");

-- AddForeignKey
ALTER TABLE "position_assignments" ADD CONSTRAINT "position_assignments_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "position_assignments" ADD CONSTRAINT "position_assignments_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "position_assignments" ADD CONSTRAINT "position_assignments_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "position_assignments" ADD CONSTRAINT "position_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "position_permissions" ADD CONSTRAINT "position_permissions_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "position_permissions" ADD CONSTRAINT "position_permissions_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Domain invariants from church-positions-domain.md & 02-data-model.md
-- 1. max_seats must be NULL (unlimited) or >= 1
ALTER TABLE "positions"
  ADD CONSTRAINT "positions_max_seats_check"
  CHECK ("max_seats" IS NULL OR "max_seats" >= 1);

-- 2. Case-insensitive unique position title
CREATE UNIQUE INDEX "positions_title_lower_uidx"
  ON "positions" (LOWER("title"));

-- 3. No duplicate active assignments for the same (church, position, member)
CREATE UNIQUE INDEX "position_assignments_active_uidx"
  ON "position_assignments" ("church_id", "position_id", "member_id")
  WHERE "ended_at" IS NULL;
