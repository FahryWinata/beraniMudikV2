# Arsitektur & Desain Sistem: BERANI MUDIK PROV SULTENG 2026

## 1. Arsitektur Aplikasi
Aplikasi dibangun menggunakan stack modern untuk menjamin performa, keamanan, dan skalabilitas.

- **Framework**: Next.js 15 (App Router) - Memberikan performa optimal dengan Server Components.
- **Styling**: Tailwind CSS - Untuk UI yang modern, responsif, dan konsensus desain yang konsisten.
- **State Management**: React Context / Hooks - Efisien untuk pengelolaan data pendaftaran dan session admin.
- **Validasi Data**: Zod + React Hook Form - Menjamin data yang masuk valid dan mengurangi error input.
- **UI Components**: Shadcn UI (Radix UI) - Komponen UI premium dan aksesibel.
- **Backend/Database**: Prisma + PostgreSQL (atau Supabase) - Untuk penyimpanan data ribuan pendaftar yang terstruktur.
- **Notifications**: WhatsApp API Gateway (e.g., Fonnte/Wablas) - Untuk pengiriman notifikasi otomatis.

## 2. Alur Sistem (System Flow)

### A. Alur Pendaftaran Masyarakat
1. **Landing Page**: Pengguna melihat informasi program, sisa kuota, dan jadwal.
2. **Cek Kuota**: Sistem menampilkan sisa kuota per kabupaten secara real-time.
3. **Pendaftaran**: Pengguna mengisi NIK, Nama, No. HP (WA), Kabupaten Tujuan, dan unggah syarat (Foto KTP/KK).
4. **Validasi**: Sistem mengecek validitas NIK (format) dan unikitas (satu NIK satu pendaftaran).
5. **Penentuan Status**:
   - Jika kuota tersedia: Status "Menunggu Verifikasi" (Masuk kuota utama).
   - Jika kuota penuh: Status "Cadangan" (Masuk antrian otomatis).
6. **Konfirmasi**: Pengguna menerima notifikasi WA bahwa pendaftaran berhasil diterima sistem.

### B. Alur Admin (Verifikasi & Pengelolaan)
1. **Login**: Admin masuk menggunakan kredensial aman.
2. **Dashboard**: Melihat grafik pendaftaran, sebaran kabupaten, dan total kuota.
3. **Verifikasi**: Admin memeriksa kelengkapan berkas pendaftar.
4. **Update Status**: 
   - Disetujui: Notifikasi WA "Pendaftaran Disetujui".
   - Ditolak: Notifikasi WA "Pendaftaran Ditolak" (dengan alasan).
5. **Export**: Admin mengunduh data dalam format Excel untuk manifes keberangkatan.
6. **Pengingat H-3**: Sistem mengirim pesan otomatis untuk konfirmasi keberangkatan.

## 3. Struktur Modul & Fitur
- **Modul Public**: Landing Page, FAQ, Tracking Status, Form Pendaftaran.
- **Modul Admin Dashboard**:
  - `Overview`: Ringkasan statistik (Charts).
  - `Registrants`: Tabel data pendaftar (Filter, Search, Verify).
  - `Quota Management`: Pengaturan batas pendaftar per kabupaten.
  - `Export/Reports`: Generator laporan Excel/PDF.
- **Modul Notifikasi**: Service untuk antrian pengiriman pesan WhatsApp.

## 4. Rekomendasi UX/UI
- **Mobile First**: Mengingat masyarakat umum mayoritas mengakses via smartphone.
- **Contrast & Readability**: Menggunakan font yang jelas (Inter/Outfit) dan kontras warna yang tinggi (Pemerintah/Profesional).
- **Steppers Form**: Membagi form panjang menjadi beberapa langkah agar tidak melelahkan.
- **Real-time Progress**: Menampilkan progress bar kuota untuk menciptakan urgensi (scarcity).

## 5. Security & Best Practices
- **Rate Limiting**: Mencegah spam pendaftaran dengan membatasi request per IP.
- **Sanitasi Input**: Mencegah SQL Injection dan XSS.
- **Encryption**: Data sensitif (NIK) harus terenkripsi jika disimpan di database.
- **Audit Log**: Mencatat setiap aktivitas admin (siapa memverifikasi siapa).
