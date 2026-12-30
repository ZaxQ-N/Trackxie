# Pemeriksaan Trackxie

Ruang lingkup PASS di bawah adalah build lokal. Uji menggunakan angka dan gambar sintetis. Tidak ada akun produksi, koneksi bank, atau transaksi uang sungguhan. Build online dikompilasi dengan konfigurasi uji. Login, pengiriman email, Google, Realtime, dan pemasangan pada HP fisik perlu dicek dengan proyek asli sesuai [panduan](PANDUAN.md).

## Fungsi dan aksesibilitas

- R-02 PASS. Label menggunakan Bahasa Indonesia tanpa tanda pisah panjang.
- R-03 PASS. Pada lebar 360 piksel konten selebar 346 piksel. Dua panel bertumpuk dan tiga tombol catatan menjadi satu kolom. Kontrol utama minimal 48 piksel.
- R-17 PASS. Dasbor kosong dimulai dengan Rp0 berdasarkan daftar kosong. Tidak ada transaksi awal rekaan.
- R-18 PASS. Tidak ada testimoni.
- R-23 PASS. Nama aplikasi memakai teks. Ikon pemasangan hanya inisial sementara. Tidak ada foto atau identitas pengguna rekaan.
- R-24 PASS. Navigasi berisi tindakan akun dan pencatatan yang membuka dialog.
- R-25 PASS. Kontras hijau pada emas 7,30 banding 1, hijau pada krem 12,34 dan teks tanggal pada krem 6,17.
- R-26 PASS lokal. Tombol dan formulir dihubungkan dengan operasi data. Rincian pengujian di bawah.
- R-27 PASS. Daftar kosong memandu saldo awal. Saat membaca data ada status memuat. Kegagalan baca menyediakan Coba lagi. OCR menyediakan pengisian manual jika gagal.
- R-28 PASS. Tidak ada FAQ.
- R-32 PASS. Kontrol asli HTML, fokus berbingkai dan dialog mendukung Escape. Escape menutup editor saat uji.
- R-33 PASS. Perubahan dibuat langsung di sumber. Konfigurasi build hanya menyalin aset OCR.
- R-34 PASS. Satu tema sesuai DESIGN.md.
- R-35 PASS untuk build dan alur lokal yang diuji. Build Vite berhasil, tidak ada error konsol pada dasbor uji. Batas uji di bawah.
- R-36 PASS. Tidak ada klaim statistik atau jaminan hasil OCR.
- R-37 PASS. Mengikuti DESIGN.md dan revisi pengguna untuk judul tebal dan gerakan.
- R-38 PASS. Label mode lokal menjelaskan cakupan penyimpanan. Data uji terpisah dari alamat utama.
- R-39 PASS. Satu judul utama aktif per tampilan, label formulir terlihat, dialog diberi nama, tombol punya fokus, hover, tekan dan status nonaktif. Animasi hanya untuk no-preference.
- R-40 PASS. Font lokal, tanpa video atau skrip pihak ketiga di head. Modul OCR dimuat setelah pengguna memilih berkas. Web Vitals belum diukur.

### Catatan interaksi

| Langkah | Bukti |
|---|---|
| Atur saldo awal, Simpan | Browser mencatat Rp250.000 tanpa menambah pemasukan bulanan. |
| Catat pemasukan, Simpan | Browser menunjukkan pemasukan Rp50.000. |
| Catat pengeluaran, Simpan, muat ulang | Rp12.500 tercatat, total Rp287.500 dan sisa bulan Rp37.500 bertahan. |
| Ketuk baris, Escape | Editor berisi nominal dan tujuan yang benar, kemudian menutup. |
| Impor bukti, Batal | Dialog gambar terbuka. Simpan nonaktif sebelum ada gambar. Batal menutup dialog. |
| Mesin OCR | Gambar sintetis dibaca modul browser menjadi Kantin, 17 Desember 2025, Rp12.500. Pemilih berkas sistem tidak selesai diuji, jadi uji ini memasok gambar langsung ke modul. Belum memakai bukti GoPay asli. |
| Akun, Tutup | Informasi mode lokal terbuka lalu tertutup. |
| Ubah, Hapus, Lihat lebih banyak | Dalam simulasi DOM dengan dialog tiruan, saldo dihitung ulang setelah koreksi dan hapus. Daftar 10 baris bertambah menjadi 12. |
| Isolasi SQL | PostgreSQL sementara dengan dua identitas simulasi menolak akses anonim, penulisan lintas akun dan saldo awal kedua. Pembacaan, perubahan dan penghapusan baris milik akun lain menghasilkan nol baris. |
| Uji otomatis | npm test memeriksa pergantian bulan, saldo negatif bulanan, validasi dan pembacaan teks bukti. |

