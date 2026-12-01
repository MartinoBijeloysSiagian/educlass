-- =====================================================================
-- EDUCLASS LMS  |  supabase/dev_remove_sample_data.sql
--
-- Menghapus kelas contoh dari dev_sample_data.sql beserta SEMUA isinya
-- (pertemuan, materi, tugas, kuis, nilai, diskusi, anggota).
-- Hanya menghapus kelas bernama 'Blended Learning (Contoh)'.
-- =====================================================================
delete from public.classes
 where name = 'Blended Learning (Contoh)'
returning id, name;
