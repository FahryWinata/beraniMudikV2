PRODUCT REQUIREMENTS DOCUMENT (PRD)
Penyempurnaan Sistem BERANI MUDIK Dishub Prov. Sulteng 2026

Dokumen Versi: 1.0
Tanggal: 2 November 2026
Status: Siap Implementasi
Target Rilis: Siklus Mudik Gratis 2026

1. Latar Belakang & Tujuan

Berdasarkan hasil evaluasi operasional penggunaan aplikasi sebelumnya, ditemukan beberapa kendala lapangan yang perlu disempurnakan:

Kendala Alokasi Kuota Offline: Warga daerah yang mendaftar langsung (walk-in/offline) ke kantor Dishub kabupaten/kota tidak kebagian kuota karena kuota online publik langsung habis diserbu pendaftar online. Admin daerah membutuhkan mekanisme untuk mengunci/memesan kuota khusus di awal agar dapat diinput secara manual.
Data Penumpang Tidak Muncul Saat Tarik Manifest: Ditemukan kondisi di mana kuota bus terhitung penuh, namun saat admin mengunduh manifest/tarik data, nama penumpang tidak muncul lengkap akibat data anomaly (orphan booking segments & mismatch status pendaftar).
Kebutuhan Arsip Berkas Lengkap: Admin membutuhkan fitur sekali klik untuk menarik seluruh data rekap penumpang beserta berkas foto fisik (KTP & KK) dalam format arsip terstruktur (.ZIP) untuk verifikasi lapangan & audit Dishub.
Pembagian Peran & Wewenang (RBAC): Diperlukan pembagian akun yang tegas, terutama penambahan peran khusus Dukcapil yang bertugas memverifikasi validitas NIK dan dokumen kependudukan secara terfokus.
Klarifikasi Stack Keamanan: Menegaskan bahwa arsitektur sistem 100% menggunakan Next.js + React + TypeScript + Prisma + PostgreSQL (Bebas dari PHP), sehingga kebal dari celah keamanan PHP.
2. Analisis Masalah & Solusi Teknis
+--------------------------------------------------------------------------------------------------+
|                                ARSITEKTUR SOLUSI UTAMA                                           |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|   1. KUOTA KHUSUS & INPUT MANUAL                                                                 |
|   [Total Kuota Rute: 100]                                                                        |
|         │                                                                                        |
|         ├───> [Admin Daerah "Kunci Kuota": 50] ───> [Kuota Publik Sisa: 50] (Rebutan Online)   |
|         │           │                                                                            |
|         │           └───> [Pool Kuota Offline Admin]                                             |
|         │                       │                                                                |
|         │                       └───> [Form Input Pendaftar Manual] (Langsung Approved)          |
|                                                                                                  |
|   2. FIX DATA HILANG / ANOMALI MANIFEST                                                          |
|   Audit `BookingSegment` + Sinkronisasi Relasi Rute:                                             |
|   - Auto-repair orphan registrant (Pendaftar punya busId tapi belum punya segment)              |
|   - Filter manifest fleksibel (Approved, Menunggu Verifikasi, Semua Status)                      |
|                                                                                                  |
|   3. BUNDLE EXPORT EXCEL + FOTO (ZIP)                                                            |
|   [Tombol Export Lengkap] ───> [Excel Manifest] + [/KTP/NIK_Nama.jpg] + [/KK/NoKK_Nama.jpg]     |
|                                                                                                  |
|   4. ROLE-BASED ACCESS CONTROL (RBAC)                                                            |
|   ├── SUPER_ADMIN (Dishub Provinsi Sulteng) -> Full control master data, event, fleet, rekap     |
|   ├── ADMIN_DAERAH (Dishub Kab/Kota)        -> Alokasi kuota lokal, input manual offline         |
|   └── VERIFICATOR_DUKCAPIL (Dinas Dukcapil) -> Antarmuka khusus verifikasi NIK, KTP & KK        |
+--------------------------------------------------------------------------------------------------+
3. Spesifikasi Fitur Detail
Fitur 1: Alokasi Kuota Khusus Admin Daerah & Form Input Manual
Kebutuhan Bisnis: Admin daerah (misal admin Tolitoli/Banggai) dapat mengambil sejumlah kuota dari kuota siap pakai (ready quota).
Mekanisme Logika:
Misalnya kuota global suatu rute berjumlah 100 kursi.
Admin daerah melakukan aksi: "Ambil Alokasi Khusus: 40 kursi".
Secara real-time dan transaksional (prisma.$transaction), kuota publik/online langsung terpotong menjadi 60 kursi (sehingga masyarakat umum online hanya bisa memperebutkan 60 kursi).
Admin daerah mendapatkan slot 40 kursi tersimpan di kolom quotaReserved.
Admin daerah memiliki tombol "Input Pendaftaran Offline" di dashboard mereka. Setiap kali admin menginput 1 warga manual:
quotaUsedManual bertambah 1.
Sisa alokasi admin berkurang 1.
Status pendaftar langsung dapat di-set Approved (karena warga sudah verifikasi tatap muka di kantor).
Perubahan Database Schema (prisma/schema.prisma):
Model Route:
quotaReserved: Int @default(0) (Kuota yang dikunci admin daerah).
quotaUsedManual: Int @default(0) (Jumlah kursi yang sudah dipakai input manual).
Model Registrant:
registrationSource: String @default("ONLINE") ("ONLINE" | "OFFLINE_ADMIN").
inputByAdmin: String? (Username admin yang menginput).
Fitur 2: Perbaikan & Pencegahan Data Hilang pada Manifest
Akar Masalah:
Penarikan manifest di RouteManager.tsx dan getRouteRegistrants hanya mengandalkan tabel relasi perantara bookingSegment (where: { routeId }).
Bila terjadi proses pendaftaran di mana data penumpang tersimpan tapi pembuatan bookingSegment gagal/terputus, penumpang tersebut memiliki busId dan memakan kapasitas kursi, tetapi hilang / tidak muncul saat ditarik ke Excel/PDF.
Solusi & Rekayasa Logika:
Dual-Strategy Query pada Manifest: Query manifest diubah agar menarik penumpang dari 2 jalur:
Melalui relasi aktif BookingSegment yang terhubung ke routeId.
Fallback query: Semua registrant yang memiliki busId === route.busId ATAU rute tujuan yang cocok dengan nama tujuan rute.
Automated Quota & Segment Integrity Sync:
Eksekusi fungsi syncRouteQuota() sebelum generate manifest untuk menjamin tidak ada penumpang "hantu" atau penumpang yang tercecer.
Pilihan Filter Status Manifest:
Admin dapat memilih menarik:
Hanya yang Disetujui (Approved Manifest) untuk sopir/petugas lapangan.
Semua Pendaftar (Termasuk Pending & Cadangan) untuk rekapitulasi data total.
Fitur 3: Bundle Export Data Rekapitulasi + Berkas Foto (ZIP)
Kebutuhan Bisnis: Memudahkan pencetakan fisik dan arsip verifikasi berkas KTP & KK pendaftar tanpa harus membuka data satu per satu.
Mekanisme Fitur:
Menyediakan endpoint Server Action / Route Handler: /api/admin/export-bundle.
Format output: File .zip bernama REKAP_MUDIK_SULTENG_2026_[TANGGAL].zip.
Struktur isi file ZIP:
REKAP_MUDIK_SULTENG_2026/
├── Manifest_Lengkap_Pemudik_2026.xlsx
├── DOKUMEN_KTP/
│   ├── 720101XXXXXXXX01_NamaPendaftar_KTP.jpg
│   └── 720101XXXXXXXX02_NamaPendaftar_KTP.jpg
└── DOKUMEN_KK/
    └── 720101XXXXXXXX00_NamaKepalaKeluarga_KK.jpg
