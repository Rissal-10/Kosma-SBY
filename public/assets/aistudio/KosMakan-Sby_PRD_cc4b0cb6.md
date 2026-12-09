# Product Requirements Document (PRD)

## KosMakan Sby — Peta Kos dan Tempat Makan untuk Mahasiswa Surabaya

| | |
|---|---|
| **Versi** | 1.0 (draf) |
| **Penulis** | Muhamad Rizaldhani Darmawan |
| **Status** | Draf untuk dikerjakan |
| **Target rilis MVP** | 4 minggu sejak mulai pengerjaan |

---

## 1. Latar belakang

Mahasiswa baru di Surabaya biasanya mencari kos dan tempat makan lewat tanya teman, grup WhatsApp, atau aplikasi umum yang informasinya tersebar, tidak selalu terbaru, dan jarang memperhitungkan **jarak ke kampus masing-masing**. Informasi harga makan murah di sekitar kampus hampir tidak terdokumentasi sama sekali.

> **Catatan validasi:** bagian ini masih berupa asumsi. Sebelum membangun, lakukan survei singkat ke 10 sampai 15 mahasiswa untuk mengonfirmasi masalah (lihat bagian 12).

## 2. Pernyataan masalah

Mahasiswa kesulitan menemukan kos dan tempat makan yang sesuai anggaran dan dekat dengan kampus karena informasi tersebar, tidak seragam, cepat usang, dan tidak bisa difilter berdasarkan jarak ke kampus mereka.

## 3. Tujuan dan non-tujuan

### Tujuan
- **T1.** Pengguna dapat menemukan kos atau tempat makan yang sesuai harga dan jarak dalam waktu kurang dari 2 menit.
- **T2.** Data tumbuh dari kontribusi komunitas dengan kualitas yang terjaga lewat moderasi.
- **T3.** Pengguna dapat langsung melihat rute dari tempat tersebut ke kampus.
- **T4.** Menghasilkan proyek portofolio dengan pengguna dan metrik nyata.

### Non-tujuan (di luar cakupan v1.0)
- Pembayaran, pemesanan kamar, atau transaksi dalam aplikasi.
- Fitur untuk pemilik kos beriklan berbayar.
- Aplikasi native iOS/Android (v1.0 cukup web yang responsif).
- Cakupan di luar Surabaya.

## 4. Pengguna

| Persona | Deskripsi | Kebutuhan utama |
|---|---|---|
| **Maba (mahasiswa baru)** | Baru pindah ke Surabaya, belum kenal area | Kos terjangkau dekat kampus, rasa aman, ulasan terpercaya |
| **Mahasiswa lama** | Mau pindah kos atau cari makan murah | Perbandingan harga, tempat makan hemat, info terbaru |
| **Kontributor** | Mahasiswa yang rajin berbagi info | Cara mudah menambah data dan merasa dihargai |
| **Admin/moderator** | Pengelola (awalnya pembuat proyek) | Antrean moderasi yang cepat, alat untuk menangani laporan |

## 5. User stories

| ID | Sebagai | Saya ingin | Agar |
|---|---|---|---|
| US-01 | Maba | memilih kampus saya dan melihat kos terdekat | tidak jauh dari kampus |
| US-02 | Maba | menyaring kos berdasarkan harga, tipe, dan fasilitas | sesuai anggaran dan kebutuhan |
| US-03 | Mahasiswa | melihat tempat makan di bawah harga tertentu | bisa hemat uang makan |
| US-04 | Mahasiswa | melihat rute dan waktu tempuh ke kampus | tahu kenyamanan perjalanan |
| US-05 | Mahasiswa | membaca ulasan dari mahasiswa lain | percaya pada informasinya |
| US-06 | Kontributor | menambah tempat baru dengan pin di peta dan foto | berbagi info yang saya tahu |
| US-07 | Mahasiswa | melaporkan data yang salah atau usang | informasi tetap akurat |
| US-08 | Mahasiswa | menghubungi pemilik lewat WhatsApp dari halaman detail | cepat bertanya ketersediaan |
| US-09 | Admin | menyetujui atau menolak kiriman baru | kualitas data terjaga |
| US-10 | Admin | melihat dan menangani laporan | data usang atau salah cepat diperbaiki |

