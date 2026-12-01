-- =====================================================================
-- EDUCLASS LMS  |  supabase/verify.sql   (hanya membaca, aman dijalankan)
--
-- Jalankan setelah schema.sql. Tempel di SQL Editor -> Run. Supabase
-- menampilkan hasil query TERAKHIR, jadi file ini dibuat sebagai SATU
-- query dengan banyak baris: kolom "status" harus OK semua.
-- =====================================================================
with expected_tables(name) as (
  values ('profiles'), ('classes'), ('class_members'), ('meetings'), ('meeting_activities'),
         ('materials'), ('announcements'), ('assignments'), ('assignment_submissions'),
         ('quizzes'), ('quiz_questions'), ('quiz_options'), ('quiz_answer_keys'),
         ('quiz_attempts'), ('quiz_answers'), ('discussions'), ('discussion_replies'),
         ('grades'), ('learning_progress')
),
table_check as (
  select 'tabel ' || e.name as pemeriksaan,
         case
           when c.oid is null then 'GAGAL: tabel belum ada'
           when not c.relrowsecurity then 'GAGAL: RLS belum aktif'
           when (select count(*) from pg_policies p
                 where p.schemaname = 'public' and p.tablename = e.name) = 0
             then 'GAGAL: belum ada policy'
           else 'OK'
         end as status
  from expected_tables e
  left join pg_class c on c.oid = to_regclass('public.' || e.name)
),
bucket_check as (
  select 'bucket ' || b.name as pemeriksaan,
         case
           when s.id is null then 'GAGAL: bucket belum ada'
           when s.file_size_limit is null or s.allowed_mime_types is null
             then 'GAGAL: batas ukuran/tipe belum diatur'
           when s.public <> b.is_public then 'GAGAL: pengaturan public salah'
           else 'OK'
         end as status
  from (values ('avatars', true), ('materials', false), ('submissions', false)) as b(name, is_public)
  left join storage.buckets s on s.id = b.name
),
other_check as (
  select 'anon tidak punya izin tabel' as pemeriksaan,
         case when exists (
           select 1 from information_schema.role_table_grants
           where grantee = 'anon' and table_schema = 'public'
             and table_name in (select name from expected_tables)
         ) then 'GAGAL: anon masih punya izin' else 'OK' end as status
  union all
  select 'trigger profil otomatis',
         case when exists (select 1 from pg_trigger where tgname = 'on_auth_user_created')
              then 'OK' else 'GAGAL: trigger belum ada' end
  union all
  select 'fungsi RPC (join_class, start_quiz, submit_quiz)',
         case when (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                    where n.nspname = 'public'
                      and p.proname in ('join_class', 'start_quiz', 'submit_quiz', 'regenerate_class_code')) = 4
              then 'OK' else 'GAGAL: ada fungsi yang belum dibuat' end
  union all
  select 'mahasiswa tidak bisa ubah kolom role',
         case when has_column_privilege('authenticated', 'public.profiles', 'role', 'UPDATE')
              then 'GAGAL: role bisa diubah dari browser' else 'OK' end
  union all
  select 'mahasiswa tidak bisa insert ke class_members langsung',
         case when has_table_privilege('authenticated', 'public.class_members', 'INSERT')
              then 'GAGAL: harus lewat join_class' else 'OK' end
  union all
  select 'jumlah dosen terdaftar (informasi)',
         (select count(*)::text || ' akun' from public.profiles where role = 'dosen')
)
select * from table_check
union all select * from bucket_check
union all select * from other_check;
