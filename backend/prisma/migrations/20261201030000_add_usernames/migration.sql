-- Add the column first, then populate existing accounts without changing passwords.
BEGIN;
ALTER TABLE "User" ADD COLUMN "username" TEXT;

-- The first administrator receives "admin". Other accounts receive unique user_<id> names.
UPDATE "User"
SET "username" = CASE
  WHEN "id" = (SELECT MIN("id") FROM "User" WHERE "role" = 'ADMIN') THEN 'admin'
  ELSE 'user_' || "id"::text
END;

ALTER TABLE "User" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
COMMIT;
