import 'dotenv/config';
import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { campuses, foodDetails, kosDetails, placePhotos, places } from './schema.ts';

const SEED_CAMPUSES = [
  {
    code: 'ITS',
    name: 'Institut Teknologi Sepuluh Nopember (ITS)',
    shortName: 'ITS Sukolilo',
    area: 'Keputih / Sukolilo',
    lat: -7.282356,
    lng: 112.794925,
  },
  {
    code: 'UNAIR_B',
    name: 'Universitas Airlangga Kampus B',
    shortName: 'UNAIR B',
    area: 'Gubeng / Airlangga',
    lat: -7.272089,
    lng: 112.758619,
  },
  {
    code: 'UNAIR_C',
    name: 'Universitas Airlangga Kampus C',
    shortName: 'UNAIR C',
    area: 'Mulyorejo',
    lat: -7.266389,
    lng: 112.784444,
  },
  {
    code: 'UNESA_KET',
    name: 'Universitas Negeri Surabaya (UNESA) Ketintang',
    shortName: 'UNESA Ketintang',
    area: 'Ketintang',
    lat: -7.315025,
    lng: 112.728558,
  },
  {
    code: 'UNESA_LID',
    name: 'Universitas Negeri Surabaya (UNESA) Lidah Wetan',
    shortName: 'UNESA Lidah',
    area: 'Lidah Wetan',
    lat: -7.301645,
    lng: 112.672521,
  },
  {
    code: 'UPN',
    name: 'UPN Veteran Jawa Timur',
    shortName: 'UPN Rungkut',
    area: 'Gunung Anyar / Rungkut',
    lat: -7.333572,
    lng: 112.788547,
  },
  {
    code: 'UBAYA',
    name: 'Universitas Surabaya (UBAYA) Tenggilis',
    shortName: 'UBAYA Tenggilis',
    area: 'Tenggilis Mejoyo',
    lat: -7.320415,
    lng: 112.767885,
  },
  {
    code: 'PETRA',
    name: 'Universitas Kristen Petra',
    shortName: 'UK Petra',
    area: 'Siwalankerto',
    lat: -7.339522,
    lng: 112.737618,
  },
];

interface SeedPlace {
  type: 'kos' | 'food';
  name: string;
  address: string;
  area: string;
  description: string;
  lat: number;
  lng: number;
  priceMin: number;
  priceMax: number;
  contactWa: string | null;
  photo: string;
  kosDetail?: {
    gender: 'putra' | 'putri' | 'campur';
    facilities: string[];
    roomsAvailable: number;
  };
  foodDetail?: {
    category: 'nasi' | 'mie' | 'penyetan' | 'soto_rawon' | 'kopi_warkop' | 'warteg';
    isHalal: boolean;
    openHours: string;
    signatureMenu: string;
  };
}

