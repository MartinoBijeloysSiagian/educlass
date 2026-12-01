-- =====================================================================
-- EDUCLASS LMS  |  supabase/dev_sample_data.sql   (HANYA UNTUK PENGUJIAN)
--
-- Membuat SATU kelas contoh beserta isinya supaya dashboard Tahap 6 bisa
-- diuji sebelum fitur "buat kelas" selesai (Tahap 7):
--   kelas, 4 pertemuan, aktivitas (3 jenis label), materi, pengumuman,
--   3 tugas, 1 kuis, 1 pengumpulan tugas + nilai, 1 percobaan kuis + nilai,
--   progres belajar, 1 diskusi.
--
-- Prasyarat: schema.sql sudah dijalankan, dan kedua akun di bawah sudah ada
-- (dosen sudah diubah lewat make_lecturer.sql).
-- Cara pakai: ganti dua email di bawah bila berbeda -> tempel di SQL Editor
-- -> Run. Aman dijalankan ulang (tidak membuat data ganda).
-- Menghapus data contoh: jalankan dev_remove_sample_data.sql.
-- =====================================================================
do $$
declare
  v_lecturer_email constant text := 'tinosiagian24@gmail.com';
  v_student_email  constant text := 'martinobijeloyssiagian@gmail.com';

  v_lecturer uuid;
  v_student  uuid;
  v_class    uuid;
  v_code     text;
  v_m1 uuid;  v_m2 uuid;
  v_mat1 uuid;
  v_act1 uuid;
  v_a1 uuid;  v_a2 uuid;  v_a3 uuid;
  v_quiz uuid; v_q1 uuid; v_q2 uuid;
  v_o1a uuid; v_o1b uuid; v_o2a uuid; v_o2b uuid;
  v_attempt uuid;
  v_disc uuid;
