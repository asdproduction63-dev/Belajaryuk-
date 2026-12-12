ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "murojaah_score" smallint;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "murojaah_notes" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "tajwid_notes" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "tahsin_score" smallint;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "tahsin_notes" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "arabic_score" smallint;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "arabic_notes" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "exam_prep_score" smallint;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "exam_prep_notes" text;--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_murojaah_score_check";--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_murojaah_score_check" CHECK ("sessions"."murojaah_score" between 0 and 100);--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_tahsin_score_check";--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_tahsin_score_check" CHECK ("sessions"."tahsin_score" between 0 and 100);--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_arabic_score_check";--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_arabic_score_check" CHECK ("sessions"."arabic_score" between 0 and 100);--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_exam_prep_score_check";--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_exam_prep_score_check" CHECK ("sessions"."exam_prep_score" between 0 and 100);--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_breakdown_notes_check";--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_breakdown_notes_check" CHECK (coalesce(char_length("sessions"."murojaah_notes"), 0) <= 500 and coalesce(char_length("sessions"."tajwid_notes"), 0) <= 500 and coalesce(char_length("sessions"."tahsin_notes"), 0) <= 500 and coalesce(char_length("sessions"."arabic_notes"), 0) <= 500 and coalesce(char_length("sessions"."exam_prep_notes"), 0) <= 500);
