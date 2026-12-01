-- Migrasi pertama yang dikelola drizzle-kit migrate. Tabel user/session/account/verification/
-- students/sessions sudah ada di database (dibuat dengan drizzle-kit push), jadi berkas ini
-- HANYA membuat tabel settings. Snapshot di drizzle/meta tetap memuat skema lengkap.
CREATE TABLE "settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"teacher_id" text NOT NULL,
	"display_name" text,
	"theme" text DEFAULT 'system' NOT NULL,
	"last_backup_at" timestamp with time zone,
	CONSTRAINT "settings_teacher_id_unique" UNIQUE("teacher_id"),
	CONSTRAINT "settings_theme_check" CHECK ("settings"."theme" in ('light', 'dark', 'system')),
	CONSTRAINT "settings_display_name_check" CHECK ("settings"."display_name" is null or char_length("settings"."display_name") between 1 and 60)
);
--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_teacher_id_user_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
