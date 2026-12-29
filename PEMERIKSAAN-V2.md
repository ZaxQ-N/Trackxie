# Pemeriksaan Trackxie V2

Hasil berlaku pada build lokal Chrome dengan data sintetis, PGlite dan simulasi antarmuka Supabase. Belum ada pengujian di produksi, HP fisik, Google OAuth asli, email asli atau kanal Realtime asli. Lihat [panduan V2](./V2.md) untuk uji staging.

## Fungsi dan aksesibilitas

- R-02 PASS. Bahasa Indonesia dan label tindakan singkat.
- R-03 PASS. Beranda, aktivitas, statistik dan profil lolos pemeriksaan lebar halaman pada 360, 390, 768 dan 1440 piksel. Tombol, bidang isian, ringkasan filter dan pilihan pada empat halaman diuji minimal 44 piksel. Kotak centang memiliki label yang bisa ditekan.
- R-17 PASS. Buku baru kosong. Statistik hanya muncul setelah ada catatan relevan.
- R-18 PASS. Tanpa testimoni.
- R-23 PASS. Logo dari proyek identik dengan public/logo.png dan dist-v2/logo.png. GoPay dan BNI memakai gambar pilihan pengguna di folder proyek.
- R-24 PASS. Empat tujuan utama dengan tombol tambah di tengah. Navigasi bawah pada lebar hingga 980 piksel.
- R-25 PASS. Warna utama V1 tetap sama. Warna teks pada ikon menyesuaikan terang gelap warna pilihan pengguna. Label angka dan kategori mendampingi warna grafik.
- R-26 PASS lokal. Pengujian browser mencakup pencatatan, koreksi jenis transaksi, impor gambar, edit, hapus, urungkan, arsip, ekspor, pemulihan, privasi dan konflik.
- R-27 PASS. Status loading, kosong, gagal, ulangi, offline baca saja, perubahan versi lama dan bentrok memiliki jalur penanganan.
- R-28 PASS. Tidak ada FAQ.
- R-32 PASS. Dialog native, fokus, Escape dan kontrol grafik melalui tombol End diuji di Chrome.
- R-33 PASS. Perubahan dilakukan di berkas sumber, build terpisah dari V1.
- R-34 PASS. Tema jurnal V1.
- R-35 PASS lokal. Build Vite untuk perangkat dan online, 19 tes Node dan 13 tes browser lulus. Proyek tidak memiliki skrip lint atau typecheck.
- R-36 PASS. Tidak ada klaim waktu input atau akurasi OCR.
- R-37 PASS. Palet dan font DESIGN.md serta judul tebal dipertahankan.
- R-38 PASS. Mode lokal diberi label. Masuk, simpan di perangkat, dan sinkronisasi memiliki status terpisah.
- R-39 PASS. Judul dan label formulir terlihat, dialog diberi nama, navigasi memakai aria-current, interaksi mendukung reduced motion.
- R-40 PASS lokal. Build online melaporkan JS utama 92,94 kB gzip, CSS 6,19 kB, modul statistik 1,96 kB dan OCR 8,93 kB. Angka ini tidak mencakup font, gambar, model bahasa dan mesin OCR. Web Vitals belum diukur.

## Tujuan visual

- R-01 PASS. Emas untuk anggaran dan saldo, krem untuk catatan rinci.
- R-04 PASS. Ikon tanpa emoji, dilengkapi nama atau teks aksesibel.
- R-06 PASS. Playfair untuk judul, Inter untuk angka, JetBrains Mono untuk tanggal dan informasi pendukung.
- R-07 PASS. Latar polos memisahkan area aplikasi dari isi.
- R-08 PASS. Panah menandai transfer.
- R-09 PASS. Warna persik dan tanda tambah membedakan pemasukan.
- R-10 PASS. Tanpa efek kaca.
- R-12 PASS. Bayangan ringan hanya untuk umpan balik dan skeleton.
- R-13 PASS. Tanpa efek cahaya dekoratif.
- R-14 PASS. Dua panel utama memiliki fungsi berbeda. Riwayat menyediakan pencarian dan filter. Statistik menempatkan angka di pita emas, grafik dan kategori berdampingan di desktop. Profil memisahkan daftar dompet dan kategori.
- R-19 PASS. Tombol mengecil saat kursor berada di atasnya dan saat ditekan. Ikon dan sorotan memandu perpindahan fokus. Grafik terisi bertahap. Uji Chrome memeriksa hover, tekan, rotasi tombol tambah, pergantian panel dan pengurangan gerak. Bar pengeluaran tetap dimulai dari kiri.
- R-22 PASS. Logo asli, tanpa ilustrasi pengisi.

## Karakter

- PASS. ENERGY 2, RHYTHM 2, MOTION 2.
- PASS. Panel kontras disertai gerakan singkat.
- PASS. Fokus per halaman adalah total saldo, pencarian, pengeluaran dan pengelolaan akun.
- PASS. Jarak 16 piksel dan garis tipis memisahkan kelompok.
- PASS. Persik menandai penerimaan uang.
- PASS. Judul jurnal dan baris bertanggal berulang.
- PASS. Audit V1 dan pembacaan DESIGN.md mendahului implementasi.

