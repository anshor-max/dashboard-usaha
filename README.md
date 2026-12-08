# Dashboard Usaha — Shopee, HPP Bahan Baku, dan Biaya Operasional

Versi awal web statis untuk mengelola laporan keuangan toko. Cocok dipasang di GitHub Pages tanpa server/backend.

## Fitur

- Impor laporan Excel Shopee **Penghasilan / Income Sudah Dilepas** (`.xlsx`, `.xls`, `.csv`).
- Membaca sheet `Summary` dan `Penghasilan` secara otomatis.
- Ringkasan pendapatan, total pengeluaran Shopee, dana dilepas, rincian biaya, HPP bahan baku, biaya usaha, dan estimasi laba bersih.
- Input HPP bahan baku per SKU atau ID Produk secara manual.
- Impor daftar SKU + HPP dari Excel/CSV; tersedia template CSV.
- Koreksi kuantitas per baris SKU karena laporan Penghasilan Shopee yang digunakan tidak memuat kuantitas.
- Pencatatan biaya operasional terpisah dari HPP.
- Simulasi harga jual dengan persentase biaya yang dapat diubah.
- Ekspor dan pemulihan backup JSON.
- Data diproses di browser dan disimpan di `localStorage` perangkat yang digunakan.

## Jalankan di komputer

1. Unduh dan ekstrak ZIP.
2. Buka `index.html` di Chrome, Edge, atau Firefox.
3. Pastikan koneksi internet tersedia saat pertama kali membuka halaman agar library SheetJS dari jsDelivr dapat dimuat untuk membaca file Excel.
4. Buka **Impor Shopee**, pilih laporan `Income_sudah_dilepas...xlsx`, lalu klik proses dan konfirmasi impor.
5. Buka **Produk & HPP** untuk mengisi HPP bahan baku per SKU atau ID Produk.
6. Masukkan biaya lain melalui **Biaya Usaha**. Biaya ini tidak akan ditambahkan ke HPP.

## Deploy ke GitHub Pages

1. Login ke GitHub, buat repository baru (contoh: `dashboard-usaha`).
2. Ekstrak ZIP ini di komputer.
3. Upload `index.html`, `styles.css`, `app.js`, `README.md`, dan `template-hpp-sku.csv` ke root repository. Jangan upload laporan keuangan toko atau backup JSON ke repository publik.
4. Buka **Settings → Pages** pada repository.
5. Pada **Build and deployment**, pilih **Deploy from a branch**.
6. Pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.
7. Tunggu GitHub Pages menampilkan URL situs di bagian Pages. Buka URL tersebut.

## Format file HPP

Header yang dikenali:

- `SKU` (boleh tidak ada bila memakai ID Produk)
- `ID Produk` (opsional)
- `Nama Produk` (opsional)
- `HPP Bahan Baku` (wajib, nominal rupiah per unit)

Contoh:

| SKU | ID Produk | Nama Produk | HPP Bahan Baku |
|---|---|---|---:|
| SKU-ABC-01 | 23136022304 | Produk ABC 400 gram | 12500 |

## Logika keuangan

- **Total Pendapatan**: diambil dari `Summary` Shopee.
- **Biaya Shopee**: total pengeluaran pada `Summary`; rincian biaya ditampilkan per kelompok.
- **Dana dilepas**: diambil dari `Summary` Shopee.
- **HPP**: hanya `kuantitas × HPP bahan baku per unit` dari daftar produk. Tidak mencakup tenaga kerja, kemasan, listrik, sewa, iklan, admin, atau ongkir.
- **Biaya usaha lainnya**: dicatat manual dan dipisahkan dari HPP.
- **Estimasi laba bersih**: `Total Pendapatan − Biaya Shopee − HPP bahan baku − Biaya usaha lainnya`.

### Batasan data Shopee saat ini

Laporan Penghasilan yang dicontohkan memuat 495 baris `Order`, 504 baris `Sku`, dan 7 nilai `ID Produk` unik. File tersebut tidak memiliki kolom kuantitas dan memakai `ID Produk`, bukan SKU variasi. Karena itu, versi awal memberi nilai Qty 1 sebagai asumsi pada setiap baris SKU; pengguna perlu mengoreksi Qty atau mengimpor laporan rincian pesanan yang memiliki kuantitas. HPP per variasi akan lebih tepat bila master HPP memakai SKU variasi yang sama dengan laporan pesanan.

## Koneksi Shopee langsung

Versi ini menyediakan tautan ke Seller Centre dan impor Excel. Login otomatis/sinkronisasi langsung belum diaktifkan. Integrasi API langsung membutuhkan aplikasi Shopee Open Platform, otorisasi penjual, dan backend aman untuk menyimpan `partner_key`/token. Jangan pernah menaruh secret API di JavaScript frontend atau repository publik.

## Privasi dan penyimpanan

- Excel dibaca di browser; tidak diunggah ke backend aplikasi ini.
- Data tersimpan di browser yang sama. Hapus data browser dapat menghapus data aplikasi.
- Gunakan **Pengaturan → Unduh cadangan data** untuk membuat backup berkala.
- Jangan memasukkan laporan keuangan atau file backup ke repository GitHub publik.
