-- =====================================================================
-- EDUCLASS LMS  |  supabase/reset_dev.sql
--
-- !! HANYA UNTUK PENGEMBANGAN. SCRIPT INI MENGHAPUS SEMUA TABEL EDUCLASS
-- !! BESERTA SELURUH DATANYA (kelas, tugas, nilai, kuis, dst.).
-- !! Akun di Authentication dan file di Storage TIDAK ikut terhapus.
--
-- Pakai hanya jika ingin mengulang dari nol, lalu jalankan schema.sql lagi.
-- Jangan dijalankan setelah website dipakai mahasiswa sungguhan.
-- =====================================================================

drop trigger if exists on_auth_user_created on auth.users;

drop table if exists
  public.learning_progress, public.grades, public.discussion_replies, public.discussions,
  public.quiz_answers, public.quiz_attempts, public.quiz_answer_keys, public.quiz_options,
  public.quiz_questions, public.quizzes, public.assignment_submissions, public.assignments,
  public.announcements, public.materials, public.meeting_activities, public.meetings,
  public.class_members, public.classes, public.profiles
cascade;

drop function if exists public.handle_new_user();
drop function if exists public.join_class(text);
drop function if exists public.regenerate_class_code(uuid);
drop function if exists public.start_quiz(uuid);
drop function if exists public.submit_quiz(uuid, jsonb);

-- Policy Storage foto profil (tidak memakai fungsi private, jadi dihapus manual)
drop policy if exists educlass_avatars_select on storage.objects;
drop policy if exists educlass_avatars_insert on storage.objects;
drop policy if exists educlass_avatars_update on storage.objects;
drop policy if exists educlass_avatars_delete on storage.objects;

-- CASCADE ikut menghapus policy Storage materials/submissions yang memakai fungsi private
drop schema if exists private cascade;
