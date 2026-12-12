ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "ziyadah_score" smallint;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "ziyadah_notes" text;--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_ziyadah_score_check";--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_ziyadah_score_check" CHECK ("sessions"."ziyadah_score" between 0 and 100);--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_breakdown_notes_check";--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_breakdown_notes_check" CHECK (coalesce(char_length("sessions"."ziyadah_notes"), 0) <= 500 and coalesce(char_length("sessions"."murojaah_notes"), 0) <= 500 and coalesce(char_length("sessions"."tajwid_notes"), 0) <= 500 and coalesce(char_length("sessions"."tahsin_notes"), 0) <= 500 and coalesce(char_length("sessions"."arabic_notes"), 0) <= 500 and coalesce(char_length("sessions"."exam_prep_notes"), 0) <= 500);--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_hadir_requires_scores";--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_hadir_requires_scores" CHECK ("sessions"."attendance" <> 'hadir' or ("sessions"."reading_score" is not null and "sessions"."memorization_score" is not null and "sessions"."material_type" is not null and "sessions"."material_detail" is not null) or "sessions"."arabic_notes" is not null);
