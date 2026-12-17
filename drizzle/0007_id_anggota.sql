ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "member_number" integer;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "member_id" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "login_requires_id" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user" DROP CONSTRAINT IF EXISTS "user_member_number_unique";--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_member_number_unique" UNIQUE("member_number");--> statement-breakpoint
ALTER TABLE "user" DROP CONSTRAINT IF EXISTS "user_member_id_unique";--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_member_id_unique" UNIQUE("member_id");--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS "user_member_number_seq" AS integer OWNED BY "user"."member_number";--> statement-breakpoint
CREATE OR REPLACE FUNCTION buat_id_anggota(nomor integer) RETURNS text LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  calon text;
BEGIN
  LOOP
    -- 4 angka acak (1000 s.d. 9999) + nomor anggota minimal 4 angka
    calon := (1000 + ('x' || substr(md5(gen_random_uuid()::text), 1, 15))::bit(60)::bigint % 9000)::text
      || lpad(nomor::text, greatest(4, length(nomor::text)), '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM "user" WHERE member_id = calon OR username = calon);
  END LOOP;
  RETURN calon;
END
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION isi_id_anggota() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.member_number := nextval('user_member_number_seq');
  NEW.member_id := buat_id_anggota(NEW.member_number);
  -- Akun baru wajib masuk dengan ID; akun lama tetap false.
  NEW.login_requires_id := true;
  RETURN NEW;
END
$$;--> statement-breakpoint
DROP TRIGGER IF EXISTS "user_isi_id_anggota" ON "user";--> statement-breakpoint
CREATE TRIGGER "user_isi_id_anggota" BEFORE INSERT ON "user" FOR EACH ROW EXECUTE FUNCTION isi_id_anggota();--> statement-breakpoint
DO $$
DECLARE
  r record;
  nomor integer;
BEGIN
  -- Akun lama diberi nomor sesuai urutan daftar; akun uji (qa_) paling akhir.
  FOR r IN SELECT id FROM "user" WHERE member_id IS NULL
    ORDER BY coalesce(username, '') LIKE 'qa\_%', created_at, id
  LOOP
    nomor := nextval('user_member_number_seq');
    UPDATE "user" SET member_number = nomor, member_id = buat_id_anggota(nomor) WHERE id = r.id;
  END LOOP;
END
$$;
