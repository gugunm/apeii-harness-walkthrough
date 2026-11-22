CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"family_id" uuid NOT NULL,
	"doc_type" text NOT NULL,
	"title" text NOT NULL,
	"file_path" text,
	"mime_type" text,
	"text" text,
	"doc_date" date,
	"status" text DEFAULT 'processing' NOT NULL,
	"failed_step" text,
	"proposal" jsonb,
	"visibility" text DEFAULT 'shared' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_doc_type_check" CHECK ("documents"."doc_type" in ('school', 'bill', 'other', 'note')),
	CONSTRAINT "documents_status_check" CHECK ("documents"."status" in ('processing', 'saved', 'needs_approval', 'failed')),
	CONSTRAINT "documents_visibility_check" CHECK ("documents"."visibility" in ('shared', 'private'))
);
--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_created_by_family_members_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."family_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "documents_family_idx" ON "documents" USING btree ("family_id");