const SEED_PLACES: SeedPlace[] = [
  {
    type: 'kos',
    name: 'Kos Putri Keputih Asri',
    address: 'Jl. Keputih Tegal Timur Gang II No. 14, Sukolilo',
    area: 'Keputih',
    description:
      'Kos putri bersih dan tenang, jalan kaki 7 menit ke gerbang ITS. Lingkungan aman dengan CCTV 24 jam dan dapur bersama.',
    lat: -7.287412,
    lng: 112.800145,
    priceMin: 850000,
    priceMax: 1250000,
    contactWa: '6281234567801',
    photo: '/src/assets/images/kos_putri_minimalis_1796822981472.jpg',
    kosDetail: {
      gender: 'putri',
      facilities: ['WiFi', 'AC', 'Kamar Mandi Dalam', 'Dapur Bersama', 'CCTV'],
      roomsAvailable: 3,
    },
  },
  {
    type: 'kos',
    name: 'Kos Putra Ketintang Residence',
    address: 'Jl. Ketintang Madya III No. 28, Gayungan',
    area: 'Ketintang',
    description:
      'Kos putra dekat UNESA Ketintang & Telkom Surabaya. Kamar lega ber-AC, parkir motor luas, akses gerbang 24 jam.',
    lat: -7.317682,
    lng: 112.726114,
    priceMin: 950000,
    priceMax: 1400000,
    contactWa: '6281234567802',
    photo: '/src/assets/images/kos_ketintang_ac_1796822979749.jpg',
    kosDetail: {
      gender: 'putra',
      facilities: ['WiFi', 'AC', 'Kamar Mandi Dalam', 'Parkir Motor', 'Akses 24 Jam'],
      roomsAvailable: 2,
    },
  },
  {
    type: 'kos',
    name: 'Kos Ekonomis Gubeng Airlangga',
    address: 'Jl. Airlangga Gang IV No. 9, Gubeng',
    area: 'Airlangga',
    description:
      'Kos hemat favorit mahasiswa UNAIR Kampus B. Bersih, rapi, sudah termasuk listrik standar & WiFi kencang.',
    lat: -7.274115,
    lng: 112.756218,
    priceMin: 600000,
    priceMax: 850000,
    contactWa: '6281234567803',
    photo: '/src/assets/images/kos_ekonomis_bersih_1796822982716.jpg',
    kosDetail: {
      gender: 'campur',
      facilities: ['WiFi', 'Parkir Motor', 'Dapur Bersama'],
      roomsAvailable: 4,
    },
  },
  {
    type: 'kos',
    name: 'Kos Putri Mulyorejo Minimalis',
    address: 'Jl. Mulyorejo Utara No. 41, Mulyorejo',
    area: 'Mulyorejo',
    description:
      'Dekat UNAIR Kampus C dan Galaxy Mall. Bangunan baru, kamar terang dengan jendela besar dan lemari full set.',
    lat: -7.269254,
    lng: 112.787312,
    priceMin: 1100000,
    priceMax: 1550000,
    contactWa: '6281234567804',
    photo: '/src/assets/images/kos_putri_minimalis_1796822981472.jpg',
    kosDetail: {
      gender: 'putri',
      facilities: ['WiFi', 'AC', 'Kamar Mandi Dalam', 'CCTV', 'Kulkas Bersama'],
      roomsAvailable: 2,
    },
  },
  {
    type: 'kos',
    name: 'Kos Rungkut Madya Dekat UPN',
    address: 'Jl. Rungkut Madya Gang II No. 18, Gunung Anyar',
    area: 'Rungkut',
    description:
      'Jalan kaki 5 menit ke UPN Veteran Jatim. Banyak warung makan murah di sekitar gang, cocok buat mahasiswa baru.',
    lat: -7.331812,
    lng: 112.785921,
    priceMin: 650000,
    priceMax: 950000,
    contactWa: '6281234567805',
    photo: '/src/assets/images/kos_ekonomis_bersih_1796822982716.jpg',
    kosDetail: {
      gender: 'putra',
      facilities: ['WiFi', 'Parkir Motor', 'Akses 24 Jam'],
      roomsAvailable: 5,
    },
  },
  {
    type: 'food',
    name: 'Penyetan Mbak Yanti Keputih',
    address: 'Jl. Keputih Tegal No. 32, Sukolilo',
    area: 'Keputih',
    description:
      'Penyetan legendaris anak ITS. Sambal bawangnya nendang, porsi nasi bebas tambah, harga ramah kantong akhir bulan.',
    lat: -7.285621,
    lng: 112.797845,
    priceMin: 12000,
    priceMax: 22000,
    contactWa: '6281234567811',
    photo: '/src/assets/images/warung_nasi_penyet_1796822981236.jpg',
    foodDetail: {
      category: 'penyetan',
      isHalal: true,
      openHours: '10:00 - 22:00',
      signatureMenu: 'Ayam Penyet Sambal Bawang + Terong Goreng',
    },
  },
  {
    type: 'food',
    name: 'Warung Rawon & Soto Cak Mat',
    address: 'Jl. Dharmawangsa No. 76, Gubeng',
    area: 'Gubeng',
    description:
      'Rawon kuah pekat daging empuk dan soto ayam koya melimpah. Ramai mahasiswa UNAIR saat sarapan dan makan siang.',
    lat: -7.273892,
    lng: 112.757411,
    priceMin: 15000,
    priceMax: 28000,
    contactWa: '6281234567812',
    photo: '/src/assets/images/warung_rawon_soto_1796822983929.jpg',
    foodDetail: {
      category: 'soto_rawon',
      isHalal: true,
      openHours: '06:30 - 20:00',
      signatureMenu: 'Rawon Daging + Telur Asin, Soto Ayam Koya',
    },
  },
  {
    type: 'food',
    name: 'Warkop Nugas 24 Jam Ketintang',
    address: 'Jl. Ketintang Baru Selatan I No. 5, Gayungan',
    area: 'Ketintang',
    description:
      'Warkop favorit buat nugas & nongkrong anak UNESA. WiFi stabil, colokan di tiap meja, kopi susu & mie dok-dok andalan.',
    lat: -7.316341,
    lng: 112.729912,
    priceMin: 6000,
    priceMax: 18000,
    contactWa: '6281234567813',
    photo: '/src/assets/images/warkop_mahasiswa_sby_1796822982776.jpg',
    foodDetail: {
      category: 'kopi_warkop',
      isHalal: true,
      openHours: '24 Jam',
      signatureMenu: 'Es Kopi Susu Gula Aren & Mie Nyemek Telur',
    },
  },
  {
    type: 'food',
    name: 'Warteg Bahari Rungkut UPN',
    address: 'Jl. Raya Rungkut Madya No. 112, Gunung Anyar',
    area: 'Rungkut',
    description:
      'Pilihan lauk lebih dari 25 macam, bersih, ber-AC tipis, cocok buat makan siang cepat mahasiswa UPN.',
    lat: -7.332455,
    lng: 112.787102,
    priceMin: 10000,
    priceMax: 20000,
    contactWa: null,
    photo: '/src/assets/images/warung_nasi_penyet_1796822981236.jpg',
    foodDetail: {
      category: 'warteg',
      isHalal: true,
      openHours: '07:00 - 21:30',
      signatureMenu: 'Nasi Orek Tempe + Tongkol Balado + Sayur Sop',
    },
  },
  {
    type: 'food',
    name: 'Warkop & Mie Ayam Tenggilis',
    address: 'Jl. Raya Tenggilis Mejoyo Blok G-12, Tenggilis',
    area: 'Tenggilis',
    description:
      'Spot hemat anak UBAYA. Mie ayam pangsit porsi jumbo dan es teh jumbo cuma Rp 15 ribuan.',
    lat: -7.319105,
    lng: 112.766214,
    priceMin: 12000,
    priceMax: 22000,
    contactWa: '6281234567815',
    photo: '/src/assets/images/warkop_mahasiswa_sby_1796822982776.jpg',
    foodDetail: {
      category: 'mie',
      isHalal: true,
      openHours: '09:00 - 22:00',
      signatureMenu: 'Mie Ayam Pangsit Bakso + Es Teh Jumbo',
    },
  },
];

