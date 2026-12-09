# KosMakan Sby — Panduan Detail Proyek

> Peta kos dan tempat makan murah untuk mahasiswa Surabaya. Data dari komunitas (crowdsourcing), bisa difilter berdasarkan harga dan jarak ke kampus, lengkap dengan rute.
>
> Nama di atas hanya nama kerja. Ganti kapan saja.

---

## 1. Kenapa proyek ini bagus untuk portofolio

Kebanyakan portofolio mahasiswa berisi aplikasi yang tidak pernah dipakai siapa pun. Proyek ini berbeda karena punya **masalah nyata** (cari kos dan makan murah itu pasti dialami tiap mahasiswa baru), **pengguna nyata** (teman satu kampus), dan **angka nyata** yang bisa dipamerkan saat wawancara: jumlah listing, pengguna aktif, kontribusi per minggu.

Skill yang terlihat dari proyek ini: fullstack (frontend, backend, database), data geospasial (PostGIS), autentikasi, upload dan moderasi konten, deploy, dan product thinking (PRD, metrik, riset pengguna).

## 2. Ringkasan produk

| Aspek | Keputusan |
|---|---|
| Target pengguna | Mahasiswa baru dan lama di Surabaya (awal: UNESA, lalu kampus lain) |
| Konten | Dua jenis tempat: **kos** dan **tempat makan** |
| Sumber data | Kontribusi pengguna, dimoderasi admin |
| Fitur kunci | Peta, filter harga dan jarak ke kampus, rute, ulasan, kontribusi listing |
| Monetisasi | Tidak ada (ini proyek portofolio dan komunitas) |

## 3. Fitur secara detail

### 3.1 Peta dan pencarian
Halaman utama menampilkan peta Surabaya dengan marker berwarna (kos dan makan berbeda). Marker yang berdekatan digabung (clustering) agar peta tidak penuh. Ada tombol beralih ke tampilan daftar untuk layar kecil.

Filter untuk **kos**: rentang harga per bulan, tipe (putra/putri/campur), fasilitas (AC, kamar mandi dalam, WiFi, parkir motor, dapur), dan jarak maksimal ke kampus yang dipilih.
Filter untuk **makan**: rentang harga per porsi, kategori (nasi, mie, kopi, dll), halal, dan jarak.

Pengguna memilih **kampus acuan** dari daftar. Setelah itu semua tempat menampilkan jarak ke kampus tersebut, dan hasil bisa diurutkan dari yang terdekat.

### 3.2 Halaman detail
Foto (maks. 5), harga, fasilitas, alamat, peta mini, tombol hubungi pemilik lewat WhatsApp, rata-rata rating, daftar ulasan, dan label **"Terakhir diverifikasi: tanggal"**. Ada tombol Lapor jika data salah atau sudah tidak berlaku.

### 3.3 Rute
Tombol **"Rute ke kampus"** menampilkan garis rute di peta beserta estimasi jarak dan waktu (jalan kaki dan berkendara). Sebagai cadangan, sediakan tombol yang membuka Google Maps lewat deep link, sehingga fitur tetap berfungsi walau kuota API rute habis.

### 3.4 Kontribusi (crowdsourcing)
Pengguna yang sudah login bisa menambah tempat lewat formulir bertahap: pilih jenis, taruh pin di peta (lebih akurat daripada mengetik alamat), isi detail, unggah foto. Listing baru masuk status **menunggu moderasi**, lalu admin menyetujui atau menolak dengan alasan. Pengguna bisa juga mengusulkan perubahan pada listing yang sudah ada.

### 3.5 Ulasan dan kepercayaan
Rating 1 sampai 5 dengan komentar singkat. Satu pengguna hanya boleh satu ulasan per tempat. Pengguna dengan email kampus (`.ac.id`) mendapat lencana **"Mahasiswa terverifikasi"** supaya ulasan lebih dipercaya. Listing yang tidak diverifikasi lebih dari 90 hari diberi penanda **"Mungkin sudah usang"**.