Menggunakan library streaming ZIP (archiver / jszip) agar tidak membebani memori server saat menangani ribuan foto.
Fitur 4: Role-Based Access Control (RBAC) & Portal Verifikator Dukcapil
Daftar Role Sistem:
SUPER_ADMIN (Dishub Provinsi):
Akses menyeluruh ke semua menu: Dashboard, Kelola Event, Kelola Rute & Armada, Pengaturan Kuota Global, Data Pemudik, Verifikasi, Pengaturan Sistem, dan Ekspor Rekap Provinsi.
ADMIN_DAERAH (Dishub Kabupaten/Kota):
Akses terbatas pada wilayahnya (misal: Tolitoli, Banggai, Buol, Morowali, Poso, dll.).
Berhak mengunci kuota alokasi khusus (quotaReserved) untuk daerahnya.
Form pendaftaran manual offline untuk melayani warga setempat.
Hanya bisa mengunduh data dan manifest untuk rute keberangkatan/tujuan kabupatennya.
VERIFICATOR_DUKCAPIL (Dinas Kependudukan & Pencatatan Sipil):
Antarmuka khusus: Portal Verifikasi Kependudukan.
Fitur fokus:
List antrian pendaftar yang berstatus Pending.
Preview instan foto KTP & KK berdampingan dengan data teks inputan pendaftar (Nama, NIK, No KK, Tanggal Lahir).
Tombol cepat 1-klik: [Valid / Cocok] atau [Tolak / NIK Tidak Sesuai] disertai pilihan alasan penolakan cepat (quick reason).
Dibatasi: Tidak dapat mengubah kuota, tidak dapat mengedit bus/armada.
4. Rencana Implementasi Bertahap
Tahap	Modul / Pekerjaan	Target Output
Fase 1	Skema DB & RBAC Core	Update model Route, Registrant, refactor src/actions/auth.ts, dan implementasi sesi login berdasar role.
Fase 2	Alokasi Kuota Khusus & Form Input Manual	UI & Server Action untuk Admin Daerah mengunci kuota dan form pendaftaran offline.
Fase 3	Fix Query Manifest & Anti Data Hilang	Pembaruan logic query manifest di RouteManager.tsx dan src/actions/route.ts dengan perlindungan fallback.
Fase 4	Fitur Export Bundle ZIP (Excel + Foto)	API endpoint bundling Excel + file dokumen foto KTP/KK ke arsip ZIP.
Fase 5	Portal Khusus Verifikator Dukcapil	Halaman dan antarmuka terfokus verifikasi NIK/KTP/KK untuk petugas Dukcapil.
5. Keputusan Teknis & Catatan Penting
Database Engine: Tetap PostgreSQL di port 5432.
Keamanan: Bebas PHP, 100% TypeScript Server Components.
Validasi Data Dukcapil: Audit log verifikasi mencatat username verifikator dan timestamp verifikasi pada setiap record pendaftar.