-- Data contoh untuk pengembangan lokal (`supabase db reset`).
-- Membuat satu guru demo + murid yang sama dengan data tiruan di frontend.
-- JANGAN dijalankan di database produksi.

insert into auth.users (id, email)
values ('00000000-0000-4000-8000-000000000001', 'guru.demo@example.com')
on conflict (id) do nothing;

insert into public.students (id, teacher_id, name, level, target, status) values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Aisyah Putri', 'Iqro 4', 'Lulus Iqro 6', 'active'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Muhammad Fatih', 'Juz 30', 'Hafal An-Naba', 'active'),
  ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Zahra Nabila', 'Iqro 2', 'Lancar Iqro 3', 'active'),
  ('10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', 'Umar Abdullah', 'Al-Qur''an', 'Tajwid mad', 'active'),
  ('10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000001', 'Khadijah Salsabila', 'Juz 30', 'Hafal Al-Mulk', 'active'),
  ('10000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000001', 'Hasan Ali', 'Iqro 5', 'Masuk Al-Qur''an', 'archived')
on conflict (id) do nothing;