## 6. Kebutuhan fungsional

Prioritas: **P0** = wajib MVP, **P1** = penting, bisa menyusul, **P2** = nanti.

### 6.1 Peta dan pencarian
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-01 | Menampilkan peta Surabaya dengan marker berbeda untuk kos dan tempat makan | P0 |
| FR-02 | Marker berdekatan digabung (clustering) pada zoom jauh | P0 |
| FR-03 | Pengguna memilih kampus acuan dari daftar | P0 |
| FR-04 | Filter kos: rentang harga, tipe (putra/putri/campur), fasilitas, jarak maksimal | P0 |
| FR-05 | Filter makan: rentang harga, kategori, halal, jarak maksimal | P0 |
| FR-06 | Urutkan hasil berdasarkan jarak, harga, atau rating | P0 |
| FR-07 | Beralih antara tampilan peta dan daftar | P0 |
| FR-08 | Pencarian berdasarkan nama atau area | P1 |

### 6.2 Detail dan rute
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-09 | Halaman detail: foto, harga, fasilitas, alamat, peta mini, rating | P0 |
| FR-10 | Tombol hubungi lewat WhatsApp (tautan `wa.me`) | P0 |
| FR-11 | Tombol rute: tampilkan garis rute, jarak, dan estimasi waktu | P0 |
| FR-12 | Cadangan: tombol buka rute di Google Maps (deep link) | P0 |
| FR-13 | Penanda "Terakhir diverifikasi" dan "Mungkin usang" (>90 hari) | P1 |

### 6.3 Kontribusi dan moderasi
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-14 | Login dengan Google | P0 |
| FR-15 | Formulir tambah tempat (jenis, pin peta, detail, hingga 5 foto) | P0 |
| FR-16 | Kiriman baru berstatus `pending` sampai disetujui admin | P0 |
| FR-17 | Dashboard admin: setujui, tolak (dengan alasan), edit, hapus | P0 |
| FR-18 | Tombol lapor pada setiap listing dan antrean laporan di admin | P1 |
| FR-19 | Usulan perubahan pada listing yang sudah ada | P1 |
| FR-20 | Batas jumlah kiriman per pengguna per hari | P1 |

### 6.4 Ulasan dan kepercayaan
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-21 | Rating 1–5 dan komentar; satu ulasan per pengguna per tempat | P1 |
| FR-22 | Lencana "Mahasiswa terverifikasi" untuk email `.ac.id` | P1 |
| FR-23 | Simpan favorit | P2 |
| FR-24 | Bandingkan 2–3 kos berdampingan | P2 |

## 7. Kebutuhan non-fungsional

| Aspek | Target |
|---|---|
| **Performa** | Halaman peta terbuka < 3 detik pada koneksi 4G; hasil filter < 1 detik |
| **Responsif** | Dioptimalkan untuk layar HP (mayoritas pengguna mahasiswa lewat HP) |
| **Keamanan** | Row Level Security di database; validasi input; kunci API tidak terekspos di klien |
| **Privasi** | Kumpulkan data seminimal mungkin; halaman kebijakan privasi; nomor pemilik hanya sebagai tautan WhatsApp |
| **Aksesibilitas** | Kontras warna cukup, label pada kontrol, dapat dipakai dengan keyboard |
| **Ketersediaan** | Target wajar untuk proyek komunitas; ada cadangan saat API rute gagal |
| **Biaya** | Berjalan di tier gratis pada skala awal |

## 8. Alur utama pengguna

**Alur pencarian:** buka aplikasi → pilih kampus → atur filter harga dan jarak → lihat marker dan daftar → buka detail → cek ulasan → klik rute atau hubungi lewat WhatsApp.

**Alur kontribusi:** login → klik "Tambah tempat" → pilih jenis → taruh pin di peta → isi detail → unggah foto → kirim → status menunggu moderasi → notifikasi disetujui atau ditolak.

**Alur moderasi:** admin buka antrean → lihat kiriman dan foto → setujui, tolak dengan alasan, atau edit → listing tayang.

## 9. Arsitektur teknis (ringkas)

