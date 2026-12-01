# Product Requirements Document (PRD)

**Project Title:** Enhancement Point of sales system for a small business  
**Document Version:** 1.0  
**Last Updated:** Oktober 22 2026  
**Author:** Jonathan, Johan, Leonardo, Yoan

## 1. Objective

Membangun sistem terintegrasi untuk mencatat dan memantau pemasukan serta pengeluaran harian toko, sekaligus mengelola dan mengawasi pergerakan stok barang secara berkala guna meningkatkan kontrol operasional dan keuangan toko.

## 2. Background

Belum optimalnya pengelolaan dan pemantauan pergerakan barang serta kondisi keuangan toko. Pemilik toko mengalami kesulitan dalam mengetahui jumlah stok barang yang tersedia, memantau barang masuk dan keluar, serta mengidentifikasi barang yang paling banyak terjual maupun yang kurang diminati oleh pelanggan, serta pencatatan pemasukan dan pengeluaran yang belum terkelola dengan baik menyebabkan pemilik toko kesulitan dalam mengetahui kondisi keuangan secara menyeluruh.

## 3. Scope

### 3.1 In-Scope

- Manajemen data barang.
- Pencatatan pergerakan stok barang.
- Pencatatan pemasukan dan pengeluaran.
- Laporan dan analisis penjualan.
- Riwayat dan rekapan data penjualan serta stok.

### 3.2 Out-of-scope

- Pengembangan tampilan UI/UX yang ramah pengguna.
- Peringatan stok barang yang menipis/tersisa sedikit.

## 4. Stakeholders

- **Product Management:** Leo.
- **Engineering:** Joe, Johan, Yoan.
- **Design:** Joe, Leo, Johan, Yoan.
- **Support:** Mitra.

## 5. Requirements

### 5.1 Functional Requirements

#### 5.1.1 Manajemen Data Barang

- **FR1.1** Implementasi penambahan data barang.
- **FR1.2** Implementasi penghapusan data barang.
- **FR1.3** Implementasi pengubahan data barang.
- **FR1.4** Implementasi melihat detail data barang.
- **FR1.5** Implementasi pencarian data barang berdasarkan kode/nama.
- **FR1.6** Implementasi sistem peringatan stok yang menipis/sedikit.

#### 5.1.2 Pencatatan Pergerakan Barang

- **FR2.1** Implementasi pencatatan barang masuk.
- **FR2.2** Implementasi pencatatan barang keluar.
- **FR2.3** Implementasi perbaruan stok.
- **FR2.4** Implementasi riwayat pergerakan stok.

#### 5.1.3 Pencatatan Pemasukan dan Pengeluaran

- **FR3.1** Implementasi pencatatan penjualan.
- **FR3.2** Implementasi pencatatan pengeluaran.
- **FR3.3** Implementasi perhitungan total selisih keuangan antara dua periode.
- **FR3.4** Implementasi riwayat transaksi keuangan.

#### 5.1.4 Laporan dan Analisis Penjualan

- **FR4.1** Implementasi sistem laporan penjualan di dalam periode yang dipilih.
- **FR4.2** Implementasi detail penjualan barang.
- **FR4.3** Implementasi filter periode laporan yang dapat dipilih oleh pengguna.

#### 5.1.5 Riwayat dan Rekapan Data Penjualan serta Stok

- **FR5.1** Implementasi daftar riwayat transaksi.
- **FR5.2** Implementasi filter dan pencarian riwayat transaksi.
- **FR5.3** Implementasi rekapan data stok.
- **FR5.4** Implementasi rekapan data keuangan.

### 5.2 Non-Functional Requirements

#### 5.2.1 Performance

- **NFR1.1** Aplikasi dapat berjalan menggunakan sumber daya yang minimum < 1GB RAM.
- **NFR1.2** Aplikasi dapat menyimpan data penjualan, stock <= 300ms.
- **NFR1.3** Aplikasi dapat dibuka <= 2 detik.

#### 5.2.2 Scalability