### 3.6 Fitur tambahan (setelah MVP)
Simpan favorit, bandingkan dua sampai tiga kos berdampingan, mode gelap, papan peringkat kontributor, dan PWA agar bisa dipasang di HP.

## 4. Arsitektur dan teknologi

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Frontend | Next.js + TypeScript + Tailwind | Kamu sudah familiar dengan React/TypeScript; Next.js memudahkan SEO dan deploy |
| Peta | MapLibre GL JS + tile OpenStreetMap | Gratis, tanpa kartu kredit, performa baik |
| Database | Supabase (PostgreSQL + PostGIS) | Auth, storage, dan row-level security sudah tersedia; kamu pernah memakai Supabase |
| Geospasial | PostGIS (`ST_DWithin`, `ST_Distance`) | Query "dalam radius X meter dari kampus" cepat dan akurat |
| Rute | OpenRouteService atau OSRM, cadangan deep link Google Maps | Ada tier gratis; cadangan menjaga fitur tetap hidup |
| Penyimpanan foto | Supabase Storage, kompres di sisi klien | Hemat kuota |
| Deploy | Vercel (frontend) + Supabase (backend) | Gratis untuk skala awal; proyek Supabase tier gratis bisa dijeda bila lama tidak aktif, jadi cek berkala |
| Analitik | Plausible atau PostHog | Untuk mengukur metrik di PRD |

> Catatan: periksa batas kuota tier gratis tiap layanan saat mulai mengerjakan, karena bisa berubah.

## 5. Rancangan database (ringkas)

```sql
create extension if not exists postgis;

create table campuses (
  id serial primary key,
  name text not null,
  location geography(point, 4326) not null
);

create table places (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('kos', 'food')),
  name text not null,
  address text,
  location geography(point, 4326) not null,
  price_min int,              -- kos: per bulan, food: per porsi
  price_max int,
  contact_wa text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_by uuid references auth.users(id),
  last_verified_at timestamptz default now(),
  created_at timestamptz default now()
);
create index places_location_idx on places using gist (location);

create table kos_details (
  place_id uuid primary key references places(id) on delete cascade,
  gender text check (gender in ('putra', 'putri', 'campur')),
  facilities text[],          -- ['ac','km_dalam','wifi','parkir']
  rooms_available int
);

create table food_details (
  place_id uuid primary key references places(id) on delete cascade,
  category text,
  is_halal boolean,
  open_hours text
);

create table place_photos (
  id uuid primary key default gen_random_uuid(),
  place_id uuid references places(id) on delete cascade,
  url text not null
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  place_id uuid references places(id) on delete cascade,
  user_id uuid references auth.users(id),
  rating int check (rating between 1 and 5),
  comment text,
  created_at timestamptz default now(),
  unique (place_id, user_id)   -- satu ulasan per pengguna per tempat
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  place_id uuid references places(id) on delete cascade,
  reporter_id uuid references auth.users(id),
  reason text not null,
  resolved boolean default false
);
```

Contoh query utama, kos dalam radius 2 km dari kampus dengan harga maksimal Rp1.000.000:

```sql
select p.*, ST_Distance(p.location, c.location) as jarak_m
from places p, campuses c
where c.id = :campus_id
  and p.type = 'kos'
  and p.status = 'approved'
  and p.price_min <= 1000000
  and ST_DWithin(p.location, c.location, 2000)
order by jarak_m;
```

Aktifkan **Row Level Security**: semua orang boleh membaca listing berstatus `approved`; hanya pembuat yang boleh melihat listing `pending` miliknya; hanya admin yang boleh mengubah status.

## 6. Struktur folder (saran)

