-- =====================================================================
-- EDUCLASS LMS  |  supabase/make_lecturer.sql
--
-- Menjadikan sebuah akun sebagai DOSEN. Semua akun baru otomatis
-- 'mahasiswa'; peran dosen hanya bisa diberikan lewat SQL Editor ini
-- (pemilik proyek), tidak bisa dari browser.
--
-- Langkah:
--   1. Daftarkan akun dosen lewat halaman Registrasi (Tahap 5) atau
--      Supabase -> Authentication -> Users -> Add user.
--   2. Ganti email di bawah dengan email akun tersebut.
--   3. Tempel di SQL Editor -> Run.
--   4. Hasilnya harus 1 baris dengan role = dosen.
-- =====================================================================

update public.profiles
   set role = 'dosen'
 where id = (select id from auth.users where lower(email) = lower('GANTI_DENGAN_EMAIL_DOSEN@contoh.com'))
returning id, email, full_name, role;