## Kualitas

- C-1 PASS. Hierarki ditentukan oleh frekuensi tindakan dan pemisahan angka dari keterangan.
- C-2 PASS lokal. Kontrol terhubung ke alur nyata. Layanan eksternal membutuhkan verifikasi staging.
- C-3 PASS. Lima catatan terbaru di beranda, sisanya melalui Aktivitas.
- C-4 PASS untuk kondisi uji lokal. Pemeriksaan mencakup keadaan kosong, berisi, offline, pengurangan gerak dan pemulihan setelah konflik.
- C-5 PASS. Contoh transaksi dan gambar berada di pengujian, terpisah dari paket aplikasi.
- R-05 PASS. Dasbor dan daftar transaksi mengikuti pola V1.
- R-11 PASS. Panel beradius 16 piksel, kontrol 8 piksel, daftar bertepi rata.
- R-15 PASS. Label menyebut tindakan dan objek.
- R-16 PASS. Tanpa kalimat pemasaran.
- R-20 PASS. Motif jurnal dari V1 masih terlihat di layar kecil.
- R-21 PASS. Latar hijau mengikuti identitas proyek.
- R-29 PASS. Hijau, emas, krem dan persik. Warna khusus untuk status, kategori dan dompet.
- R-30 PASS. Tampilan berasal dari proyek pengguna.
- R-31 PASS. Alasan keputusan utama tercatat di bagian tujuan visual.

## Bukti pengujian

- [Tes pinjaman](./tests/loans.test.js) memeriksa saldo, laporan, anggaran lintas hari, cicilan, status dan pemulihan. Migrasi 003 diuji di PGlite termasuk kepemilikan, kelebihan pembayaran dan penolakan relasi yang putus.
- [Tes bukti pembayaran](./tests/receipts.test.js) menggunakan teks sintetis dari beberapa format. Chrome memindai gambar sintetis BNI, GoPay dan bukti tanpa merek serta menolak gambar transaksi gagal.

- Dalam 126 contoh percakapan buatan, kategori yang sesuai meningkat dari 70 menjadi 126 setelah perbaikan. Tes tambahan memeriksa singkatan, typo, tanggal, dompet dan nominal. Di Chrome, `kmrn ngopiii 12,5k pke gpy` memilih Makanan, Rp12.500 dan GoPay. `beli 2 kopi 20kk` ditolak agar angka 2 tidak terbaca sebagai harga.
- [Tes Catat cepat](./tests/quick.test.js) membandingkan [kamus aplikasi](./src/kamus.js) dengan [dokumen acuan](./Kamus-Pengeluaran-Indonesia-Trackxie.html). Semua 2.774 istilah dengan nominal 15k mempertahankan memo, nominal dan dompet utama serta mendapat kategori usulan. Semua 60 contoh, termasuk yang perlu ditinjau, sesuai label acuan. Angka dalam dokumen HTML merekam kondisi sebelum integrasi. Tes ini mengukur cakupan daftar acuan, bukan akurasi pada catatan pengguna.

- Pilihan GoPay dan BNI diuji di Chrome ukuran 390 piksel. Ikon kedua dompet masih termuat setelah muat ulang offline. Nama khusus dipertahankan saat mengganti logo. Catat cepat memilih BNI dan transaksi menggunakan ikonnya.

- [Tes perhitungan](./tests/finance.test.js) mencakup contoh Catat cepat dengan posisi dompet dan jumlah barang yang berbeda, ambiguitas, saldo, biaya, dana cadangan, kalender, statistik, filter dan berkas cadangan. Dua tes asli di src/ledger.test.js tetap lulus.
- [Tes database](./tests/migration.test.js) menjalankan V1, upgrade, rollback aman dan upgrade ulang, operasi berulang, penolakan tabel yang tidak didukung, isolasi dua pemilik termasuk akses berdasarkan UUID, serta penolakan rollback sesudah ada data V2.
- [Tes browser](./e2e/trackxie.spec.js) menggunakan Chrome dan kebijakan konten dari public/_headers. Dua belas transaksi lama ditampilkan bertahap. Impor membaca Rp12.500 dan 17 Desember 2025 dari gambar sintetis. Muat ulang offline mempertahankan saldo dan membuka statistik.
- [Tes sinkronisasi](./e2e/cloud.spec.js) memakai dua konteks browser, sesi uji dan RPC yang diarahkan ke PostgreSQL lokal. Operasi yang kehilangan balasan dikirim ulang dengan ID sama. Pilihan versi saat konflik diuji dua arah. Penyimpanan tanpa konfirmasi menjaga saldo lama. Pemulihan ditolak saat versi berubah. Perubahan lama di IndexedDB tetap bisa diproses sebelum logout. Logout membersihkan buku yang sudah tersinkron.
- Tangkapan layar uji tersimpan di .superpowers/e2e/trackxie-layout-*/. Setiap putaran Playwright mengganti keluaran uji sebelumnya.
