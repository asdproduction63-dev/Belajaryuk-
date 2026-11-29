-- Catat Setoran Harian: tabel murid (minimal) dan sesi setoran.
-- Skema mengikuti PRD bagian 6. Guru = pengguna Supabase Auth (auth.users);
-- tabel profil `teachers` menyusul bersama fitur Daftar Akun.
-- Rekap mingguan/bulanan TIDAK disimpan: dihitung dari `sessions`.

-- ---------------------------------------------------------------------------
-- Helper: perbarui kolom updated_at otomatis
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- students
-- ---------------------------------------------------------------------------
create table public.students (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  level       text not null default '',
  target      text not null default '',
  status      text not null default 'active' check (status in ('active', 'archived')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- dipakai FK komposit di sessions agar murid selalu milik guru yang sama
  unique (id, teacher_id)
);

create index students_teacher_status_idx on public.students (teacher_id, status, name);

create trigger students_set_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- sessions (setoran harian)
-- ---------------------------------------------------------------------------
create table public.sessions (
  id                  uuid primary key default gen_random_uuid(),
  teacher_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  student_id          uuid not null,
  session_date        date not null default current_date,
  material_type       text check (material_type in ('surah', 'jilid', 'halaman')),
  material_detail     text check (material_detail is null or char_length(material_detail) <= 200),
  reading_score       smallint check (reading_score between 0 and 100),
  memorization_score  smallint check (memorization_score between 0 and 100),
  tajwid_score        smallint check (tajwid_score between 0 and 100),
  attendance          text not null default 'hadir' check (attendance in ('hadir', 'izin', 'alpha')),
  reading_notes       text,
  homework            text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  constraint sessions_student_fk
    foreign key (student_id, teacher_id)
    references public.students (id, teacher_id)
    on delete cascade,

  -- Murid yang hadir wajib punya nilai bacaan, hafalan, dan materi.
  constraint sessions_hadir_requires_scores check (
    attendance <> 'hadir'
    or (
      reading_score is not null
      and memorization_score is not null
      and material_type is not null
      and material_detail is not null
    )
  )
);

-- Daftar setoran per hari (halaman catat setoran) & rekap per rentang tanggal
create index sessions_teacher_date_idx on public.sessions (teacher_id, session_date desc);
-- Progres / rekap per murid
create index sessions_student_date_idx on public.sessions (student_id, session_date desc);

create trigger sessions_set_updated_at
  before update on public.sessions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: tiap guru hanya bisa melihat & mengubah datanya sendiri
-- ---------------------------------------------------------------------------
alter table public.students enable row level security;
alter table public.sessions enable row level security;

create policy "students: guru kelola milik sendiri"
  on public.students
  for all
  to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));

create policy "sessions: guru kelola milik sendiri"
  on public.sessions
  for all
  to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));