## Tujuan visual

- R-01 PASS. Kuning emas menempatkan saldo sebagai fokus, krem memisahkan riwayat.
- R-04 PASS. Tindakan memakai kata kerja yang jelas tanpa ikon hiasan.
- R-06 PASS. Playfair tebal untuk judul jurnal, Inter untuk nominal, JetBrains Mono untuk waktu dan sumber.
- R-07 PASS. Hijau polos menjaga angka mudah dibaca.
- R-08 PASS. Tanpa panah hias.
- R-09 PASS. Penanda persik membedakan nominal masuk, disertai tanda plus.
- R-10 PASS. Tanpa efek kaca.
- R-12 PASS. Bayangan dipakai untuk respons tombol dan fokus input.
- R-13 PASS. Tanpa cahaya dekoratif.
- R-14 PASS. Ringkasan dan daftar punya bentuk konten berbeda sesuai fungsi.
- R-19 PASS. Saldo muncul lebih dulu. Gerak bar menunjukkan perubahan pengeluaran, sorotan mengarahkan perhatian ke catatan baru.
- R-22 PASS. Tidak ada ilustrasi dekoratif.

## Karakter

- PASS. ENERGY 2, RHYTHM 2, MOTION 2 sesuai tinjauan mockup.
- PASS. Kontras panel dan gerak singkat mengikuti tingkatan tersebut.
- PASS. Total saldo menjadi fokus di dasbor, judul formulir menjadi fokus saat mencatat.
- PASS. Jarak 16 piksel memisahkan dua area dan jarak lebih lebar memisahkan periode saldo.
- PASS. Persik menjadi aksen khusus pemasukan.
- PASS. Judul jurnal dan ritme baris tanggal berulang di seluruh tampilan.
- PASS. Arah desain diambil dari referensi proyek sebelum pengembangan.

## Kualitas

- C-1 PASS. Alasan warna, jenis huruf, dan gerak tercatat di atas.
- C-2 PASS lokal. Impor, pemasukan, pengeluaran dan saldo awal memiliki alur tersendiri.
- C-3 PASS. Hanya ringkasan dan riwayat pada dasbor.
- C-4 PASS untuk lingkup lokal. Daftar kosong dan terisi diuji, tata letak HP dan desktop diperiksa.
- C-5 PASS. Nominal berasal dari catatan pengguna.
- R-05 PASS. Dua area mengikuti alur melihat saldo dan memeriksa transaksi.
- R-11 PASS. Radius panel 16 piksel, kontrol 8 piksel, baris rata.
- R-15 PASS. Tombol menyebut tindakan spesifik.
- R-16 PASS. Tanpa jargon pemasaran.
- R-20 PASS. Tampilan jurnal dan penekanan angka mengikuti pilihan pengguna.
- R-21 PASS. Warna tetap sesuai panduan desain.
- R-29 PASS. Hijau, emas, krem dan aksen persik. Merah untuk kesalahan atau tindakan hapus.
- R-30 PASS. Komposisi dikembangkan dari mockup Trackxie.
- R-31 PASS. Keputusan utama dijelaskan pada bagian tujuan visual dan karakter.