begin
  select id into v_lecturer from public.profiles
   where lower(email) = lower(v_lecturer_email) and role = 'dosen';
  if v_lecturer is null then
    raise exception 'Akun dosen % tidak ditemukan atau belum berperan dosen. Jalankan make_lecturer.sql dulu.', v_lecturer_email;
  end if;

  select id into v_student from public.profiles
   where lower(email) = lower(v_student_email) and role = 'mahasiswa';
  if v_student is null then
    raise exception 'Akun mahasiswa % tidak ditemukan (atau berperan dosen).', v_student_email;
  end if;

  if exists (select 1 from public.classes
              where lecturer_id = v_lecturer and name = 'Blended Learning (Contoh)') then
    raise notice 'Data contoh sudah ada. Tidak ada yang ditambahkan.';
    return;
  end if;

  -- Kelas dan anggota
  insert into public.classes (lecturer_id, name, description, semester)
  values (v_lecturer, 'Blended Learning (Contoh)',
          'Kelas contoh untuk menguji dashboard.', '2026/1')
  returning id, join_code into v_class, v_code;

  insert into public.class_members (class_id, student_id) values (v_class, v_student);

  -- Pertemuan
  insert into public.meetings (class_id, meeting_number, title, learning_objectives, scheduled_at)
  values (v_class, 1, 'Pengantar Blended Learning',
          'Mahasiswa memahami konsep dan komponen blended learning.', now() + interval '1 day')
  returning id into v_m1;

  insert into public.meetings (class_id, meeting_number, title, learning_objectives, scheduled_at)
  values (v_class, 2, 'Model dan Strategi Pembelajaran',
          'Mahasiswa dapat membedakan model blended learning.', now() + interval '8 days')
  returning id into v_m2;

  insert into public.meetings (class_id, meeting_number, title, scheduled_at) values
    (v_class, 3, 'Perancangan Mini-course', now() + interval '15 days'),
    (v_class, 4, 'Presentasi dan Evaluasi',  now() + interval '22 days');

  -- Aktivitas dengan label Online Synchronous / Asynchronous / Face-to-Face
  insert into public.meeting_activities (meeting_id, mode, title, description, starts_at, duration_minutes, sort_order)
  values (v_m1, 'synchronous', 'Kuliah daring via video conference',
          'Pembukaan dan penjelasan konsep.', now() + interval '1 day', 90, 1);

  insert into public.meeting_activities (meeting_id, mode, title, description, starts_at, sort_order)
  values (v_m1, 'asynchronous', 'Membaca modul dan menonton video',
          'Dikerjakan mandiri sebelum pertemuan berikutnya.', now() + interval '2 days', 2)
  returning id into v_act1;

  insert into public.meeting_activities (meeting_id, mode, title, description, starts_at, duration_minutes, location, sort_order)
  values (v_m2, 'face_to_face', 'Diskusi dan praktik di kelas',
          'Studi kasus berkelompok.', now() + interval '8 days', 100, 'Ruang A.101', 1);

  -- Materi dan pengumuman
  insert into public.materials (class_id, meeting_id, title, kind, external_url, created_by)
  values (v_class, v_m1, 'Modul 1: Konsep Blended Learning', 'link', 'https://example.com/modul-1', v_lecturer)
  returning id into v_mat1;

  insert into public.materials (class_id, meeting_id, title, kind, external_url, created_by)
  values (v_class, v_m1, 'Video pengantar (contoh)', 'video', 'https://example.com/video-pengantar', v_lecturer);

  insert into public.announcements (class_id, author_id, title, body)
  values (v_class, v_lecturer, 'Selamat datang di kelas',
          'Silakan baca modul 1 sebelum pertemuan pertama. Kode kelas: ' || v_code);

  -- Tugas: satu sudah dikumpulkan dan dinilai, dua belum dikerjakan
  insert into public.assignments (class_id, meeting_id, title, description, due_at, created_by)
  values (v_class, v_m1, 'Tugas 0: Perkenalan', 'Perkenalkan diri Anda.', now() - interval '5 days', v_lecturer)
  returning id into v_a3;

  insert into public.assignments (class_id, meeting_id, title, description, due_at, created_by)
  values (v_class, v_m1, 'Tugas 1: Ringkasan Modul 1', 'Ringkas modul 1 dalam satu halaman.', now() + interval '3 days', v_lecturer)
  returning id into v_a1;

  insert into public.assignments (class_id, meeting_id, title, description, due_at, allow_late, created_by)
  values (v_class, v_m2, 'Tugas 2: Refleksi', 'Tulis refleksi pembelajaran.', now() - interval '1 day', true, v_lecturer)
  returning id into v_a2;

  insert into public.assignment_submissions (assignment_id, student_id, content)
  values (v_a3, v_student, 'Halo, saya mahasiswa kelas ini.');

  insert into public.grades (class_id, student_id, kind, assignment_id, title, score, max_score, feedback, graded_by)
  values (v_class, v_student, 'assignment', v_a3, 'Tugas 0: Perkenalan', 85, 100, 'Bagus.', v_lecturer);

  -- Kuis (2 soal, nilai maksimum 5) dan satu percobaan: soal 2 benar saja = 3 dari 5
  insert into public.quizzes (class_id, meeting_id, title, duration_minutes, is_published, max_attempts, created_by)
  values (v_class, v_m1, 'Kuis 1: Konsep Dasar', 10, true, 2, v_lecturer)
  returning id into v_quiz;

  insert into public.quiz_questions (quiz_id, body, points, sort_order)
  values (v_quiz, 'Blended learning memadukan...', 2, 1) returning id into v_q1;
  insert into public.quiz_questions (quiz_id, body, points, sort_order)
  values (v_quiz, 'Contoh aktivitas asynchronous adalah...', 3, 2) returning id into v_q2;

  insert into public.quiz_options (question_id, body, sort_order) values (v_q1, 'Belajar daring dan tatap muka', 1) returning id into v_o1a;
  insert into public.quiz_options (question_id, body, sort_order) values (v_q1, 'Hanya belajar mandiri', 2) returning id into v_o1b;
  insert into public.quiz_options (question_id, body, sort_order) values (v_q2, 'Rapat video bersama', 1) returning id into v_o2a;
  insert into public.quiz_options (question_id, body, sort_order) values (v_q2, 'Membaca modul secara mandiri', 2) returning id into v_o2b;

  insert into public.quiz_answer_keys (question_id, correct_option_id) values (v_q1, v_o1a), (v_q2, v_o2b);

  insert into public.quiz_attempts (quiz_id, student_id, status, submitted_at, score, max_score)
  values (v_quiz, v_student, 'submitted', now(), 3, 5)
  returning id into v_attempt;

  insert into public.quiz_answers (attempt_id, question_id, selected_option_id, is_correct) values
    (v_attempt, v_q1, v_o1b, false),
    (v_attempt, v_q2, v_o2b, true);

  insert into public.grades (class_id, student_id, kind, quiz_id, title, score, max_score, graded_by)
  values (v_class, v_student, 'quiz', v_quiz, 'Kuis 1: Konsep Dasar', 3, 5, v_lecturer);

  -- Progres belajar: 1 materi dan 1 aktivitas selesai
  insert into public.learning_progress (student_id, class_id, material_id) values (v_student, v_class, v_mat1);
  insert into public.learning_progress (student_id, class_id, activity_id) values (v_student, v_class, v_act1);

  -- Forum diskusi
  insert into public.discussions (class_id, meeting_id, author_id, title, body)
  values (v_class, v_m1, v_lecturer, 'Apa manfaat blended learning?', 'Tuliskan pendapat Anda.')
  returning id into v_disc;

  insert into public.discussion_replies (discussion_id, author_id, body)
  values (v_disc, v_student, 'Belajar bisa lebih fleksibel.');

  raise notice 'Data contoh dibuat. Kode kelas: %', v_code;
end $$;