```
kosmakan-sby/
├─ app/                     # halaman Next.js (peta, detail, kontribusi, admin)
├─ components/              # Map, FilterPanel, PlaceCard, ReviewList, ...
├─ lib/                     # supabase client, helper jarak, helper rute
├─ supabase/
│  ├─ migrations/           # file SQL skema di atas
│  └─ seed.sql              # data awal kampus dan contoh listing
├─ docs/                    # PRD, studi kasus, screenshot
└─ README.md
```

## 7. Rencana pengerjaan 4 minggu

**Minggu 1: fondasi.** Setup repo, Supabase, dan skema. Peta tampil dengan marker dari data seed. Login Google. Daftar kampus.

**Minggu 2: inti pencarian.** Filter harga, tipe, fasilitas, dan jarak ke kampus. Tampilan daftar dan halaman detail. Tombol WhatsApp.

**Minggu 3: kontribusi dan kepercayaan.** Formulir tambah tempat dengan pin peta dan unggah foto. Antrean moderasi untuk admin. Ulasan dan rating. Fitur rute dan tombol lapor.

**Minggu 4: peluncuran.** Isi data awal, uji dengan 5 sampai 10 teman, perbaiki bug dan tampilan mobile, pasang analitik, deploy, tulis README dan studi kasus, lalu sebarkan.

## 8. Strategi mengatasi "cold start" (data awal kosong)

Aplikasi crowdsourcing mati kalau kosong, jadi sebelum rilis **isi sendiri 50 sampai 100 listing** di sekitar satu kampus dulu (misalnya area UNESA Ketintang), dengan survei langsung dan bantuan teman satu angkatan. Fokus satu area lebih baik daripada tersebar tipis di seluruh Surabaya.

Setelah itu sebarkan lewat grup WhatsApp angkatan dan organisasi, poster QR di kampus, dan program kecil "kontributor teraktif bulan ini". Libatkan satu atau dua teman dari kampus lain sebagai perwakilan untuk memperluas cakupan.

Hindari mengambil data dengan scraping dari situs kos lain. Biasanya melanggar ketentuan layanan mereka dan tidak baik untuk reputasi portofolio.

## 9. Risiko dan etika

| Risiko | Cara menangani |
|---|---|
| Data palsu atau iklan nakal | Moderasi sebelum tayang, tombol lapor, batasi jumlah submit per hari |
| Nomor kontak pemilik tersebar | Hanya tampilkan sebagai tombol WhatsApp, minta izin pemilik bila memungkinkan |
| Foto tidak pantas atau berisi orang | Aturan unggah foto yang jelas, moderasi manual |
| Data usang | Penanda "terakhir diverifikasi", ajakan verifikasi ulang |
| Kuota API habis | Cadangan deep link, caching hasil rute |
| Privasi pengguna | Kumpulkan data seminimal mungkin, siapkan halaman kebijakan privasi sederhana |

## 10. Cara mengemas untuk portofolio dan magang

Buat repo GitHub dengan README yang memuat tangkapan layar, tautan demo, dan diagram arsitektur. Tulis **studi kasus satu halaman**: masalah, riset singkat (survei 10 teman), keputusan desain, tantangan teknis (misalnya cold start dan query geospasial), dan hasil berupa angka. Saat wawancara, cerita tentang pengguna nyata dan keputusan yang kamu ambil jauh lebih meyakinkan daripada daftar teknologi.

Contoh kalimat untuk CV: *"Membangun platform peta kos dan tempat makan untuk mahasiswa Surabaya (Next.js, Supabase/PostGIS); X listing dan Y pengguna aktif dalam Z minggu."* Isi X, Y, Z dengan angka asli setelah peluncuran.

## 11. Langkah pertama yang bisa dikerjakan hari ini

1. Buat repo dan proyek Supabase, aktifkan PostGIS.
2. Jalankan skema SQL di atas.
3. Tampilkan peta MapLibre dengan 5 marker dummy.
4. Survei cepat ke 10 teman: "Apa yang paling menyulitkan saat cari kos?" Simpan jawabannya untuk studi kasus.
