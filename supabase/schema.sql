-- =====================================================================
-- EDUCLASS LMS  |  supabase/schema.sql  |  Tahap 4: database, RLS, Storage
--
-- Cara pakai:
--   Supabase Dashboard -> SQL Editor -> New query -> tempel SELURUH isi file
--   ini -> Run. Aman dijalankan ulang (idempotent).
--
-- Keputusan rancangan (disetujui di Tahap 1):
--   * Semua akun baru otomatis berperan 'mahasiswa'. Akun dosen ditetapkan
--     lewat SQL (lihat make_lecturer.sql), jadi tidak bisa daftar sebagai dosen.
--   * Kuis pilihan ganda, dinilai otomatis di server.
--   * 19 tabel = 16 tabel inti + 3 tabel tambahan:
--     meeting_activities, learning_progress, quiz_answer_keys.
--
-- Keamanan:
--   * RLS aktif di semua tabel. anon (belum login) tidak punya akses apa pun.
--   * Fungsi bantu RLS ada di schema "private" (tidak ikut terbuka di Data API).
--   * Tindakan yang tidak boleh dipercayakan ke browser (gabung kelas, mulai
--     dan kumpulkan kuis) dilakukan lewat fungsi RPC SECURITY DEFINER.
--   * service_role key TIDAK dipakai di frontend.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. SCHEMA PRIVATE
-- ---------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Kode kelas acak 6 karakter (tanpa huruf/angka yang mirip: O, 0, I, 1).
create or replace function private.generate_join_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code  text;
  i       int;
begin
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.classes where join_code = v_code);
  end loop;
  return v_code;
end;
$$;


-- ---------------------------------------------------------------------
-- 1. TABEL
-- ---------------------------------------------------------------------

