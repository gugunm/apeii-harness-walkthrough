ALTER TABLE "families" ADD COLUMN "owner_id" text;--> statement-breakpoint
-- Families whose members were all cascade-deleted have no one left; drop them.
DELETE FROM "families"
WHERE NOT EXISTS (SELECT 1 FROM "family_members" fm WHERE fm."family_id" = "families"."id");--> statement-breakpoint
-- Backfill: the creator is the earliest parent member of the family.
UPDATE "families"
SET "owner_id" = (
  SELECT fm."user_id"
  FROM "family_members" fm
  WHERE fm."family_id" = "families"."id" AND fm."role" = 'parent'
  ORDER BY fm."created_at"
  LIMIT 1
);
--> statement-breakpoint
ALTER TABLE "families" ALTER COLUMN "owner_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "families" ADD CONSTRAINT "families_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;