- **NFR2.1** Penambahan tabel/column baru dalam database dapat dilakukan tanpa melakukan perubahan major ke database.
- **NFR2.2** Aplikasi harus dapat memproses minimal 50.000 data penjualan dengan 5.000 stok barang tanpa mengurangi performa aplikasi secara signifikan.

#### 5.2.3 Security

- **NFR3.1** Database Integrity menghindari input data parsial masuk ke dalam database.
- **NFR3.2** Error handling aplikasi tidak menampilkan data sensitif jika terjadi error di dalam aplikasi.
- **NFR3.3** Aplikasi mencatat atau menyimpan perubahan data agar setiap perubahan dapat dijelajahi saat terjadi masalah.

### 5.3 User Stories

- **US01** Sebagai pemilik toko saya ingin melihat ringkasan kondisi stok agar dapat mengambil keputusan dengan cepat.
- **US02** Sebagai pemilik toko saya ingin mencari dan memfilter transaksi agar dapat melihat transaksi sebelumnya dengan mudah.
- **US03** Sebagai pemilik toko, saya ingin mengetahui kapan dilakukan perubahan data agar aktivitas penting dalam sistem dapat ditelusuri.

## 6. Technical Requirements

### 6.1 Tauri

- Menyediakan framework yang dapat digunakan untuk membangun aplikasi desktop native menggunakan teknologi web.
- Dibanding dengan framework serupa Tauri memiliki keunggulan yaitu ukuran bundle aplikasi lebih kecil serta penggunaan RAM yang minimum.

### 6.2 React

- Penggunaan component base yang digunakan dalam React dapat mempercepat pembangunan serta pemeliharaan aplikasi.

### 6.3 Rust

- Penggunaan Rust sebagai backend aplikasi yang memungkinkan aplikasi untuk mengakses file sistem serta terhubung ke database lokal seperti SQLite.

### 6.4 SQLite

- Database yang bersifat tabular dan dapat menjaga integritas dari data itu sendiri.
- Memungkinkan aplikasi menggunakan database tanpa koneksi internet ataupun server.

## 7. Success Metrics

- Waktu yang dibutuhkan untuk menginput data transaksi berkurang minimal 50% dibandingkan dengan pencatatan secara manual.
- Waktu yang dibutuhkan untuk merekap transaksi berkurang minimal 70% dibandingkan dengan proses rekapitulasi secara manual.
- Waktu yang dibutuhkan untuk mengetahui dan merekap jumlah stok barang berkurang minimal 40% dibandingkan dengan pencatatan secara manual.

## 8. Timeline

### Phase 1: Research & Planning (Minggu 1–4)

- Analisis permasalahan.
- Perancangan PRD.
- Perancangan tampilan UI/UX.
- Perancangan tabel Kanban.
- Perancangan database.

### Phase 2: Development (Minggu 5–10)

- Implementasi perancangan database.
- Implementasi pembuatan tampilan depan (Frontend).
- Implementasi pembuatan backend.
- Integrasi backend dengan database.
- Integrasi backend dengan tampilan depan.

### Phase 3: Testing & Optimization (Minggu 11–13)

- User acceptance testing (UAT).
- Performance and scalability testing.
- Optimisasi aplikasi berdasarkan umpan balik pengguna.

### Phase 4: Deployment & Monitoring (Minggu 14–16)

- Monitoring performa dan melakukan peningkatan aplikasi.
- Melakukan maintenance aplikasi.

## 9. Risks and Mitigations

- **Risk:** Kehilangan data akibat terjadi error di aplikasi atau tidak sengaja melakukan penghapusan database.  
  **Mitigation:** Melakukan backup database secara rutin setiap minggu.

- **Risk:** Performa aplikasi menurun sejalan dengan bertambah banyaknya data yang telah disimpan.  
  **Mitigation:** Optimasi query database dan melakukan performance testing dengan menggunakan data skala besar.

- **Risk:** Pengguna sulit dalam beradaptasi dengan sistem baru.  
  **Mitigation:** Optimasi tampilan yang mudah dimengerti serta melakukan pengembangan berdasarkan umpan balik pengguna.