-- 1.1 profiles: satu baris per akun Supabase Auth
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text not null default '' check (char_length(full_name) <= 120),
  role        text not null default 'mahasiswa' check (role in ('dosen', 'mahasiswa')),
  nim_nip     text check (nim_nip is null or char_length(nim_nip) <= 40),
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 1.2 classes
create table if not exists public.classes (
  id           uuid primary key default gen_random_uuid(),
  lecturer_id  uuid not null references public.profiles (id) on delete cascade,
  name         text not null check (char_length(name) between 3 and 150),
  description  text check (description is null or char_length(description) <= 2000),
  semester     text check (semester is null or char_length(semester) <= 40),
  join_code    text not null unique default private.generate_join_code()
               check (join_code ~ '^[A-Z0-9]{4,12}$'),
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists classes_lecturer_idx on public.classes (lecturer_id);

-- 1.3 class_members
create table if not exists public.class_members (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  joined_at   timestamptz not null default now(),
  constraint class_members_class_student_key unique (class_id, student_id)
);
create index if not exists class_members_student_idx on public.class_members (student_id);

-- 1.4 meetings: 1 s.d. 4 pertemuan per kelas
create table if not exists public.meetings (
  id                   uuid primary key default gen_random_uuid(),
  class_id             uuid not null references public.classes (id) on delete cascade,
  meeting_number       smallint not null check (meeting_number between 1 and 4),
  title                text not null check (char_length(title) between 3 and 200),
  learning_objectives  text,
  scheduled_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (class_id, meeting_number),
  unique (id, class_id)
);

-- 1.5 meeting_activities (tabel tambahan): alur belajar per pertemuan + label
create table if not exists public.meeting_activities (
  id                uuid primary key default gen_random_uuid(),
  meeting_id        uuid not null references public.meetings (id) on delete cascade,
  mode              text not null check (mode in ('synchronous', 'asynchronous', 'face_to_face')),
  title             text not null check (char_length(title) between 3 and 200),
  description       text,
  starts_at         timestamptz,
  duration_minutes  integer check (duration_minutes is null or duration_minutes > 0),
  location          text,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now()
);
create index if not exists meeting_activities_meeting_idx on public.meeting_activities (meeting_id);

-- 1.6 materials: file di Storage (file_path) atau tautan luar, mis. YouTube unlisted
create table if not exists public.materials (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references public.classes (id) on delete cascade,
  meeting_id   uuid,
  title        text not null check (char_length(title) between 3 and 200),
  description  text,
  kind         text not null default 'document'
               check (kind in ('pdf', 'video', 'image', 'document', 'link')),
  file_path    text check (file_path is null or file_path like class_id::text || '/%'),
  file_name    text,
  file_size    bigint check (file_size is null or file_size >= 0),
  mime_type    text,
  external_url text check (external_url is null or external_url ~* '^https?://'),
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (file_path is not null or external_url is not null),
  foreign key (meeting_id, class_id) references public.meetings (id, class_id)
    on delete set null (meeting_id)
);
create index if not exists materials_class_idx on public.materials (class_id);

-- 1.7 announcements
create table if not exists public.announcements (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete cascade,
  author_id   uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  title       text not null check (char_length(title) between 3 and 200),
  body        text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists announcements_class_idx on public.announcements (class_id, created_at desc);

-- 1.8 assignments
create table if not exists public.assignments (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references public.classes (id) on delete cascade,
  meeting_id   uuid,
  title        text not null check (char_length(title) between 3 and 200),
  description  text,
  due_at       timestamptz,
  max_score    numeric(6, 2) not null default 100 check (max_score > 0),
  allow_late   boolean not null default true,
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, class_id),
  foreign key (meeting_id, class_id) references public.meetings (id, class_id)
    on delete set null (meeting_id)
);
create index if not exists assignments_class_idx on public.assignments (class_id);

-- 1.9 assignment_submissions: nilai TIDAK di sini, melainkan di tabel grades
create table if not exists public.assignment_submissions (
  id             uuid primary key default gen_random_uuid(),
  assignment_id  uuid not null references public.assignments (id) on delete cascade,
  student_id     uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  content        text,
  file_path      text,
  file_name      text,
  is_late        boolean not null default false,
  submitted_at   timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (assignment_id, student_id),
  check (coalesce(char_length(btrim(content)), 0) > 0 or file_path is not null)
);
create index if not exists assignment_submissions_student_idx on public.assignment_submissions (student_id);

-- 1.10 quizzes
create table if not exists public.quizzes (
  id                uuid primary key default gen_random_uuid(),
  class_id          uuid not null references public.classes (id) on delete cascade,
  meeting_id        uuid,
  title             text not null check (char_length(title) between 3 and 200),
  description       text,
  duration_minutes  integer check (duration_minutes is null or duration_minutes > 0),
  open_at           timestamptz,
  close_at          timestamptz,
  max_attempts      smallint not null default 1 check (max_attempts between 1 and 10),
  is_published      boolean not null default false,
  created_by        uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (open_at is null or close_at is null or close_at > open_at),
  unique (id, class_id),
  foreign key (meeting_id, class_id) references public.meetings (id, class_id)
    on delete set null (meeting_id)
);
create index if not exists quizzes_class_idx on public.quizzes (class_id);

-- 1.11 quiz_questions
create table if not exists public.quiz_questions (
  id          uuid primary key default gen_random_uuid(),
  quiz_id     uuid not null references public.quizzes (id) on delete cascade,
  body        text not null,
  points      numeric(6, 2) not null default 1 check (points > 0),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists quiz_questions_quiz_idx on public.quiz_questions (quiz_id);

-- 1.12 quiz_options: TIDAK memuat penanda jawaban benar
create table if not exists public.quiz_options (
  id           uuid primary key default gen_random_uuid(),
  question_id  uuid not null references public.quiz_questions (id) on delete cascade,
  body         text not null,
  sort_order   integer not null default 0,
  unique (id, question_id)
);
create index if not exists quiz_options_question_idx on public.quiz_options (question_id);

-- 1.13 quiz_answer_keys (tabel tambahan): kunci jawaban, hanya dosen pemilik kelas
create table if not exists public.quiz_answer_keys (
  question_id        uuid primary key references public.quiz_questions (id) on delete cascade,
  correct_option_id  uuid not null,
  foreign key (correct_option_id, question_id)
    references public.quiz_options (id, question_id) on delete cascade
);

-- 1.14 quiz_attempts: hanya dibuat/diubah lewat fungsi start_quiz & submit_quiz
create table if not exists public.quiz_attempts (
  id            uuid primary key default gen_random_uuid(),
  quiz_id       uuid not null references public.quizzes (id) on delete cascade,
  student_id    uuid not null references public.profiles (id) on delete cascade,
  started_at    timestamptz not null default now(),
  submitted_at  timestamptz,
  status        text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  score         numeric(8, 2),
  max_score     numeric(8, 2)
);
create index if not exists quiz_attempts_quiz_student_idx on public.quiz_attempts (quiz_id, student_id);

-- 1.15 quiz_answers
create table if not exists public.quiz_answers (
  id                  uuid primary key default gen_random_uuid(),
  attempt_id          uuid not null references public.quiz_attempts (id) on delete cascade,
  question_id         uuid not null references public.quiz_questions (id) on delete cascade,
  selected_option_id  uuid,
  is_correct          boolean not null default false,
  unique (attempt_id, question_id),
  foreign key (selected_option_id, question_id)
    references public.quiz_options (id, question_id) on delete set null (selected_option_id)
);

-- 1.16 discussions
create table if not exists public.discussions (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete cascade,
  meeting_id  uuid,
  author_id   uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  title       text not null check (char_length(title) between 3 and 200),
  body        text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  foreign key (meeting_id, class_id) references public.meetings (id, class_id)
    on delete set null (meeting_id)
);
create index if not exists discussions_class_idx on public.discussions (class_id, created_at desc);

-- 1.17 discussion_replies
create table if not exists public.discussion_replies (
  id             uuid primary key default gen_random_uuid(),
  discussion_id  uuid not null references public.discussions (id) on delete cascade,
  author_id      uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  body           text not null check (char_length(btrim(body)) > 0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists discussion_replies_discussion_idx on public.discussion_replies (discussion_id, created_at);

-- 1.18 grades: buku nilai terpusat (tugas, kuis, nilai manual)
create table if not exists public.grades (
  id             uuid primary key default gen_random_uuid(),
  class_id       uuid not null,
  student_id     uuid not null,
  kind           text not null check (kind in ('assignment', 'quiz', 'manual')),
  assignment_id  uuid,
  quiz_id        uuid,
  title          text not null check (char_length(title) between 1 and 200),
  score          numeric(8, 2) not null check (score >= 0),
  max_score      numeric(8, 2) not null check (max_score > 0),
  feedback       text,
  graded_by      uuid references public.profiles (id) on delete set null,
  graded_at      timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (score <= max_score),
  check (
    (kind = 'assignment' and assignment_id is not null and quiz_id is null) or
    (kind = 'quiz'       and quiz_id is not null and assignment_id is null) or
    (kind = 'manual'     and assignment_id is null and quiz_id is null)
  ),
  unique (assignment_id, student_id),
  unique (quiz_id, student_id),
  foreign key (class_id, student_id)
    references public.class_members (class_id, student_id) on delete cascade,
  foreign key (assignment_id, class_id)
    references public.assignments (id, class_id) on delete cascade,
  foreign key (quiz_id, class_id)
    references public.quizzes (id, class_id) on delete cascade
);
create index if not exists grades_class_idx on public.grades (class_id);
create index if not exists grades_student_idx on public.grades (student_id);

-- 1.19 learning_progress (tabel tambahan): materi/aktivitas yang sudah diselesaikan
create table if not exists public.learning_progress (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  class_id      uuid not null references public.classes (id) on delete cascade,
  material_id   uuid references public.materials (id) on delete cascade,
  activity_id   uuid references public.meeting_activities (id) on delete cascade,
  completed_at  timestamptz not null default now(),
  check (num_nonnulls(material_id, activity_id) = 1),
  unique (student_id, material_id),
  unique (student_id, activity_id)
);
create index if not exists learning_progress_class_idx on public.learning_progress (class_id);


-- ---------------------------------------------------------------------
-- 2. FUNGSI BANTU RLS (schema private, SECURITY DEFINER agar tidak rekursif)
-- ---------------------------------------------------------------------
create or replace function private.try_uuid(p_text text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p_text::uuid;
exception when others then
  return null;
end;
$$;

create or replace function private.is_lecturer()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'dosen'
  );
$$;

create or replace function private.owns_class(p_class uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class and c.lecturer_id = (select auth.uid())
  );
$$;

create or replace function private.is_member(p_class uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.class_members m
    where m.class_id = p_class and m.student_id = (select auth.uid())
  );
$$;

create or replace function private.can_view_class(p_class uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.owns_class(p_class) or private.is_member(p_class);
$$;

-- Profil yang boleh dilihat: diri sendiri, mahasiswa di kelas milik saya (dosen),
-- dosen kelas yang saya ikuti, dan teman sekelas.
create or replace function private.can_see_profile(p_profile uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select
    p_profile = (select auth.uid())
    or exists (
      select 1
      from public.class_members m
      join public.classes c on c.id = m.class_id
      where m.student_id = p_profile and c.lecturer_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.class_members me
      join public.classes c on c.id = me.class_id
      where me.student_id = (select auth.uid()) and c.lecturer_id = p_profile
    )
    or exists (
      select 1
      from public.class_members me
      join public.class_members other on other.class_id = me.class_id
      where me.student_id = (select auth.uid()) and other.student_id = p_profile
    );
$$;

create or replace function private.class_of_meeting(p_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select class_id from public.meetings where id = p_id;
$$;

create or replace function private.class_of_assignment(p_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select class_id from public.assignments where id = p_id;
$$;

create or replace function private.class_of_quiz(p_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select class_id from public.quizzes where id = p_id;
$$;

create or replace function private.quiz_of_question(p_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select quiz_id from public.quiz_questions where id = p_id;
$$;

create or replace function private.class_of_question(p_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select q.class_id
  from public.quiz_questions qq join public.quizzes q on q.id = qq.quiz_id
  where qq.id = p_id;
$$;

create or replace function private.class_of_attempt(p_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select q.class_id
  from public.quiz_attempts a join public.quizzes q on q.id = a.quiz_id
  where a.id = p_id;
$$;

create or replace function private.attempt_student(p_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select student_id from public.quiz_attempts where id = p_id;
$$;

create or replace function private.class_of_discussion(p_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select class_id from public.discussions where id = p_id;
$$;

-- Mahasiswa baru boleh melihat soal setelah memulai kuis (lewat start_quiz),
-- sehingga jadwal buka/tutup dan batas percobaan ikut berlaku.
create or replace function private.student_can_view_quiz(p_quiz uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.quizzes q
    join public.quiz_attempts a on a.quiz_id = q.id and a.student_id = (select auth.uid())
    where q.id = p_quiz and q.is_published and private.is_member(q.class_id)
  );
$$;

create or replace function private.submission_graded(p_submission uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.assignment_submissions s
    join public.grades g on g.assignment_id = s.assignment_id and g.student_id = s.student_id
    where s.id = p_submission
  );
$$;


-- ---------------------------------------------------------------------
-- 3. TRIGGER
-- ---------------------------------------------------------------------

-- 3.1 updated_at otomatis
create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'classes', 'meetings', 'materials', 'announcements', 'assignments',
    'assignment_submissions', 'quizzes', 'discussions', 'discussion_replies', 'grades'
  ] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function private.set_updated_at()', t);
  end loop;
end $$;

-- 3.2 profil otomatis saat akun dibuat. Peran SELALU mahasiswa (metadata dari
--     browser tidak dipercaya). Dosen ditetapkan lewat make_lecturer.sql.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role, nim_nip)
  values (
    new.id,
    new.email,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, ''), '@', 1)), 120),
    'mahasiswa',
    left(nullif(btrim(coalesce(new.raw_user_meta_data ->> 'nim_nip', '')), ''), 40)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profil untuk akun yang sudah ada sebelum skema ini dijalankan
insert into public.profiles (id, email, full_name, role)
select u.id, u.email, left(coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(u.email, ''), '@', 1)), 120), 'mahasiswa'
from auth.users u
on conflict (id) do nothing;

-- 3.3 pengumpulan tugas: cek batas waktu, tandai terlambat, validasi lokasi file
create or replace function private.prepare_submission()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_class uuid;
  v_due   timestamptz;
  v_late  boolean;
begin
  select a.class_id, a.due_at, a.allow_late
    into v_class, v_due, v_late
  from public.assignments a where a.id = new.assignment_id;

  if v_class is null then
    raise exception 'Tugas tidak ditemukan.' using errcode = 'P0002';
  end if;

  if v_due is not null and now() > v_due and not v_late then
    raise exception 'Batas waktu pengumpulan sudah lewat.' using errcode = 'P0001';
  end if;

  if new.file_path is not null
     and new.file_path not like v_class::text || '/' || new.student_id::text || '/%' then
    raise exception 'Lokasi file tidak valid.' using errcode = '22023';
  end if;

  new.submitted_at := now();
  new.is_late := (v_due is not null and now() > v_due);
  return new;
end;
$$;

drop trigger if exists prepare_submission on public.assignment_submissions;
create trigger prepare_submission
  before insert or update on public.assignment_submissions
  for each row execute function private.prepare_submission();

-- 3.4 progres belajar: class_id diisi server dari materi/aktivitas
create or replace function private.set_progress_class()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.material_id is not null then
    select m.class_id into new.class_id from public.materials m where m.id = new.material_id;
  elsif new.activity_id is not null then
    select mt.class_id into new.class_id
    from public.meeting_activities a join public.meetings mt on mt.id = a.meeting_id
    where a.id = new.activity_id;
  end if;

  if new.class_id is null then
    raise exception 'Materi atau aktivitas tidak ditemukan.' using errcode = 'P0002';
  end if;
  return new;
end;
$$;

drop trigger if exists set_progress_class on public.learning_progress;
create trigger set_progress_class
  before insert on public.learning_progress
  for each row execute function private.set_progress_class();

-- 3.5 nilai: dosen yang menyimpan nilai tercatat sebagai pemberi nilai
create or replace function private.stamp_grade()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.is_lecturer() then
    new.graded_by := (select auth.uid());
    new.graded_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists stamp_grade on public.grades;
create trigger stamp_grade
  before insert or update on public.grades
  for each row execute function private.stamp_grade();


-- ---------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'classes', 'class_members', 'meetings', 'meeting_activities', 'materials',
    'announcements', 'assignments', 'assignment_submissions', 'quizzes', 'quiz_questions',
    'quiz_options', 'quiz_answer_keys', 'quiz_attempts', 'quiz_answers', 'discussions',
    'discussion_replies', 'grades', 'learning_progress'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- profiles: peran tidak bisa diubah sendiri (lihat juga GRANT kolom di bagian 5)
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (private.can_see_profile(id));

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- classes: dosen mengelola kelas miliknya, mahasiswa hanya melihat kelas yang diikuti
drop policy if exists classes_select on public.classes;
create policy classes_select on public.classes for select to authenticated
  using (lecturer_id = (select auth.uid()) or private.is_member(id));

drop policy if exists classes_insert on public.classes;
create policy classes_insert on public.classes for insert to authenticated
  with check (lecturer_id = (select auth.uid()) and private.is_lecturer());

drop policy if exists classes_update on public.classes;
create policy classes_update on public.classes for update to authenticated
  using (lecturer_id = (select auth.uid()))
  with check (lecturer_id = (select auth.uid()));

drop policy if exists classes_delete on public.classes;
create policy classes_delete on public.classes for delete to authenticated
  using (lecturer_id = (select auth.uid()));

-- class_members: bergabung hanya lewat join_class(); dosen boleh mengeluarkan mahasiswa
drop policy if exists class_members_select on public.class_members;
create policy class_members_select on public.class_members for select to authenticated
  using (student_id = (select auth.uid()) or private.owns_class(class_id));

drop policy if exists class_members_delete on public.class_members;
create policy class_members_delete on public.class_members for delete to authenticated
  using (private.owns_class(class_id));

-- meetings
drop policy if exists meetings_owner_all on public.meetings;
create policy meetings_owner_all on public.meetings for all to authenticated
  using (private.owns_class(class_id)) with check (private.owns_class(class_id));
drop policy if exists meetings_member_select on public.meetings;
create policy meetings_member_select on public.meetings for select to authenticated
  using (private.is_member(class_id));

-- meeting_activities
drop policy if exists meeting_activities_owner_all on public.meeting_activities;
create policy meeting_activities_owner_all on public.meeting_activities for all to authenticated
  using (private.owns_class(private.class_of_meeting(meeting_id)))
  with check (private.owns_class(private.class_of_meeting(meeting_id)));
drop policy if exists meeting_activities_member_select on public.meeting_activities;
create policy meeting_activities_member_select on public.meeting_activities for select to authenticated
  using (private.is_member(private.class_of_meeting(meeting_id)));

-- materials
drop policy if exists materials_owner_all on public.materials;
create policy materials_owner_all on public.materials for all to authenticated
  using (private.owns_class(class_id)) with check (private.owns_class(class_id));
drop policy if exists materials_member_select on public.materials;
create policy materials_member_select on public.materials for select to authenticated
  using (private.is_member(class_id));

-- announcements
drop policy if exists announcements_owner_all on public.announcements;
create policy announcements_owner_all on public.announcements for all to authenticated
  using (private.owns_class(class_id))
  with check (private.owns_class(class_id) and author_id = (select auth.uid()));
drop policy if exists announcements_member_select on public.announcements;
create policy announcements_member_select on public.announcements for select to authenticated
  using (private.is_member(class_id));

-- assignments
drop policy if exists assignments_owner_all on public.assignments;
create policy assignments_owner_all on public.assignments for all to authenticated
  using (private.owns_class(class_id)) with check (private.owns_class(class_id));
drop policy if exists assignments_member_select on public.assignments;
create policy assignments_member_select on public.assignments for select to authenticated
  using (private.is_member(class_id));

-- assignment_submissions: mahasiswa hanya milik sendiri; tidak bisa diubah setelah dinilai
drop policy if exists submissions_select on public.assignment_submissions;
create policy submissions_select on public.assignment_submissions for select to authenticated
  using (student_id = (select auth.uid())
         or private.owns_class(private.class_of_assignment(assignment_id)));

drop policy if exists submissions_insert on public.assignment_submissions;
create policy submissions_insert on public.assignment_submissions for insert to authenticated
  with check (student_id = (select auth.uid())
              and private.is_member(private.class_of_assignment(assignment_id)));

drop policy if exists submissions_update on public.assignment_submissions;
create policy submissions_update on public.assignment_submissions for update to authenticated
  using (student_id = (select auth.uid()) and not private.submission_graded(id))
  with check (student_id = (select auth.uid()));

-- quizzes: mahasiswa hanya melihat kuis yang sudah dipublikasikan
drop policy if exists quizzes_owner_all on public.quizzes;
create policy quizzes_owner_all on public.quizzes for all to authenticated
  using (private.owns_class(class_id)) with check (private.owns_class(class_id));
drop policy if exists quizzes_member_select on public.quizzes;
create policy quizzes_member_select on public.quizzes for select to authenticated
  using (private.is_member(class_id) and is_published);

-- quiz_questions & quiz_options: dosen pemilik; mahasiswa setelah memulai kuis
drop policy if exists quiz_questions_owner_all on public.quiz_questions;
create policy quiz_questions_owner_all on public.quiz_questions for all to authenticated
  using (private.owns_class(private.class_of_quiz(quiz_id)))
  with check (private.owns_class(private.class_of_quiz(quiz_id)));
drop policy if exists quiz_questions_student_select on public.quiz_questions;
create policy quiz_questions_student_select on public.quiz_questions for select to authenticated
  using (private.student_can_view_quiz(quiz_id));

drop policy if exists quiz_options_owner_all on public.quiz_options;
create policy quiz_options_owner_all on public.quiz_options for all to authenticated
  using (private.owns_class(private.class_of_question(question_id)))
  with check (private.owns_class(private.class_of_question(question_id)));
drop policy if exists quiz_options_student_select on public.quiz_options;
create policy quiz_options_student_select on public.quiz_options for select to authenticated
  using (private.student_can_view_quiz(private.quiz_of_question(question_id)));

-- quiz_answer_keys: HANYA dosen pemilik kelas. Tidak ada policy untuk mahasiswa.
drop policy if exists quiz_answer_keys_owner_all on public.quiz_answer_keys;
create policy quiz_answer_keys_owner_all on public.quiz_answer_keys for all to authenticated
  using (private.owns_class(private.class_of_question(question_id)))
  with check (private.owns_class(private.class_of_question(question_id)));

-- quiz_attempts & quiz_answers: hanya dibaca; ditulis oleh fungsi RPC
drop policy if exists quiz_attempts_select on public.quiz_attempts;
create policy quiz_attempts_select on public.quiz_attempts for select to authenticated
  using (student_id = (select auth.uid())
         or private.owns_class(private.class_of_quiz(quiz_id)));

drop policy if exists quiz_attempts_owner_delete on public.quiz_attempts;
create policy quiz_attempts_owner_delete on public.quiz_attempts for delete to authenticated
  using (private.owns_class(private.class_of_quiz(quiz_id)));

drop policy if exists quiz_answers_select on public.quiz_answers;
create policy quiz_answers_select on public.quiz_answers for select to authenticated
  using (private.attempt_student(attempt_id) = (select auth.uid())
         or private.owns_class(private.class_of_attempt(attempt_id)));

-- discussions: dosen membuat topik; semua anggota kelas membalas
drop policy if exists discussions_owner_all on public.discussions;
create policy discussions_owner_all on public.discussions for all to authenticated
  using (private.owns_class(class_id))
  with check (private.owns_class(class_id) and author_id = (select auth.uid()));
drop policy if exists discussions_member_select on public.discussions;
create policy discussions_member_select on public.discussions for select to authenticated
  using (private.is_member(class_id));

drop policy if exists replies_select on public.discussion_replies;
create policy replies_select on public.discussion_replies for select to authenticated
  using (private.can_view_class(private.class_of_discussion(discussion_id)));

drop policy if exists replies_insert on public.discussion_replies;
create policy replies_insert on public.discussion_replies for insert to authenticated
  with check (author_id = (select auth.uid())
              and private.can_view_class(private.class_of_discussion(discussion_id)));

drop policy if exists replies_update on public.discussion_replies;
create policy replies_update on public.discussion_replies for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

drop policy if exists replies_delete on public.discussion_replies;
create policy replies_delete on public.discussion_replies for delete to authenticated
  using (author_id = (select auth.uid())
         or private.owns_class(private.class_of_discussion(discussion_id)));

-- grades: mahasiswa hanya melihat nilai miliknya; dosen mengelola nilai kelasnya
drop policy if exists grades_owner_all on public.grades;
create policy grades_owner_all on public.grades for all to authenticated
  using (private.owns_class(class_id)) with check (private.owns_class(class_id));
drop policy if exists grades_student_select on public.grades;
create policy grades_student_select on public.grades for select to authenticated
  using (student_id = (select auth.uid()));

-- learning_progress
drop policy if exists progress_select on public.learning_progress;
create policy progress_select on public.learning_progress for select to authenticated
  using (student_id = (select auth.uid()) or private.owns_class(class_id));

drop policy if exists progress_insert on public.learning_progress;
create policy progress_insert on public.learning_progress for insert to authenticated
  with check (student_id = (select auth.uid()) and private.is_member(class_id));

drop policy if exists progress_delete on public.learning_progress;
create policy progress_delete on public.learning_progress for delete to authenticated
  using (student_id = (select auth.uid()));


-- ---------------------------------------------------------------------
-- 5. GRANT (izin tingkat tabel; baris tetap dibatasi RLS)
--    Tabel baru di schema public tidak otomatis terbuka ke Data API,
--    jadi semua izin ditulis eksplisit. anon tidak mendapat apa pun.
-- ---------------------------------------------------------------------
revoke all on table
  public.profiles, public.classes, public.class_members, public.meetings,
  public.meeting_activities, public.materials, public.announcements, public.assignments,
  public.assignment_submissions, public.quizzes, public.quiz_questions, public.quiz_options,
  public.quiz_answer_keys, public.quiz_attempts, public.quiz_answers, public.discussions,
  public.discussion_replies, public.grades, public.learning_progress
from anon, authenticated;

-- profiles: kolom role/email/id tidak bisa diubah dari browser
grant select on public.profiles to authenticated;
grant update (full_name, nim_nip, avatar_url) on public.profiles to authenticated;

grant select, insert, update, delete on public.classes to authenticated;
grant select, delete on public.class_members to authenticated;
grant select, insert, update, delete on public.meetings to authenticated;
grant select, insert, update, delete on public.meeting_activities to authenticated;
grant select, insert, update, delete on public.materials to authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant select, insert, update, delete on public.assignments to authenticated;

grant select on public.assignment_submissions to authenticated;
grant insert (assignment_id, student_id, content, file_path, file_name)
  on public.assignment_submissions to authenticated;
grant update (content, file_path, file_name) on public.assignment_submissions to authenticated;

grant select, insert, update, delete on public.quizzes to authenticated;
grant select, insert, update, delete on public.quiz_questions to authenticated;
grant select, insert, update, delete on public.quiz_options to authenticated;
grant select, insert, update, delete on public.quiz_answer_keys to authenticated;
grant select, delete on public.quiz_attempts to authenticated;
grant select on public.quiz_answers to authenticated;

grant select, insert, update, delete on public.discussions to authenticated;
grant select, insert, delete on public.discussion_replies to authenticated;
grant update (body) on public.discussion_replies to authenticated;

grant select, insert, update, delete on public.grades to authenticated;

grant select, delete on public.learning_progress to authenticated;
grant insert (student_id, material_id, activity_id) on public.learning_progress to authenticated;


-- ---------------------------------------------------------------------
-- 6. FUNGSI RPC (dipanggil dari frontend: supabase.rpc('nama_fungsi', {...}))
-- ---------------------------------------------------------------------

-- 6.1 Mahasiswa bergabung ke kelas dengan kode
create or replace function public.join_class(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_class uuid;
begin
  if v_uid is null then
    raise exception 'Anda harus login terlebih dahulu.' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and role = 'mahasiswa') then
    raise exception 'Hanya mahasiswa yang dapat bergabung ke kelas.' using errcode = '42501';
  end if;

  select id into v_class
  from public.classes
  where join_code = upper(btrim(coalesce(p_code, ''))) and is_active;

  if v_class is null then
    raise exception 'Kode kelas tidak ditemukan atau kelas sudah ditutup.' using errcode = 'P0002';
  end if;

  insert into public.class_members (class_id, student_id)
  values (v_class, v_uid)
  on conflict (class_id, student_id) do nothing;

  return v_class;
end;
$$;

-- 6.2 Dosen membuat ulang kode kelas secara acak (RLS tetap berlaku)
create or replace function public.regenerate_class_code(p_class_id uuid)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_code text;
begin
  update public.classes
     set join_code = private.generate_join_code()
   where id = p_class_id and lecturer_id = (select auth.uid())
  returning join_code into v_code;

  if v_code is null then
    raise exception 'Kelas tidak ditemukan.' using errcode = 'P0002';
  end if;
  return v_code;
end;
$$;

-- 6.3 Mulai (atau lanjutkan) percobaan kuis. Mengembalikan id percobaan.
create or replace function public.start_quiz(p_quiz_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_quiz    public.quizzes%rowtype;
  v_attempt uuid;
  v_count   integer;
begin
  if v_uid is null then
    raise exception 'Anda harus login terlebih dahulu.' using errcode = '28000';
  end if;

  select * into v_quiz from public.quizzes where id = p_quiz_id and is_published;
  if not found or not private.is_member(v_quiz.class_id) then
    raise exception 'Kuis tidak tersedia.' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.quiz_questions where quiz_id = p_quiz_id) then
    raise exception 'Kuis ini belum memiliki soal.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_quiz_id::text || v_uid::text, 0));

  -- Percobaan yang melewati batas waktu (+2 menit toleransi) ditutup dengan nilai 0
  if v_quiz.duration_minutes is not null then
    update public.quiz_attempts a
       set status = 'submitted',
           submitted_at = a.started_at + make_interval(mins => v_quiz.duration_minutes),
           score = 0,
           max_score = (select coalesce(sum(points), 0) from public.quiz_questions where quiz_id = p_quiz_id)
     where a.quiz_id = p_quiz_id and a.student_id = v_uid and a.status = 'in_progress'
       and now() > a.started_at + make_interval(mins => v_quiz.duration_minutes) + interval '2 minutes';
  end if;

  -- Lanjutkan percobaan yang masih berjalan
  select id into v_attempt
  from public.quiz_attempts
  where quiz_id = p_quiz_id and student_id = v_uid and status = 'in_progress'
  order by started_at desc limit 1;
  if v_attempt is not null then
    return v_attempt;
  end if;

  if v_quiz.open_at is not null and now() < v_quiz.open_at then
    raise exception 'Kuis belum dibuka.' using errcode = 'P0001';
  end if;
  if v_quiz.close_at is not null and now() > v_quiz.close_at then
    raise exception 'Kuis sudah ditutup.' using errcode = 'P0001';
  end if;

  select count(*) into v_count
  from public.quiz_attempts where quiz_id = p_quiz_id and student_id = v_uid;
  if v_count >= v_quiz.max_attempts then
    raise exception 'Batas percobaan kuis sudah habis.' using errcode = 'P0001';
  end if;

  insert into public.quiz_attempts (quiz_id, student_id)
  values (p_quiz_id, v_uid)
  returning id into v_attempt;

  return v_attempt;
end;
$$;

-- 6.4 Kumpulkan jawaban kuis. p_answers: [{"question_id":"...","option_id":"..."}]
--     Penilaian dilakukan di server; kunci jawaban tidak pernah dikirim ke browser.
create or replace function public.submit_quiz(p_attempt_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_att   public.quiz_attempts%rowtype;
  v_quiz  public.quizzes%rowtype;
  v_score numeric;
  v_max   numeric;
begin
  if v_uid is null then
    raise exception 'Anda harus login terlebih dahulu.' using errcode = '28000';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'Format jawaban tidak valid.' using errcode = '22023';
  end if;

  select * into v_att
  from public.quiz_attempts
  where id = p_attempt_id and student_id = v_uid
  for update;
  if not found then
    raise exception 'Percobaan kuis tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_att.status <> 'in_progress' then
    raise exception 'Kuis ini sudah dikumpulkan.' using errcode = 'P0001';
  end if;

  select * into v_quiz from public.quizzes where id = v_att.quiz_id;
  if v_quiz.duration_minutes is not null
     and now() > v_att.started_at + make_interval(mins => v_quiz.duration_minutes) + interval '2 minutes' then
    raise exception 'Waktu pengerjaan sudah habis.' using errcode = 'P0001';
  end if;

  with q as (
    select qq.id, k.correct_option_id
    from public.quiz_questions qq
    left join public.quiz_answer_keys k on k.question_id = qq.id
    where qq.quiz_id = v_att.quiz_id
  ),
  a as (
    select (e ->> 'question_id')::uuid as question_id,
           (e ->> 'option_id')::uuid   as option_id
    from jsonb_array_elements(p_answers) as e
    where jsonb_typeof(e) = 'object'
  )
  insert into public.quiz_answers (attempt_id, question_id, selected_option_id, is_correct)
  select p_attempt_id, q.id, sel.option_id,
         (sel.option_id is not null and sel.option_id = q.correct_option_id)
  from q
  left join lateral (
    select o.id as option_id
    from a
    join public.quiz_options o on o.id = a.option_id and o.question_id = a.question_id
    where a.question_id = q.id
    limit 1
  ) sel on true;

  select coalesce(sum(case when ans.is_correct then qq.points else 0 end), 0),
         coalesce(sum(qq.points), 0)
    into v_score, v_max
  from public.quiz_questions qq
  left join public.quiz_answers ans on ans.question_id = qq.id and ans.attempt_id = p_attempt_id
  where qq.quiz_id = v_att.quiz_id;

  update public.quiz_attempts
     set status = 'submitted', submitted_at = now(), score = v_score, max_score = v_max
   where id = p_attempt_id;

  -- Buku nilai menyimpan skor tertinggi dari semua percobaan
  insert into public.grades (class_id, student_id, kind, quiz_id, title, score, max_score)
  values (v_quiz.class_id, v_uid, 'quiz', v_quiz.id, v_quiz.title, v_score, v_max)
  on conflict (quiz_id, student_id) do update
    set score = greatest(public.grades.score, excluded.score),
        max_score = excluded.max_score,
        title = excluded.title,
        graded_at = now();

  return jsonb_build_object('score', v_score, 'max_score', v_max);
end;
$$;

-- Izin eksekusi: hanya pengguna yang sudah login
revoke all on function public.join_class(text) from public, anon;
revoke all on function public.regenerate_class_code(uuid) from public, anon;
revoke all on function public.start_quiz(uuid) from public, anon;
revoke all on function public.submit_quiz(uuid, jsonb) from public, anon;
grant execute on function public.join_class(text) to authenticated;
grant execute on function public.regenerate_class_code(uuid) to authenticated;
grant execute on function public.start_quiz(uuid) to authenticated;
grant execute on function public.submit_quiz(uuid, jsonb) to authenticated;

-- Fungsi bantu di schema private: hanya untuk pengguna login (dipakai policy RLS)
revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;


-- ---------------------------------------------------------------------
-- 7. STORAGE: bucket, batas ukuran, tipe file, dan policy akses
--    Struktur path file:
--      avatars/{user_id}/nama-file
--      materials/{class_id}/nama-file
--      submissions/{class_id}/{student_id}/nama-file
--    Batas 50 MB mengikuti batas unggahan paket gratis Supabase.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152,
    array['image/jpeg', 'image/png', 'image/webp']),
  ('materials', 'materials', false, 52428800,
    array['application/pdf', 'video/mp4', 'video/webm',
          'image/jpeg', 'image/png', 'image/webp',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-powerpoint',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation']),
  ('submissions', 'submissions', false, 10485760,
    array['application/pdf', 'application/zip',
          'image/jpeg', 'image/png', 'image/webp', 'text/plain',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-powerpoint',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- avatars: bucket publik (foto profil); hanya pemilik yang boleh mengubah foldernya
drop policy if exists educlass_avatars_select on storage.objects;
create policy educlass_avatars_select on storage.objects for select to authenticated
  using (bucket_id = 'avatars');

drop policy if exists educlass_avatars_insert on storage.objects;
create policy educlass_avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists educlass_avatars_update on storage.objects;
create policy educlass_avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists educlass_avatars_delete on storage.objects;
create policy educlass_avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- materials: dosen pemilik kelas mengelola; anggota kelas hanya membaca
drop policy if exists educlass_materials_select on storage.objects;
create policy educlass_materials_select on storage.objects for select to authenticated
  using (bucket_id = 'materials'
         and private.can_view_class(private.try_uuid((storage.foldername(name))[1])));

drop policy if exists educlass_materials_insert on storage.objects;
create policy educlass_materials_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'materials'
              and private.owns_class(private.try_uuid((storage.foldername(name))[1])));

drop policy if exists educlass_materials_update on storage.objects;
create policy educlass_materials_update on storage.objects for update to authenticated
  using (bucket_id = 'materials'
         and private.owns_class(private.try_uuid((storage.foldername(name))[1])))
  with check (bucket_id = 'materials'
              and private.owns_class(private.try_uuid((storage.foldername(name))[1])));

drop policy if exists educlass_materials_delete on storage.objects;
create policy educlass_materials_delete on storage.objects for delete to authenticated
  using (bucket_id = 'materials'
         and private.owns_class(private.try_uuid((storage.foldername(name))[1])));

-- submissions: mahasiswa mengunggah ke foldernya sendiri; dosen kelas boleh membaca.
-- Mahasiswa tidak bisa menimpa/menghapus file (agar tugas yang sudah dinilai tetap utuh);
-- gunakan nama file unik saat mengunggah ulang.
drop policy if exists educlass_submissions_select on storage.objects;
create policy educlass_submissions_select on storage.objects for select to authenticated
  using (bucket_id = 'submissions'
         and (
           ((storage.foldername(name))[2] = (select auth.uid())::text
            and private.is_member(private.try_uuid((storage.foldername(name))[1])))
           or private.owns_class(private.try_uuid((storage.foldername(name))[1]))
         ));

drop policy if exists educlass_submissions_insert on storage.objects;
create policy educlass_submissions_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'submissions'
              and (storage.foldername(name))[2] = (select auth.uid())::text
              and private.is_member(private.try_uuid((storage.foldername(name))[1])));

drop policy if exists educlass_submissions_delete on storage.objects;
create policy educlass_submissions_delete on storage.objects for delete to authenticated
  using (bucket_id = 'submissions'
         and private.owns_class(private.try_uuid((storage.foldername(name))[1])));

-- Selesai. Jalankan verify.sql untuk memeriksa hasilnya.
