# Hasil QA Trackxie V2.1

## Verifikasi setelah perbaikan lokal

Tujuh temuan aplikasi lulus uji ulang. Satu temuan infrastruktur (L4) masih bergantung pada konfigurasi Netlify. Bagian audit awal di bawah tetap mendokumentasikan kondisi sebelum perbaikan.

| Temuan | Perubahan dan hasil |
|---|---|
| H1 | [Penyimpanan](../src/store.js) memeriksa versi serta data sebelum dipakai. Salinan perangkat rusak tetap tersimpan dan tidak dihitung. Salinan akun yang rusak diambil ulang saat online jika tidak ada operasi tertunda. Tes simulasi memastikan operasi tertunda tetap utuh dan tidak ada penulisan ke server. |
| M1 | [Statistik](../src/insights.js) memakai jumlah hari yang sama untuk narasi perbandingan, termasuk kategori. Grafik dan total tetap memakai seluruh periode. Contoh Februari dan Maret membandingkan 28 hari pertama masing-masing. |
| M2 | [Beranda](../src/app.js) menggulir secukupnya jika baris yang baru disimpan bertumpuk dengan navbar. Hit-test WebKit 768×1024 lulus. |
| L1 | Rentang tanggal terbalik memunculkan pesan di area hasil lama. Validasi hilang setelah tanggal diperbaiki. |
| L2 | Pesan membedakan data lama rusak, kuota penuh dan masalah akses penyimpanan. Tes JSON terpotong memastikan data asli tidak ditimpa. |
| L3 | Kenaikan dan penurunan persentase memakai pembulatan terdekat satu desimal. Perubahan sebesar dua pertiga tampil sebagai 66,7% di kedua arah. |
| L4 | Uji lokal dengan CSP yang sama tanpa HUD menghasilkan nol error. Dengan skrip publik badge Netlify, Chromium melaporkan blokir CSP pada `about:srcdoc` baris 79. Header keamanan tetap utuh. Pengaturan produksi tidak diubah. |
| L5 | Opsi viewport keyboard hanya ditambahkan jika browser menyediakan API Virtual Keyboard. Smoke WebKit lokal lulus tanpa pesan viewport. |

Hasil uji ulang lokal tersedia dalam log unit 19/19, E2E 28/28, keuangan 8/8, UI 23/23 skenario dan beban 2/2. Node menghitung 26 tes UI jika tiga kelompok induk ikut dihitung. Pada 100 GET lokal dan lima worker, p95 mencapai 19,16 ms. Build online lokal berhasil.

Perbandingan visual Chromium terhadap Git `0f874b7` menghasilkan 21/21 tangkapan layar identik pada kondisi stabil. Tujuh tampilan meliputi login, empat halaman utama dalam keadaan kosong, Catat Cepat, dan formulir pengeluaran. Ukuran yang diuji 375×812, 768×1024, dan 1440×900. Pesan validasi, angka yang dikoreksi dan posisi gulir setelah penyimpanan diuji terpisah.

