# Panduan teknis Trackxie V2.1

[Kembali ke fitur dan cara pakai Trackxie](./README.md)

**Sudah memakai Trackxie?** Gunakan urutan migrasi di bawah sesuai versi database. Lihat [panduan upgrade, pengujian, dan rollback](./V2.md) untuk rilis V2.1.

Catatan uang saku untuk Windows, Android, dan iOS. Website memakai Vite, Supabase untuk akun dan data, serta Tesseract.js untuk membaca gambar di perangkat pengguna. Panduan ini memakai Netlify Drop supaya kamu bisa menerbitkan situs tanpa membuat repositori atau mengelola server.

## 1. Coba dulu di komputer

Pasang Node.js LTS, lalu buka PowerShell di folder proyek. Jalankan `npm.cmd ci` saat pertama kali menyiapkan proyek.

```powershell
npm.cmd ci
npm.cmd run dev -- --mode device
```

Buka alamat yang tercetak di terminal, biasanya [localhost port 5173](http://localhost:5173/). Biarkan terminal menyala. Tekan Ctrl+C untuk berhenti. Jangan membuka index.html dengan klik ganda.

**Mode lokal untuk mencoba.** Perintah dengan `--mode device` mengabaikan koneksi Supabase. IndexedDB menyimpan data pada alamat dan port tersebut. Siapa pun yang memakai profil browser yang sama bisa membacanya. Hapus data situs dan catatan ikut hilang. Gunakan angka uji sampai akun online aktif. Data lokal tetap terpisah dan tidak diunggah otomatis. Untuk mengaksesnya kembali, jalankan mode lokal pada alamat dan port semula.

## 2. Siapkan backend Supabase

Jalankan skrip di **SQL Editor** sesuai kondisi database. Jalankan setiap skrip satu kali.

| Kondisi database | Urutan skrip |
| --- | --- |
| Proyek baru | [supabase.sql](./supabase.sql), [002_trackxie.sql](./migrations/002_trackxie.sql), lalu [003_loans.sql](./migrations/003_loans.sql) |
| V1 | [002_trackxie.sql](./migrations/002_trackxie.sql), lalu [003_loans.sql](./migrations/003_loans.sql) |
| V2.0 dengan migrasi 002 | [003_loans.sql](./migrations/003_loans.sql) |
| V2.1 dengan migrasi 003 | Sudah siap |

Cadangkan database lama dan uji migrasi pada salinannya sebelum menjalankan di produksi. Periksa hasil migrasi sebelum menerbitkan build V2.1. Tutup tab lama dan muat ulang aplikasi di setiap perangkat sebelum mencatat pinjaman.

1. Masuk ke [Supabase Dashboard](https://supabase.com/dashboard), pilih **New project**, pilih organisasi, isi nama Trackxie dan buat kata sandi database yang kuat. Simpan di pengelola kata sandi. Pilih wilayah dekat pengguna, misalnya Singapore jika tersedia. Periksa biaya paket sebelum mengaktifkan layanan berbayar.
2. Setelah proyek siap, buka **SQL Editor**, pilih **New query**, salin seluruh [supabase.sql](./supabase.sql) dan pilih **Run** satu kali pada proyek baru. Skrip membuat tabel, izin pemilik, validasi dan publikasi Realtime. Jika ada kesalahan, berhenti dan baca pesannya. Jangan menghapus tabel yang sudah berisi data.
3. Di proyek baru, lanjutkan dengan [migrasi V2](./migrations/002_trackxie.sql) lalu [migrasi utang V2.1](./migrations/003_loans.sql), masing-masing satu kali. Pastikan tabel `public.entries`, `public.wallets` dan `public.books` ada dan RLS aktif. Pastikan Data API aktif untuk skema public. Pengguna dikelola Supabase di **Authentication**. Gambar bukti tidak disimpan di Supabase Storage.
4. Dari **Connect** atau **Settings / API Keys**, salin Project URL dan **Publishable key**. Buka `.env.local` di folder Trackxie. File kosong sudah disiapkan. Jika file tidak ada pada komputer lain, salin `.env.example` dengan nama `.env.local`.
5. Ganti dua contoh pertama dengan nilai asli. Biarkan Google nonaktif sampai langkah 6.

```dotenv
VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_GANTI_DENGAN_NILAI_ASLI
VITE_GOOGLE_LOGIN=false
```

**Semua variabel VITE_ dapat dibaca pengunjung.** Jangan pernah memasukkan kata sandi, service_role, sb_secret, token pribadi, SMTP password atau Google Client Secret ke file ini. Jangan kirim rahasia lewat chat. [Panduan kunci Supabase](https://supabase.com/docs/guides/api/api-keys) menjelaskan perbedaannya.

[Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) membatasi akses pengguna biasa ke baris miliknya. Admin proyek tetap memiliki akses. Batasi anggota tim. Jangan mematikan RLS untuk mengatasi masalah login. [Realtime](https://supabase.com/docs/guides/realtime/postgres-changes) memicu pengambilan ulang catatan. Aplikasi memeriksa versi saat kembali ke tab dan setiap menit selama halaman aktif. Saat Realtime terputus, aplikasi aktif memeriksa versi setiap 15 detik selama perangkat online. Jika akses tertahan, tutup tab Trackxie lain yang sudah selesai menyimpan lalu tekan **Coba lagi**.

## 3. Aktifkan akun lewat email

1. Aktifkan penyedia **Email** dan pendaftaran pengguna baru di Authentication. Gunakan template bawaan untuk konfirmasi dan [Magic Link](https://supabase.com/docs/guides/auth/auth-email-passwordless). Pengguna mendaftar atau masuk melalui tautan di email tanpa kata sandi.
2. Di **Authentication / URL Configuration**, untuk tes awal isi Site URL dengan `http://localhost:5173/` dan tambahkan alamat yang sama ke Redirect URLs. Sesuaikan dengan alamat dari terminal jika port berbeda. Tambahkan juga `http://localhost:4180/` jika memakai pratinjau di komputer ini.
3. Hentikan dan jalankan ulang `npm.cmd run dev` setelah mengubah konfigurasi. Buka alamatnya. Halaman masuk harus muncul. Gunakan alamat email anggota tim proyek untuk percobaan pertama. Buka tautan email di browser perangkat yang ingin dipakai.
4. **Sebelum dibuka ke pengguna umum**, hubungkan [SMTP khusus](https://supabase.com/docs/guides/auth/auth-smtp). Pengirim bawaan Supabase membatasi tujuan ke anggota tim. Gunakan penyedia email transaksional, verifikasi domain pengirim sesuai petunjuk penyedia, lalu isi nama dan alamat pengirim, host, port, username dan password di pengaturan SMTP Supabase. Uji dengan alamat di luar tim. Periksa juga kuota dan pembatasan pengiriman.

## 4. Terbitkan website

Jalankan dari folder Trackxie setelah langkah 2 dan 3.

```powershell
npm.cmd test
npm.cmd run test:e2e
npm.cmd run build:online -- --outDir dist-pwa
```

Lanjut hanya bila semua perintah berhasil. Tes browser memakai Chrome dengan Supabase simulasi dan database sementara. Build menolak konfigurasi kosong. Pemeriksaan format kunci tidak memastikan kunci aktif.

1. Masuk ke [Netlify Drop](https://app.netlify.com/drop) dan seret **hanya folder dist-pwa**. Simpan cadangan transaksi di lokasi privat. Jangan unggah seluruh proyek, file .env atau node_modules. Tidak perlu mengatur variabel di Netlify untuk cara ini karena nilainya sudah masuk saat build.
2. Salin alamat HTTPS hasil deploy. Jika ingin mengganti nama situs, lakukan sekarang sebelum mengatur login.
3. Di Supabase **Authentication / URL Configuration**, ubah Site URL menjadi alamat HTTPS situs dengan garis miring terakhir. Tambahkan alamat yang sama ke Redirect URLs, misalnya `https://nama-situsmu.netlify.app/`. Hanya izinkan domain yang kamu kontrol. Hapus alamat localhost dari proyek produksi setelah pengujian selesai.
4. Buka situs di jendela privat. Pastikan layar masuk muncul dan tautan email kembali ke situs online. Jika tulisan **Mode lokal** muncul, periksa .env.local, buat ulang build online dan unggah kembali.
5. Setiap kali kode atau konfigurasi berubah, ulangi tes dan build. Unggah `dist-pwa` ke **Deploys** pada situs Netlify yang sama agar alamatnya tetap. [Panduan deploy manual Netlify](https://docs.netlify.com/deploy/create-deploys/).

## 5. Cek sinkronisasi dan data

Pembaruan PWA memakai database V2.1 yang sama. Tidak ada migrasi baru setelah 003. Untuk beralih dari versi dengan tombol **Muat ulang**, selesaikan transaksi di tab lama lalu tutup dan buka kembali aplikasi sekali. Setelah itu, tiap tab memuat versi baru otomatis saat aman. Aplikasi memeriksa pembaruan ketika kembali aktif, saat koneksi pulih, dan setiap 15 menit selama terlihat dan online. Jika perlu rollback, pilih deploy Netlify V2.1 terakhir yang kompatibel setelah semua perubahan terkonfirmasi.

- Google dan email menggunakan [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow). Selesaikan login di browser atau aplikasi yang memulainya. Jika tautan lama gagal atau terbuka di browser berbeda, mulai ulang login. Jangan membagikan URL callback. Gunakan satu akun yang sama dan login terpisah di setiap perangkat.
- Catatan offline hanya bisa dibaca selama sesi aktif. Saat sesi habis, sambungkan internet untuk memeriksa sesi.
- Untuk keluar, buka **Profil**, tekan **Keluar** di kanan atas lalu konfirmasi. Pilih **Batal** untuk tetap masuk. Aplikasi membersihkan salinan akun di IndexedDB dan mengakhiri sesi Trackxie pada aplikasi serta tab yang berbagi sesi tersebut. Perangkat lain tetap masuk. Ini tidak mengeluarkan akun Google dari Android.
- Jika catatan gagal dimuat saat masuk, tombol **Keluar** juga tersedia di dekat **Coba lagi**. Keluar saat offline bisa dilakukan setelah semua perubahan terkonfirmasi. Bila pencabutan sesi gagal di server, aplikasi menampilkan peringatan.
- Favicon, ikon layar utama dan logo header memakai turunan `Logo.png`. Setelah pembaruan, ikon aplikasi Android yang sudah terpasang dapat berubah lebih lambat daripada isi situs. Tutup semua jendela Trackxie dan buka lagi setelah Chrome memperbarui aplikasi. Jangan hapus data situs.
- Jika hasil Simpan belum jelas, jangan masukkan ulang transaksi, menghapus data situs atau memasang ulang aplikasi. Buka Trackxie saat online. Permintaan yang sudah dikirim disimpan per akun di IndexedDB dan dicoba lagi dengan ID operasi yang sama. Periksa Aktivitas dan tinjau konflik bila diminta. IndexedDB bergantung pada penyimpanan browser. Buat cadangan berkala dan keluar saat memakai perangkat bersama.

- Buka situs HTTPS di laptop dan ponsel. Masuk dengan akun yang sama, minta tautan tersendiri di setiap perangkat.
- Atur saldo awal Rp250.000 sekali. Tambah pemasukan Rp50.000 dan pengeluaran Rp12.500 dengan tanggal bulan berjalan. Pada akun uji kosong, total harus Rp287.500 dan sisa bulanan Rp37.500. Pastikan keduanya cocok di perangkat kedua.
- Ketuk satu transaksi untuk mengoreksi catatan. Cek dari perangkat lain setelah kembali ke tab. Uji hapus dan Urungkan pada catatan uji.
- Coba akun kedua di profil browser terpisah. Riwayat harus kosong. Jika ada data akun lain, hentikan publikasi dan cek RLS.
- Di Windows dan Android, gunakan menu pemasangan aplikasi di browser yang mendukung. Login, pemuatan pertama dan perubahan catatan memerlukan internet. Setelah data termuat, coba buka riwayat dan statistik saat offline.

### Pasang di iPhone dengan iOS 27

1. Buka [Trackxie](https://trackxie.netlify.app/) di Safari. Ketuk **Bagikan**, lalu **Tambahkan ke Layar Utama**. Jika pilihan itu belum muncul, cari di **Edit Tindakan**.
2. Aktifkan **Buka sebagai App Web** (*Open as Web App*), lalu ketuk **Tambah**. [Panduan Apple untuk iOS 27](https://support.apple.com/en-my/guide/iphone/iphea86e5236/27/ios/27).
3. Buka ikon **Trackxie** dari Layar Utama. Masuk di aplikasi dengan akun yang sama seperti di perangkat lama. Jika Safari sudah masuk, aplikasi mungkin tetap meminta login.
4. Saat online, cocokkan saldo dan transaksi terakhir dengan perangkat lama. Jangan masukkan saldo awal lagi. Jika catatan belum muncul, cek akun dan status sinkronisasi sebelum menambah transaksi.

## 6. Google jika diinginkan

1. Ikuti [petunjuk Google OAuth untuk Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google). Di Google Cloud buat aplikasi OAuth jenis Web application, konfigurasikan layar persetujuan dan pengguna uji sesuai audiens.
2. Isi Authorized JavaScript origins dengan asal situs, misalnya `https://nama-situsmu.netlify.app`. Untuk Authorized redirect URIs, salin **callback URL dari penyedia Google di Supabase**, umumnya `https://PROJECT_REF.supabase.co/auth/v1/callback`.
3. Aktifkan Google di Supabase Authentication. Simpan Client ID dan Client Secret di sana. Setelah itu ubah `VITE_GOOGLE_LOGIN=true` di .env.local lalu build dan deploy ulang. Uji tombol Google di perangkat kedua. Login email tetap tersedia.

## Cara mencatat dengan benar

- Isi saldo awal setiap dompet sebelum transaksi pertama. Saat pindah dari V1, seluruh saldo lama masuk ke Tunai. Buat dompet lain dengan saldo awal nol lalu transfer dari Tunai untuk membaginya. Hindari memasukkan uang yang sama dua kali.
- Sisa bulan ini adalah pemasukan bulan berjalan dikurangi pengeluaran bulan berjalan dalam WIB. Angkanya bisa negatif meskipun total uang masih positif. Bar menunjukkan bagian pemasukan yang sudah terpakai, maksimum satu bar penuh.
- Gunakan Transfer untuk memindahkan dana antar dompet. Isi biaya admin pada formulir yang sama. Hanya biaya yang mengurangi total aset. Atur dana cadangan lewat Profil → Anggaran harian untuk mengurangi dana bebas tanpa mengubah saldo.
- Pilih **+**, lalu **Utang / Piutang** untuk mencatat uang yang dipinjam atau dipinjamkan. Jatuh tempo opsional. Centang **Pinjaman lama, sudah masuk saldo** jika nominalnya sudah tercermin di saldo.
- Catat cicilan atau pelunasan dari **Profil** atau **Catat cepat**, misalnya `bayar utang Budi 25k`. Trackxie menunjukkan sisa dan status pinjaman. Arus uang pinjaman mengubah saldo dompet, tetapi tidak dihitung dalam anggaran harian maupun laporan pemasukan dan pengeluaran.
- Pilih **Impor bukti pembayaran** untuk memindai satu bukti pembayaran berhasil per gambar JPG, PNG, atau WebP hingga 10 MB. Fitur ini membaca bukti bank, QRIS, dompet digital, marketplace, dan struk belanja di perangkat. Periksa nominal akhir, tanggal, dompet, dan kategori yang disarankan sebelum menyimpan sebagai pengeluaran.
- Sebelum menerima data asli remaja, siapkan informasi privasi yang mudah dipahami, prosedur penghapusan akun, kebijakan retensi, cadangan, dan tinjau kebutuhan persetujuan untuk pengguna di bawah umur. Cek kuota hosting, database, Realtime dan email. Penghapusan pengguna di Supabase juga menghapus catatannya melalui aturan database.

Catatan uji dan alasan desain tersedia di [Pemeriksaan UI V2](./PEMERIKSAAN-V2.md).
