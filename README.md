# BUBU STORE ID — Dashboard Penjualan & Keuangan

Dashboard statis untuk mengelola laporan Shopee, master HPP bahan baku per SKU, biaya packing, dan biaya operasional.

## Isi paket

- `index.html` — halaman aplikasi.
- `styles.css` — tampilan responsif untuk laptop dan HP.
- `app.js` — logika dashboard, pembacaan Excel, penyimpanan lokal, HPP, dan perhitungan.
- `template-hpp-bubu.xlsx` — template daftar SKU dan HPP bahan baku.
- `template-hpp-bubu.csv` — template alternatif CSV.

## Workbook Shopee yang didukung

Versi ini mengenali workbook rekonsiliasi BUBU STORE ID dengan sheet:

- `Ringkasan`
- `Laporan Gabungan`
- `Ringkasan Laba`
- `Laporan Laba Bersih`
- `Keciput Ketan`
- `Patokan Modal`
- `Perlu Verifikasi Modal`

Laporan Penghasilan Shopee format lama dengan sheet `Summary` dan `Penghasilan` juga tetap didukung.

### Data yang dibaca dari workbook rekonsiliasi

Aplikasi membaca satu baris per nomor pesanan dari `Laporan Gabungan`, mencocokkan nomor pesanan dengan `Laporan Laba Bersih` dan `Keciput Ketan`, mengambil alasan verifikasi dari `Perlu Verifikasi Modal`, serta menampilkan aturan dari `Patokan Modal` sebagai referensi (bukan HPP).

Dari workbook yang diuji, aplikasi mengenali:

- 593 nomor pesanan pada laporan gabungan.
- 495 baris memiliki `Total Penghasilan`.
- 98 pesanan tidak memiliki `Total Penghasilan`; pesanan ini tetap tampil dalam tabel tetapi tidak masuk perhitungan laba.
- 420 transaksi ditandai pada workbook sumber sebagai perlu verifikasi modal/varian.
- 61 pesanan batal sudah dikecualikan dari workbook sumber.
- 71 catatan penghasilan tidak memiliki pasangan pesanan pada file Orders.
- 4 pesanan Keciput Ketan ditandai sebagai kelompok terpisah dari laporan laba bersih utama.
- Total `Total Penghasilan` yang terbaca: Rp24.094.276.
- Modal packing yang teridentifikasi pada workbook sumber: Rp218.700.
- Workbook sumber mencatat subtotal laba Rp643.132 dari 71 transaksi yang modalnya dapat dipastikan. Angka ini hanya referensi/perbandingan, bukan laba final seluruh toko.

### Perlakuan keuangan

- **HPP aplikasi hanya menghitung bahan baku** dari master SKU yang Anda isi.
- Kolom `Modal Produk` dari workbook sumber tidak otomatis dijadikan HPP. Nilai tersebut hanya ditampilkan sebagai referensi.
- `Modal Packing` adalah biaya terpisah dari HPP. Nilai Rp218.700 yang dibaca merupakan packing yang tersedia pada 71 transaksi dengan modal teridentifikasi, bukan jaminan seluruh transaksi telah memiliki data packing.
- File rekonsiliasi ini tidak memuat rincian biaya platform Shopee secara lengkap. Aplikasi menggunakan `Total Penghasilan` sesuai angka pada workbook dan tidak membuat pengurangan biaya platform tambahan yang tidak didukung oleh rincian file.
- Biaya tenaga kerja, listrik, sewa, iklan, transportasi, dan biaya lain dicatat pada menu **Biaya Usaha**, terpisah dari HPP.
- Estimasi laba belum final sebelum HPP semua SKU/varian yang relevan dilengkapi dan kuantitas diverifikasi.

> Catatan sumber: nama listing pada workbook tidak selalu menunjukkan varian/SKU yang benar-benar dibeli. Contoh kategori `Varian Kedawung 400/500 gram tidak teridentifikasi` tidak ditebak menjadi 400 g atau 500 g. Gunakan laporan rincian pesanan yang berisi SKU variasi bila perlu pemetaan yang akurat.

## Cara menjalankan di komputer

1. Ekstrak seluruh isi ZIP.
2. Buka `index.html` di browser modern.
3. Pastikan koneksi internet aktif saat pertama kali membuka aplikasi karena pustaka pembaca Excel dimuat dari CDN.
4. Buka menu **Impor Shopee**, pilih workbook rekonsiliasi BUBU STORE ID, klik **Proses & impor laporan**, periksa pratinjau, lalu **Konfirmasi impor**.
5. Buka **Produk & HPP** untuk input HPP satu per satu atau unggah `template-hpp-bubu.xlsx` setelah kolom HPP diisi.
6. Periksa **Transaksi Shopee**. Koreksi Qty bila diperlukan.
7. Masukkan biaya di luar bahan baku pada menu **Biaya Usaha**.
8. Unduh **Cadangan data** dari menu Pengaturan secara berkala.

## Cara menerbitkan dengan GitHub Pages

1. Buat repository GitHub **Public**.
2. Upload file aplikasi ke root repository (jangan letakkan `index.html` di dalam folder lain).
3. Buka **Settings → Pages**.
4. Pada **Build and deployment**, pilih **Deploy from a branch**.
5. Pilih branch `main` dan folder `/(root)`, lalu klik **Save**.
6. Tunggu sampai URL Pages muncul pada halaman Settings → Pages.

## Keamanan dan privasi — penting

- Jangan upload workbook keuangan, daftar pelanggan, file backup JSON, password, atau token Shopee ke repository GitHub Public.
- File Excel yang Anda pilih diproses di browser dan tidak diunggah ke server aplikasi ini.
- HPP, biaya usaha, dan laporan yang sudah diimpor disimpan di `localStorage` browser pada perangkat yang digunakan. Data tidak otomatis tersinkron ke perangkat lain.
- Gunakan **Unduh cadangan data** untuk membuat backup dan simpan di tempat privat.
- GitHub Pages hanya meng-host halaman statis. Integrasi API Shopee otomatis/login langsung belum aktif dan memerlukan backend terpisah untuk menyimpan token akses secara aman.

## Teknologi

HTML, CSS, JavaScript, SheetJS (XLSX) melalui CDN, dan penyimpanan `localStorage`.
