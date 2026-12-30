<p align="center">
  <img src="./public/trackxie-192.png" width="76" height="76" alt="">
</p>
<h1 align="center">Trackxie</h1>
<p align="center">
  Catat uang saku, cek sisa belanja hari ini, dan lihat ke mana uangmu pergi.
</p>
<p align="center">
  <strong><a href="https://trackxie.netlify.app/">Buka Trackxie</a></strong> ·
  <a href="#mulai-di-sini">Cara pakai</a> ·
  <a href="#pasang-di-hp-atau-laptop">Pasang aplikasi</a> ·
  <a href="./PANDUAN.md">Panduan teknis</a>
</p>

https://github.com/user-attachments/assets/0d2ea746-ccef-429a-a48e-0af2f0884c93

*Trackxie dalam 29 detik. Aktifkan suara di pemutar untuk mendengar efek audionya.*

## Mulai di sini

**Trackxie V2.1** membantu pelajar dan mahasiswa mengelola uang tunai, rekening bank, dan dompet digital dalam satu catatan. Kamu bisa mencatat ongkos dari HP, lalu membuka statistik di laptop dengan akun yang sama. Semua nominal dalam rupiah dan pergantian hari mengikuti WIB.

1. [Masuk ke Trackxie](https://trackxie.netlify.app/) dengan Google atau tautan email.
2. Buka **Profil → Dompet**. Isi saldo awal sesuai uang yang sudah kamu punya. Pilih dompet utama untuk transaksi sehari-hari.
3. Tekan **+**, ketik `Seblak 15rb cash`, lalu pilih **Periksa catatan**. Cek hasilnya dan tekan **Simpan**.
4. Di **Beranda → Anggaran hari ini**, pilih **Atur**. Masukkan tanggal uang saku berikutnya dan dana yang ingin kamu sisihkan.

## Cara mencatat transaksi

### Catat cepat

Ketik satu transaksi dengan bahasa sehari-hari. Trackxie membaca nominal, jenis transaksi, kategori, dompet, dan tanggal. Kamu bisa mengoreksi hasilnya sebelum menyimpan.

| Yang kamu ketik | Yang dibaca Trackxie |
| --- | --- |
| `Seblak 15rb cash` | Makanan · Rp15.000 dari Tunai |
| `ngopi 12,5k` | Makanan · Rp12.500 |
| `ojol ke kampus 15k kemarin` | Transportasi · Rp15.000, tanggal kemarin |
| `beli buku 45rb` | Pendidikan · Rp45.000 |
| `uang saku 500k` | Pemasukan · Rp500.000 |
| `Top up GoPay 100k pakai tunai admin 2k` | Tunai berkurang Rp100.000 · GoPay bertambah Rp98.000 |
| `bayar utang Budi 25k` | Pembayaran Rp25.000 untuk utang ke Budi |

Tanpa tanggal atau nama dompet, Trackxie memakai hari ini dan dompet utama. Kamu bisa menulis `25.000`, `25rb`, `25 ribu`, atau `25k`. Kalau nominalnya ambigu, perjelas jumlahnya dulu. Pengenalan kata memakai [kamus bahasa Indonesia](./Kamus-Pengeluaran-Indonesia-Trackxie.html) dan aturan lokal.

### Catat dengan suara

Tekan **+**, ketuk mikrofon, lalu setujui penggunaan suara. Coba ucapkan “Seblak lima belas ribu tunai kemarin”. Trackxie membuka formulir berisi hasilnya. Periksa nominal, tanggal, dan dompet sebelum menekan **Simpan**. Ketuk mikrofon lagi untuk membatalkan saat aplikasi masih mendengarkan.

Mikrofon muncul di browser yang mendukung pengenalan suara. Browser bisa mengirim audio ke layanan pengenal ucapan. Trackxie tidak menyimpan rekaman. Jika mikrofon tidak tersedia atau izin ditolak, kamu tetap bisa mengetik.

### Foto struk atau impor bukti pembayaran

Di Android atau iPhone, buka Trackxie yang sudah dipasang dari layar utama. Pilih **+ → Foto struk** untuk membuka kamera. Pastikan tanggal dan total terbaca jelas.

Pilih **+ → Impor bukti pembayaran**. Gunakan satu foto struk atau tangkapan layar pembayaran berhasil dari bank, QRIS, dompet digital, atau marketplace. Format yang diterima JPG, PNG, dan WebP hingga 10 MB.

Trackxie membaca teks gambar di perangkatmu. Periksa **total akhir dan tanggal**, lalu lengkapi dompet, kategori, dan keterangan sebelum menyimpan. Jika nominal dan tanggal cocok dengan pembayaran yang sudah ada, periksa dulu kemungkinan catatan ganda.

Gambar bukti tidak disimpan di Supabase. Trackxie juga tidak menarik mutasi otomatis dari bank atau GoPay.

### Formulir manual

Pilih **Pengeluaran** atau **Pemasukan** lewat tombol **+**. Isi nominal, tanggal, dompet, kategori, dan keterangan. Gunakan tombol nominal cepat untuk mengurangi pengetikan.

## Membaca Beranda

| Angka | Artinya |
| --- | --- |
| **Total uang sekarang** | Saldo seluruh dompet, termasuk saldo awal dan uang pinjaman yang benar-benar berpindah. |
| **Sisa uang bulan ini** | Pemasukan bulan berjalan dikurangi pengeluaran bulan berjalan. |
| **Anggaran hari ini** | Sisa jatah belanja sampai akhir hari setelah memperhitungkan pengeluaran hari ini. |

Misalnya, kamu mulai dengan Rp250.000, menerima Rp50.000, lalu membeli kopi Rp12.500. **Total uangmu Rp287.500**. Jika hanya ada dua transaksi itu bulan ini, **sisa bulan ini Rp37.500**. Selisihnya berasal dari saldo awal.

### Tren pemasukan dan pengeluaran

Angka saldo, pemasukan, pengeluaran, dan sisa bulan ini bergerak saat nilainya berubah. Trackxie mengikuti pengaturan pengurangan gerakan di perangkatmu.

- Ketuk atau geser grafik kecil di bawah **Pengeluaran** dan **Pemasukan** untuk melihat tanggal dan nominal harian. Di laptop, arahkan kursor atau gunakan Tab lalu tombol panah.
- Persentase di atas grafik membandingkan jumlah hari yang sama. Pada 10 Maret, misalnya, Trackxie membandingkan 1–10 Maret dengan 1–10 Februari. Tanda **—** berarti belum ada nilai pembanding di atas nol.
- Persentase di samping nama kategori menunjukkan porsinya dari seluruh pengeluaran bulan ini. Mode privasi menyembunyikan grafik dan rinciannya.

### Berapa yang bisa dipakai hari ini?

Di **Profil → Anggaran harian**, pilih periode mingguan, bulanan, atau tanggal sendiri. Trackxie menyisihkan dana cadangan dari perhitungan lalu membagi dana bebas awal hari dengan jumlah hari yang tersisa, termasuk hari ini sampai sehari sebelum uang saku berikutnya.

> Pagi ini ada Rp170.000 dan kamu menyisihkan Rp30.000. Uang saku berikutnya masuk tujuh hari lagi. Jatah hari ini Rp140.000 ÷ 7 = **Rp20.000**. Setelah membeli kopi Rp12.500, kamu masih punya **Rp7.500** untuk hari ini.

Saat pemakaian mencapai 80%, status berubah menjadi **Mendekati batas**. Jika belanja melebihi jatah, kamu tetap bisa mencatatnya. Aktifkan **Bagikan juga pemasukan hari ini** jika uang yang baru diterima ingin langsung dibagi ke sisa hari. Setelah periode selesai, atur tanggal berikutnya.

## Dompet, transfer, dan pinjaman

- **Dompet.** Pisahkan uang tunai, bank, dompet digital, atau dompet buatan sendiri. Pilih nama, warna, dan ikon, termasuk GoPay dan BNI. Arsipkan dompet lama agar riwayatnya tetap tersedia.
- **Transfer.** Lewat **+ → Transfer**, masukkan nominal yang diterima dompet tujuan. Biaya admin ditambahkan ke jumlah yang keluar. Untuk transfer Rp50.000 dengan admin Rp1.000, dompet asal berkurang Rp51.000.
- **Utang dan piutang.** Pilih **+ → Utang / Piutang**. Gunakan **Utang** saat kamu meminjam dan **Piutang** saat kamu meminjamkan. Isi nama, nominal, dan tanggal jatuh tempo jika ada. Pantau sisa pinjaman di **Profil**, lalu catat cicilan atau pelunasan.

Jika uang pinjaman sudah termasuk dalam saldo awal, centang **Pinjaman lama, sudah masuk saldo** agar saldo tidak berubah dua kali. Pencairan dan pembayaran pinjaman memengaruhi saldo dompet, tetapi **tidak masuk anggaran harian maupun laporan pemasukan dan pengeluaran**.

### Top up dengan biaya admin

Pastikan kedua dompet sudah aktif di **Profil → Dompet**. Ketik atau ucapkan `Top up GoPay 100k pakai tunai admin 2k`. Bisa juga isi keterangan `Top up GoPay` di formulir pengeluaran atau impor struk yang mencantumkan tujuan top up dengan jelas.

Untuk **top up**, masukkan **total yang dibayar termasuk admin**. Jika kamu menyerahkan Rp100.000 tunai dengan admin Rp2.000, GoPay menerima Rp98.000. Hanya Rp2.000 yang mengurangi total uang dan anggaran harian. Tanpa admin, seluruh Rp100.000 berpindah.

Periksa dompet asal, tujuan, dan jumlah bersih sebelum menyimpan. Trackxie mencatat perpindahan saldo antardompet milikmu. Pembayaran sebenarnya tetap kamu lakukan sendiri.

## Riwayat dan statistik

Ketuk menu di bagian bawah layar atau geser indikatornya untuk berpindah halaman. Di laptop, kamu juga bisa memakai tombol Tab untuk melihat posisi fokus dan Enter untuk memilih menu.

**Beranda** menampilkan lima transaksi terakhir. Buka **Aktivitas** untuk mencari keterangan, menggabungkan filter tanggal, jenis, dompet, dan kategori, atau mengurutkan transaksi berdasarkan waktu dan nominal. Ketuk catatan untuk mengubah atau menghapusnya. Jika salah hapus, pilih **Urungkan** saat tombolnya muncul.

**Statistik** merangkum minggu, bulan, atau tahun berjalan. Grafik batang menunjukkan kapan kamu banyak belanja. Diagram donat menunjukkan kategori yang paling besar. Kamu juga bisa melihat total pemasukan, pengeluaran, dan rata-rata pengeluaran per hari.

Jika ada data pembanding, Trackxie membandingkan bagian periode yang setara. Misalnya, pengeluaran tanggal 1–10 bulan ini dibandingkan dengan tanggal 1–10 bulan lalu. Kelola kategori pemasukan dan pengeluaran di **Profil → Kategori**. Kategori yang diarsipkan tetap muncul pada riwayat lama.

## Pasang di HP atau laptop

Trackxie adalah aplikasi web yang bisa dipasang langsung dari browser. Buka [trackxie.netlify.app](https://trackxie.netlify.app/) di perangkat yang ingin kamu pakai.

| Perangkat | Cara memasang |
| --- | --- |
| Android | Buka menu Chrome, pilih **Instal aplikasi** atau **Tambahkan ke layar utama**. |
| iPhone | Di Safari, pilih **Bagikan → Tambahkan ke Layar Utama**. Aktifkan **Buka sebagai App Web** jika tersedia, lalu pilih **Tambah**. |
| Windows | Di Chrome atau Edge, pilih ikon pemasangan di bilah alamat atau opsi instal aplikasi di menu browser. |

Masuk dengan akun yang sama di tiap perangkat. Jika memakai email, minta tautan baru di perangkat itu dan buka di browser yang memulai login. **Tidak perlu mengisi saldo awal lagi.**

### Pembaruan otomatis

Saat online, aplikasi memeriksa versi baru ketika kembali aktif, saat koneksi pulih, dan setiap 15 menit selama terbuka di layar. Tiap tab memuat versi baru otomatis saat aman dan kembali ke menu terakhir. Selesaikan formulir atau tunggu penyimpanan dan kesempatan **Urungkan** berakhir. Jika unduhan gagal, versi lama tetap bisa dipakai.

Jika kamu masih memakai versi dengan tombol **Muat ulang**, selesaikan catatan lalu tutup dan buka kembali aplikasi sekali setelah rilis ini.

## Sinkronisasi, privasi, dan cadangan

- **Tanpa internet.** Riwayat dan statistik yang sudah dimuat bisa dibaca selama sesi aktif. Masuk, menambah, mengubah, dan menghapus catatan memerlukan koneksi.
- **Simpan terputus.** Sambungkan internet dan cek **Aktivitas** sebelum mengetik ulang. Jika dua perangkat mengubah catatan yang sama, tinjau perbedaannya sebelum memilih versi yang disimpan.
- **Mode privasi.** Ketuk ikon mata untuk menyamarkan nominal. Pilihan ini tersimpan di perangkat. Di perangkat bersama, gunakan **Profil → Keluar** setelah selesai. Perangkat lain tetap masuk.
- **Ekspor dan pemulihan.** Di **Profil → Data saya**, pilih **Ekspor CSV** untuk membuka transaksi di spreadsheet atau **Unduh cadangan** untuk menyimpan file JSON. **Pulihkan data** memakai JSON dari akun yang sama dan dapat mengganti catatan saat ini. Unduh cadangan terbaru dulu dan simpan file di tempat privat.

## Untuk pengembang

Trackxie menggunakan JavaScript, Vite, Supabase, IndexedDB, dan Tesseract.js. Untuk mencoba di komputer tanpa akun Supabase, pasang Node.js LTS lalu jalankan dari folder proyek.

```sh
npm ci
npm run dev -- --mode device
```

Buka alamat yang muncul di terminal. Data mode lokal tersimpan di browser dan terpisah dari akun online.

[Panduan teknis dan deployment](./PANDUAN.md) · [Migrasi dan rollback V2.1](./V2.md) · [Catatan pengujian](./PEMERIKSAAN-V2.md)
