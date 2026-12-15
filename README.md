# Peminjaman Aula DLH Kabupaten Sragen

Aplikasi web untuk melihat jadwal dan mengajukan peminjaman ruang aula Dinas Lingkungan Hidup Kabupaten Sragen.

## Konfigurasi Environment

Buat `.env.local` berisi:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=...
ADMIN_PASSCODE=...
```

> Catatan: `ADMIN_PASSCODE` hanya dibaca di server (Route Handler). Jika masih menggunakan `NEXT_PUBLIC_ADMIN_PASSCODE`, segera ganti ke `ADMIN_PASSCODE`.

## Menjalankan Proyek

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Halaman admin berada di `/admin/settings`.