Frontend Next.js + TypeScript + Tailwind, peta MapLibre GL JS dengan tile OpenStreetMap. Backend memakai Supabase: PostgreSQL + PostGIS untuk data dan query jarak, Auth (Google), Storage untuk foto, dan Row Level Security. Rute memakai OpenRouteService atau OSRM dengan cadangan deep link Google Maps. Deploy ke Vercel. Skema database lengkap ada di dokumen **KosMakan-Sby_Panduan-Detail.md**.

## 10. Metrik keberhasilan

Metrik diukur pada 4 minggu pertama setelah rilis. **Angka target di bawah hanyalah usulan awal; sesuaikan setelah tahu ukuran komunitas yang bisa kamu jangkau.**

| Metrik | Definisi | Target usulan |
|---|---|---|
| Jumlah listing disetujui | Total `approved` | ≥ 100 |
| Kontributor aktif | Pengguna yang mengirim ≥ 1 listing | ≥ 20 |
| Pengguna aktif mingguan | Pengguna unik per minggu | ≥ 100 |
| Rasio pencarian ke detail | Sesi yang membuka ≥ 1 halaman detail | ≥ 50% |
| Klik hubungi atau rute | Klik WhatsApp atau rute per sesi | ≥ 20% |
| Waktu moderasi | Rata-rata dari kirim ke tayang | < 24 jam |
| Kualitas data | Porsi listing dengan foto dan harga lengkap | ≥ 80% |

## 11. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Data awal kosong (cold start) | Aplikasi tampak mati | Isi 50–100 listing sendiri di satu area kampus sebelum rilis |
| Kontribusi rendah | Data stagnan | Permudah formulir, ajak teman, apresiasi kontributor |
| Data palsu atau spam | Kepercayaan turun | Moderasi, batas kiriman, tombol lapor |
| Data cepat usang | Informasi menyesatkan | Penanda verifikasi, ajakan verifikasi ulang |
| Kuota API rute habis | Fitur rute mati | Cache dan cadangan deep link |
| Isu privasi nomor kontak | Keluhan pemilik | Hanya tautan WhatsApp, mekanisme hapus data atas permintaan |
| Kehabisan waktu | MVP tidak selesai | Patuhi prioritas P0; tunda P1 dan P2 |

## 12. Validasi dan riset awal (lakukan sebelum coding)

Tanyakan ke 10–15 mahasiswa: (1) Bagaimana kamu mencari kos atau tempat makan sekarang? (2) Apa yang paling menyulitkan? (3) Informasi apa yang paling kamu butuhkan sebelum memutuskan? (4) Apakah kamu mau menambahkan data kalau mudah? (5) Siapa yang kamu percayai ulasannya? Rangkum hasilnya dalam satu halaman dan gunakan untuk menyesuaikan prioritas fitur.

## 13. Rencana rilis (roadmap)

| Minggu | Fokus | Hasil |
|---|---|---|
| 1 | Fondasi | Repo, Supabase + PostGIS, peta dengan data seed, login Google |
| 2 | Pencarian | Filter harga, tipe, fasilitas, jarak; daftar; halaman detail; WhatsApp |
| 3 | Kontribusi | Formulir tambah tempat, moderasi admin, rute, lapor, ulasan |
| 4 | Peluncuran | Isi data, uji coba pengguna, perbaikan, analitik, deploy, README, studi kasus |

Setelah MVP: P1 yang tersisa, kemudian P2 (favorit, bandingkan, PWA, perluasan ke kampus lain).

## 14. Pertanyaan terbuka

1. Kampus mana yang masuk pada rilis awal selain UNESA?
2. Apakah perlu verifikasi pemilik kos, atau cukup moderasi admin?
3. Apakah pemilik perlu diberi tahu saat tempatnya masuk daftar? Bagaimana cara minta izinnya?
4. Layanan rute mana yang dipakai sebagai utama (OpenRouteService atau OSRM) setelah dicoba kuota dan akurasinya?
5. Perlu atau tidak ulasan anonim?

## 15. Lampiran

- **KosMakan-Sby_Panduan-Detail.md**: penjelasan fitur, teknologi, skema SQL, struktur folder, strategi cold start, dan cara mengemas untuk portofolio.
