ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "murojaah_material_type" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "murojaah_material_detail" text;--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_murojaah_material_check";--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_murojaah_material_check" CHECK (("sessions"."murojaah_material_type" is null and "sessions"."murojaah_material_detail" is null) or ("sessions"."murojaah_material_type" is not null and "sessions"."murojaah_material_detail" is not null and "sessions"."murojaah_material_type" in ('surah', 'jilid', 'halaman') and char_length("sessions"."murojaah_material_detail") <= 200));
