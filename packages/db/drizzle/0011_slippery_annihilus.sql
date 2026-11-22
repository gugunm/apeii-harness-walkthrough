ALTER TABLE "reminders" DROP CONSTRAINT "reminders_one_source_check";--> statement-breakpoint
ALTER TABLE "reminders" ADD COLUMN "task_id" uuid;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_one_source_check" CHECK (num_nonnulls("reminders"."bill_id", "reminders"."event_id", "reminders"."task_id") <= 1);