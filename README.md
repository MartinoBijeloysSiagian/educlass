# EDUCLASS LMS

LMS mini-course Blended Learning: React + Vite + Bootstrap 5 + Supabase, di-hosting di Netlify.

Status: **Tahap 3** (konfigurasi). Login, kelas, dan fitur lain dibuat pada tahap berikutnya.

## Menjalankan di komputer

Butuh Node.js 22.12 atau lebih baru.

1. Buka folder `educlass` di VS Code, lalu buka Terminal.
2. `npm install`
3. Salin `.env.example` menjadi `.env`, isi Project URL dan publishable key.
4. `npm run dev`, buka http://localhost:5173
5. Buka menu **Cek koneksi**. Setelah mengubah `.env`, hentikan server (Ctrl+C) dan jalankan lagi.

## Mengunggah ke GitHub

Buat repository kosong bernama `educlass` (tanpa README), lalu:

```bash
git init
git add .
git commit -m "Tahap 3: konfigurasi proyek"
git branch -M main
git remote add origin https://github.com/USERNAME/educlass.git
git push -u origin main
```

Ganti `USERNAME`. Jika Git meminta identitas:

```bash
git config --global user.name "Nama Anda"
git config --global user.email "email@anda.com"
```

File `.env` tidak ikut terunggah karena tercantum di `.gitignore`.