Untuk L4, pengelola dapat memeriksa **Project configuration → General → Powered by Netlify badge**. [Dokumentasi Netlify](https://docs.netlify.com/manage/projects/powered-by-netlify-badge/) menjelaskan batasan paket dan interaksi badge dengan kebijakan keamanan. Pengujian ini tidak mengubah paket, deployment atau database produksi. Safari fisik dan login OAuth sungguhan belum diuji ulang.

## Audit awal

30 Desember 2026 WIB · basis Git `0f874b7` · Windows · Node 26.15.0 · npm 11.21.3

**Prioritas pertama adalah memvalidasi salinan IndexedDB sebelum menampilkan saldo.** Pada profil lokal sintetis, aplikasi menampilkan pemasukan rusak bernilai −Rp1 sebagai saldo. Temuan ini tidak menunjukkan bahwa data produksi rusak.

## Batas pengujian dan arsitektur

- Trackxie adalah aplikasi satu halaman berbasis JavaScript, HTML dan CSS yang dibangun dengan Vite. Satu-satunya URL navigasi aplikasi adalah [halaman utama](https://trackxie.netlify.app/). Manifest memulai aplikasi di `/`. Login, Beranda, Aktivitas, Statistik dan Profil berganti di dokumen yang sama. Aksi **+** membuka dialog. Tidak ada router untuk tautan langsung per menu.
- Tidak ada `netlify.toml` atau `_redirects` di repo. [public/_headers](../public/_headers) mengatur CSP dan header aset. [src/sw.js](../src/sw.js) mengenali navigasi beranda dan aset publik. Tidak ada bukti bahwa setiap menu perlu aturan rewrite terpisah.
- Produksi hanya menerima GET halaman masuk dan sumber daya publik yang dipanggil browser. Konteks baru, tanpa akun, tanpa formulir, API, WebSocket, atau service worker. Routing Playwright menonaktifkan cache HTTP. Reload menguji respons jaringan, bukan hasil cache PWA. Selain itu, HTML publik dibaca untuk memeriksa sumber skrip. Tidak ada tes beban atau transaksi ke produksi.
- Pratinjau lokal terikat ke `127.0.0.1`. Mode perangkat memakai IndexedDB `trackxie-v2/books`, data V1 dari localStorage, serta Web Locks dan BroadcastChannel antartab. Mode akun memakai Supabase Auth, RPC `trackxie_read` dan `trackxie_apply`, Realtime, versi catatan, dan ID operasi. Pengujian online disimulasikan dengan intersepsi Playwright dan SQL migrasi lokal di PGlite dalam memori. Build online asli hanya dikompilasi dan dipindai, tidak disajikan sebagai target tes.
- [ledger.js](../src/ledger.js) menentukan arus uang dan ringkasan bulanan. [finance.js](../src/finance.js) menghitung saldo, alokasi harian dan sisa pinjaman. [insights.js](../src/insights.js) memakai fungsi pemasukan dan biaya yang sama. CSV berisi transaksi mentah, termasuk kolom biaya. UI, CSV, dan grafik dicocokkan pada data yang sama.
- Fitur yang diuji mencakup dompet, kategori, transfer, biaya, anggaran, utang, cicilan, Catat Cepat, impor bukti, riwayat, filter, laporan, privasi, ekspor, pemulihan, login simulasi, offline baca saja, pembaruan PWA dan konflik. Tidak ada pajak atau sinkronisasi rekening bank langsung yang perlu diuji.

## Eksekusi

| Kelompok | Target | Hasil | Bukti |
|---|---|---|---|
| 1. Smoke | Lokal, 4287/4288 dan 4367/4368 | GAGAL | Build perangkat, simulasi online dan online lokal berhasil. Keempat menu dan reload berfungsi. WebKit mencatat pesan viewport. |
| 1. Smoke | Live, GET / | GAGAL | Tiga browser × buka langsung dan reload menghasilkan 6/6 HTTP 200. CSS dan JS termuat. Tidak ditemukan 404, 500 atau page error pada lintasan ini. Ada error konsol CSP di ketiganya. |
| 1. Direct link per menu | Live | DILEWATI | Tidak ada subroute yang terdaftar. Tidak menebak URL. |
| 2. Negative | Lokal | GAGAL | Input kosong, huruf/simbol, nominal tak valid, tanggal transaksi, email, dompet, kategori, anggaran, pinjaman, berkas dan cadangan salah diuji. Rentang tanggal terbalik serta penyimpanan rusak gagal kriteria. |
| 3. Boundary | Lokal | LULUS | Rp0 hanya diizinkan untuk saldo awal di antara jenis transaksi yang diuji. −1, 0,01 dan 10¹² ditolak. 2.147.483.647, 2.147.483.648, 5 miliar dan 999.999.999.999 diterima. Tepat dan lewat Rp1, WIB 17.00 UTC, tahun baru, Februari 28/29, serta 0, 1, 10.000 dan 11.000 baris lulus. Perbedaan panjang bulan pada narasi statistik dicatat di regresi. |
| 4. Regression | Lokal | GAGAL | Tes bawaan 19/19 unit dan 28/28 Playwright lulus. Tes tambahan keuangan 6/8 lulus. Dua perbedaan pada perbandingan dan pembulatan perlu keputusan produk. |
| 5. Responsive | Lokal | GAGAL | 8/9 kombinasi lulus. WebKit tablet menutupi satu baris. Tidak terdeteksi overflow horizontal. Tombol Simpan yang diuji dapat dijangkau di sembilan kombinasi. |
| 5. Responsive | Live | LULUS | Login pada 375×812, 768×1024, 1440×900, tiga browser sebelum dan sesudah reload. |
| 6. Cross-browser | Lokal dan live | GAGAL | CRUD, tanggal kabisat, nominal dan rupiah id-ID lulus di tiga mesin lokal. WebKit mencatat pesan viewport dan masalah posisi. CSP muncul di live. |
| 7. E2E | Lokal | LULUS | Saldo awal 250.000 + pemasukan 50.000 − belanja 12.500 = 287.500. Daftar, statistik dan CSV cocok. Edit belanja jadi 12.501 → 287.499 setelah reload. Hapus → 300.000 setelah reload. Tes sesi simulasi diperpanjang dan dijalankan ulang, saldo Rp101.234 kembali setelah keluar dan masuk ulang. |
| 8. Beban dan paralel | Lokal | LULUS | 100/100 GET beranda, 5 worker. p50 11,58 ms, p95 20,34 ms, maks. 44,88 ms, 367,3 permintaan/detik. Lima tab menyimpan lima entri unik, saldo −Rp5.000. |
| 8. Basis data | PGlite lokal | LULUS | Lima panggilan dengan versi sama menghasilkan 1 berhasil dan 4 konflik. Empat percobaan ulang berhasil. Lima pengulangan ID lama menghasilkan 5 duplicate. Ada 5 catatan dan saldo −Rp5.000. |
| Presisi | Lokal | GAGAL | Total BigInt di atas batas integer aman Number, penolakan pecahan rupiah, sisa cicilan Rp1, pelunasan, dan larangan bayar berlebih lulus. Persentase statistik terpotong. Tidak ditemukan selisih saldo Rp1. |
| Klik ganda dan respons hilang | Lokal | LULUS | Satu catatan per klik ganda di ketiga browser. Uji respons hilang mengulang ID operasi yang sama. |
| Kepemilikan dan izin | PGlite lokal | LULUS | Fixture dua pemilik di tests/migration.test.js memeriksa akses baca, perubahan, hapus dan referensi lintas akun. Baris asli tetap sama. Peran anonim ditolak untuk baca dan tulis. |
| Bundle | Lokal | LULUS | Tidak ada pola kunci privat yang diperiksa pada 62 berkas teks di tujuh keluaran build, termasuk salinan lama. Publishable key bersifat publik. Pemindaian pola tidak menjamin semua jenis rahasia terdeteksi. |
| Storage | Lokal | GAGAL | Profil kosong dan simulasi QuotaExceededError saat put lulus. Saldo Rp2.000 tetap utuh setelah gagal menyimpan Rp500. JSON lama rusak dan record IndexedDB rusak bermasalah. |
| Perangkat fisik, OAuth sungguhan, transaksi produksi, koneksi SQL paralel independen | Di luar lingkungan terisolasi | DILEWATI | WebKit Playwright bukan Safari fisik. PGlite menserialkan perintah pada satu koneksi. Hasil lokal tidak mengukur kapasitas Netlify atau Supabase. |

Mesin Playwright yang dijalankan adalah Chromium 161.0.8219.4, Firefox 162.0.1 dan WebKit 27.2. Skenario UI tambahan menghasilkan 18/23 subtes lulus. Node melaporkan 19/26 bila tiga kelompok induk dihitung. Tes live gagal 3/3 karena syarat konsol bersih. Tidak menjumlahkan ulang kegagalan yang sama sebagai bug baru.

## Temuan dan cara reproduksi

Tidak ada temuan **Critical** yang terkonfirmasi dalam cakupan ini. Tingkat berikut menunjukkan dampak yang diamati. Semua langkah yang memerlukan data hanya untuk profil uji lokal.

### High

**H1 · Saldo dapat berasal dari record IndexedDB yang rusak** — [store.js L64–74](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/src/store.js#L64-L74), [store.js L182–185](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/src/store.js#L182-L185), [app.js L435–444](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/src/app.js#L435-L444).

- Reproduksi di `qa/ui.mjs` melalui tes *salinan IndexedDB rusak*. Simpan pemasukan Rp2.000 di mode perangkat. Tes menyimulasikan nilai negatif pada salinan lokal sintetis dan memuat ulang.
- Seharusnya salinan tidak valid ditolak sebelum angka muncul. Aktualnya Beranda menampilkan −Rp1. Tidak ada bukti mutasi saldo di server.
- Akar masalahnya `openBook` hanya memanggil validasi saat belum ada record. Record lama langsung dikembalikan. Mode perangkat juga mengembalikan snapshot tanpa validasi saat sinkronisasi.
- Saran perbaikan, validasi struktur dan transaksi saat membaca cache sebelum render. Pertahankan data mentah serta operasi tertunda untuk pemulihan. Ambil ulang data akun hanya jika aman.

### Medium

**M1 · Pesan pembanding mencampur panjang periode** — [insights.js L17–50](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/src/insights.js#L17-L50), [README L91](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/README.md#L91).

- Catat Rp10.000 per hari sepanjang Februari dan Maret 2025. Buka statistik bulanan per 31 Maret. Total Rp280.000 dan Rp310.000 benar. Narasi menyatakan kenaikan 10,7%.
- README menjanjikan bagian periode setara. Hanya pembanding yang dipotong menjadi 28 hari. Jika memakai 28 hari di kedua sisi, perubahan nol.
- Saran perbaikan, pertahankan total kalender dan pisahkan perhitungan narasi dengan durasi sama. Alternatifnya, labeli dengan jelas perbandingan dua total bulan penuh jika itu keputusan produk.

**M2 · Baris transaksi tertutup tombol tambah pada tablet** — [style.css L160–175](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/src/style.css#L160-L175), [app.js L225](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/src/app.js#L225).

- Buka WebKit 768×1024. Simpan pemasukan Rp999.999.999.999 dengan keterangan 80 huruf, kemudian lihat riwayat di Beranda tanpa menggulir.
- Pusat baris seharusnya menerima ketukan. Hit-test mengenai `#add`. Bukti lokal dalam `.superpowers/qa/webkit-768.png`. Setelah digulir baris dapat diketuk. Tombol Simpan tetap bisa dijangkau.
- Navbar tetap berada di atas konten. Padding bawah memberi ruang untuk menggulir tanpa menjamin baris baru berada di atas navbar. Saran, koreksi posisi setelah simpan hanya jika area interaksi berimpit. Uji ulang tinggi navbar tablet dan huruf panjang.

### Low

**L1 · Rentang tanggal terbalik terlihat seperti riwayat kosong** — [index.html L59–68](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/index.html#L59-L68), [app.js L264–279](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/src/app.js#L264-L279), [finance.js L147–155](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/src/finance.js#L147-L155).

Di Aktivitas pilih Dari 1 Maret 2024 dan Sampai 29 Februari 2024. Tidak ada pesan bahwa rentang salah. Kedua syarat diterapkan sekaligus tanpa validasi urutan. Kaitkan min/max dan beri pesan rentang di formulir sebelum memfilter.

**L2 · Kesalahan JSON V1 dianggap kesalahan izin** — [store.js L68](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/src/store.js#L68), [app.js L500–505](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/src/app.js#L500-L505).

Uji migrasi lokal profil bersih dengan JSON terpotong dalam `trackxie.entries.v1`. Nilai asli tetap utuh dan dashboard tertutup, tetapi muncul “Penyimpanan tidak tersedia. Periksa izin browser.” Kesalahan parse masuk ke penanganan umum. Bedakan format rusak, kuota dan akses ditolak. Jangan menghapus catatan lama otomatis.

**L3 · Persentase dipotong ke arah nol** — [insights.js L49–51](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/src/insights.js#L49-L51).

Bandingkan kategori Makanan Rp30.000 dan Rp50.000 pada tanggal 1 dua bulan berturut-turut. Terlihat 66,6% karena pembagian BigInt membuang pecahan sebelum konversi. Kriteria QA memakai pembulatan terdekat satu desimal, yaitu 66,7%. Aturan pembulatan tampilan belum ditetapkan eksplisit. Tetapkan kebijakan, terapkan simetris untuk kenaikan dan penurunan, lalu uji keduanya. Nominal rupiah tetap benar.

**L4 · Konsol produksi melaporkan blokir CSP** — [public/_headers L4](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/public/_headers#L4), [index.html L160](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/index.html#L160).

Buka halaman publik dan reload. Semua browser melaporkan skrip inline terblokir di `about:srcdoc` baris 79/80. Halaman masuk tetap muncul. HTML publik memuat skrip tambahan `/.netlify/scripts/hud` yang tidak terdapat dalam build repo. CSP melarang eksekusi skrip inline. Keterkaitan dengan HUD adalah dugaan kuat, belum dibuktikan lewat eksperimen konfigurasi. Bandingkan pratinjau terisolasi dengan dan tanpa HUD. Pertahankan CSP dan hindari melonggarkan kebijakan untuk menyembunyikan pesan.

**L5 · WebKit mengabaikan opsi viewport** — [index.html L5](https://github.com/ZaxQ-N/Trackxie/blob/0f874b70a5ef70def1246320b2738444bec0219e/index.html#L5).

Buka dan reload beranda di WebKit. Konsol bertipe error menyebut `interactive-widget` tidak dikenal dan diabaikan. Aplikasi tetap terbuka dan alur input lulus. Verifikasi keyboard Safari fisik sebelum mengubah meta viewport. Uji opsi kompatibel yang mempertahankan fungsi keyboard Android.

## File dan perintah uji ulang

| File | Fungsi |
|---|---|
| [browser.mjs](./browser.mjs) | Peluncur browser, viewport, hit-test, pencatat error |
| [live.mjs](./live.mjs) | Smoke publik GET saja dengan allowlist origin dan aset |
| [local.mjs](./local.mjs) | Pratinjau lokal dari dua build tes, port tetap dan CSP lokal |
| [ui.mjs](./ui.mjs) | CRUD, validasi, layout, ekspor, storage dan penulisan lima tab |
| [finance.test.mjs](./finance.test.mjs) | Batas, regresi laporan, presisi dan pemindaian build |
| [load.mjs](./load.mjs) | Beban HTTP lokal, konflik versi dan ID berulang di PGlite |
| [e2e/cloud.spec.js](../e2e/cloud.spec.js) | Tes lama diperpanjang untuk memeriksa login ulang setelah logout |

Dari root proyek di PowerShell, gunakan dependensi yang sudah terpasang. Di salinan baru jalankan `npm.cmd ci` dan `npx.cmd playwright install chromium firefox webkit` terlebih dahulu. Suite bawaan memakai Chrome. Simpan konfigurasi Supabase lokal yang sah bila ingin mengompilasi build online. Tanpa konfigurasi, lewati hanya baris `build:online`. Jangan jalankan pratinjau online tersebut untuk tes tulis.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:USERPROFILE\AppData\Local\ms-playwright"
New-Item -ItemType Directory -Force .superpowers/qa | Out-Null
npm.cmd test
npm.cmd run test:e2e
npm.cmd run build:online -- --outDir .superpowers/qa/online
node --test --test-reporter=spec qa/finance.test.mjs
node --test --test-reporter=spec qa/ui.mjs
node --test --test-reporter=spec qa/load.mjs
node --test --test-reporter=spec qa/live.mjs
```

Jalankan bergantian. Suite bawaan membuat `.superpowers/test-v2` dan `.superpowers/test-sync`. UI dan uji beban memakai port 4367 secara bergantian. Hanya perintah terakhir membuka situs Netlify. Tes sengaja mengembalikan kode keluar nonnol bila menemukan ketidaksesuaian. Untuk mengulang satu tes sesi gunakan `.\node_modules\.bin\playwright.cmd test e2e/cloud.spec.js --output=.superpowers/qa/cloud` setelah build tes tersedia.

Bukti eksekusi lokal di `.superpowers/qa/` mencakup unit (`baseline-unit.log`), E2E (`baseline-ui.log`), sesi ulang (`cloud.log`), build (`build.log`), keuangan (`finance.log`), UI (`ui.log`), beban (`load.log`) dan live (`live.log`). Folder ini diabaikan Git.

Hasil di atas berasal dari audit sebelum perbaikan. Lihat [hasil uji ulang](#verifikasi-setelah-perbaikan-lokal) untuk status terbaru.
