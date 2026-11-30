-- Down migration for 20261126045124_add_church_positions_and_permissions
DROP INDEX IF EXISTS "position_assignments_active_uidx";
DROP INDEX IF EXISTS "positions_title_lower_uidx";
ALTER TABLE "positions" DROP CONSTRAINT IF EXISTS "positions_max_seats_check";
DROP TABLE IF EXISTS "position_permissions";
DROP TABLE IF EXISTS "position_assignments";
DROP TABLE IF EXISTS "positions";