async function seed() {
  console.log('Seeding campuses...');
  await db.insert(campuses).values(SEED_CAMPUSES).onConflictDoNothing({ target: campuses.code });

  const [{ value: existingPlaces }] = await db.select({ value: count() }).from(places);
  if (existingPlaces > 0) {
    console.log(`Database already has ${existingPlaces} places. Skipping place seed.`);
    process.exit(0);
  }

  console.log('Seeding places...');
  for (const item of SEED_PLACES) {
    const [inserted] = await db
      .insert(places)
      .values({
        type: item.type,
        name: item.name,
        address: item.address,
        area: item.area,
        description: item.description,
        lat: item.lat,
        lng: item.lng,
        priceMin: item.priceMin,
        priceMax: item.priceMax,
        contactWa: item.contactWa,
        status: 'approved',
      })
      .returning({ id: places.id });

    if (item.kosDetail) {
      await db.insert(kosDetails).values({
        placeId: inserted.id,
        gender: item.kosDetail.gender,
        facilities: item.kosDetail.facilities,
        roomsAvailable: item.kosDetail.roomsAvailable,
      });
    }

    if (item.foodDetail) {
      await db.insert(foodDetails).values({
        placeId: inserted.id,
        category: item.foodDetail.category,
        isHalal: item.foodDetail.isHalal,
        openHours: item.foodDetail.openHours,
        signatureMenu: item.foodDetail.signatureMenu,
      });
    }

    await db.insert(placePhotos).values({
      placeId: inserted.id,
      url: item.photo,
      sortOrder: 0,
    });
  }

  console.log(`Seed complete: ${SEED_CAMPUSES.length} campuses, ${SEED_PLACES.length} places.`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
