CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"family_id" uuid NOT NULL,
	"title" text NOT NULL,
	"assignee_id" uuid,
	"due_date" date,
	"repeat" text DEFAULT 'none' NOT NULL,
	"repeat_day" smallint,
	"status" text DEFAULT 'open' NOT NULL,
	"done_at" timestamp with time zone,
	"done_by" uuid,
	"visibility" text DEFAULT 'shared' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tasks_repeat_check" CHECK ("tasks"."repeat" in ('none', 'daily', 'weekly', 'monthly')),
	CONSTRAINT "tasks_status_check" CHECK ("tasks"."status" in ('open', 'done')),
	CONSTRAINT "tasks_visibility_check" CHECK ("tasks"."visibility" in ('shared', 'private')),
	CONSTRAINT "tasks_repeat_day_check" CHECK (("tasks"."repeat" = 'weekly' and "tasks"."repeat_day" between 0 and 6)
        or ("tasks"."repeat" = 'monthly' and "tasks"."repeat_day" between 1 and 31)
        or ("tasks"."repeat" in ('none', 'daily') and "tasks"."repeat_day" is null))
);
--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_family_members_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."family_members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_done_by_family_members_id_fk" FOREIGN KEY ("done_by") REFERENCES "public"."family_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_family_members_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."family_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tasks_family_status_idx" ON "tasks" USING btree ("family_id","status");