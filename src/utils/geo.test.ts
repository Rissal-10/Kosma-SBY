import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleMapsDirectionsUrl,
  buildWhatsAppUrl,
  computeClusteredMarkers,
  estimateTravelMinutes,
  filterAndSortPlaces,
  formatDistance,
  formatPriceRange,
  formatRupiah,
  haversineMeters,
  isSafePhotoUrl,
  isStaleVerification,
  sanitizeWhatsAppNumber,
} from './geo';
import type { Campus, FilterState, PlaceSummary } from '../types/kosmakan';

const UNESA_KETINTANG: Campus = {
  id: 1,
  code: 'unesa-ketintang',
  name: 'Universitas Negeri Surabaya (UNESA) Ketintang',
  shortName: 'UNESA Ketintang',
  area: 'Ketintang',
  lat: -7.3156,
  lng: 112.7285,
};

const SAMPLE_PLACES: PlaceSummary[] = [
  {
    id: 'p1',
    type: 'kos',
    name: 'Kos Putri Melati Ketintang',
    address: 'Jl. Ketintang Baru IV No. 12',
    area: 'Ketintang',
    description: 'Dekat gerbang UNESA, bersih dan aman.',
    lat: -7.314,
    lng: 112.7295,
    priceMin: 850000,
    priceMax: 1100000,
    contactWa: '081234567890',
    status: 'approved',
    lastVerifiedAt: '2026-11-20T00:00:00.000Z',
    createdAt: '2026-10-01T00:00:00.000Z',
    kosDetail: {
      gender: 'putri',
      facilities: ['ac', 'km_dalam', 'wifi', 'parkir'],
      roomsAvailable: 3,
    },
    foodDetail: null,
    photos: [],
    avgRating: 4.8,
    reviewCount: 12,
  },
  {
    id: 'p2',
    type: 'kos',
    name: 'Kos Putra Hemat Gayungan',
    address: 'Jl. Gayungsari Barat No. 4',
    area: 'Gayungan',
    description: 'Kos ekonomis kipas angin.',
    lat: -7.331,
    lng: 112.724,
    priceMin: 550000,
    priceMax: 650000,
    contactWa: '628561112223',
    status: 'approved',
    lastVerifiedAt: '2026-05-01T00:00:00.000Z',
    createdAt: '2026-05-01T00:00:00.000Z',
    kosDetail: {
      gender: 'putra',
      facilities: ['wifi', 'parkir'],
      roomsAvailable: 2,
    },
    foodDetail: null,
    photos: [],
    avgRating: 4.3,
    reviewCount: 5,
  },
  {
    id: 'p3',
    type: 'food',
    name: 'Warung Penyetan Mbak Yanti',
    address: 'Jl. Ketintang Madya No. 8',
    area: 'Ketintang',
    description: 'Ayam penyet sambal pedas mahasiswa.',
    lat: -7.317,
    lng: 112.727,
    priceMin: 12000,
    priceMax: 18000,
    contactWa: '081355544433',
    status: 'approved',
    lastVerifiedAt: '2026-12-01T00:00:00.000Z',
    createdAt: '2026-11-01T00:00:00.000Z',
    kosDetail: null,
    foodDetail: {
      category: 'penyetan',
      isHalal: true,
      openHours: '10:00 - 22:00',
      signatureMenu: 'Nasi Ayam Penyet + Es Teh',
    },
    photos: [],
    avgRating: 4.9,
    reviewCount: 24,
  },
];

const DEFAULT_FILTER: FilterState = {
  type: 'all',
  search: '',
  maxDistanceMeters: 5000,
  sortBy: 'distance',
  favoritesOnly: false,
  kosMaxPrice: 2500000,
  kosGender: 'all',
  kosFacilities: [],
  foodMaxPrice: 50000,
  foodCategory: 'all',
  foodHalalOnly: false,
};

test('haversineMeters computes accurate Surabaya distances', () => {
  const dist = haversineMeters(-7.3156, 112.7285, -7.314, 112.7295);
  assert.ok(dist > 180 && dist < 240, `Expected ~209m, got ${dist}`);
  assert.equal(haversineMeters(-7.3156, 112.7285, -7.3156, 112.7285), 0);
});

test('formatDistance and estimateTravelMinutes format nicely in Indonesian', () => {
  assert.equal(formatDistance(450), '450 m');
  assert.equal(formatDistance(1450), '1,5 km');
  const travel = estimateTravelMinutes(1200);
  assert.ok(travel.walkingMinutes > travel.drivingMinutes);
  assert.ok(travel.drivingMinutes >= 1);
});

test('formatRupiah and formatPriceRange format Indonesian currency cleanly', () => {
  assert.equal(formatRupiah(850000), 'Rp 850.000');
  assert.equal(formatPriceRange(850000, 1100000, 'kos'), 'Rp 850.000 – Rp 1.100.000/bln');
  assert.equal(formatPriceRange(12000, 12000, 'food'), 'Rp 12.000/porsi');
});

test('isStaleVerification flags places older than 90 days', () => {
  const now = new Date('2026-12-09T00:00:00.000Z');
  assert.equal(isStaleVerification('2026-11-20T00:00:00.000Z', now), false);
  assert.equal(isStaleVerification('2026-08-01T00:00:00.000Z', now), true);
});

test('sanitizeWhatsAppNumber and buildWhatsAppUrl normalize Indonesian numbers', () => {
  assert.equal(sanitizeWhatsAppNumber('0812-3456-7890'), '6281234567890');
  assert.equal(sanitizeWhatsAppNumber('+62 856 111 2223'), '628561112223');
  assert.equal(sanitizeWhatsAppNumber('abc'), null);
  const waUrl = buildWhatsAppUrl('081234567890', 'Kos Melati', 'kos');
  assert.ok(waUrl?.startsWith('https://wa.me/6281234567890?text='));
});

test('buildGoogleMapsDirectionsUrl generates valid Google Maps deep link', () => {
  const url = buildGoogleMapsDirectionsUrl(-7.3156, 112.7285, -7.314, 112.7295);
  assert.ok(url.includes('origin=-7.3156,112.7285'));
  assert.ok(url.includes('destination=-7.314,112.7295'));
});

test('filterAndSortPlaces filters by kos type, gender, facilities, price, and distance', () => {
  const onlyPutriAc = filterAndSortPlaces(
    SAMPLE_PLACES,
    {
      ...DEFAULT_FILTER,
      type: 'kos',
      kosGender: 'putri',
      kosFacilities: ['ac', 'km_dalam'],
      kosMaxPrice: 900000,
    },
    UNESA_KETINTANG,
    new Set()
  );
  assert.equal(onlyPutriAc.length, 1);
  assert.equal(onlyPutriAc[0].id, 'p1');

  const within500m = filterAndSortPlaces(
    SAMPLE_PLACES,
    { ...DEFAULT_FILTER, maxDistanceMeters: 500 },
    UNESA_KETINTANG,
    new Set()
  );
  assert.equal(within500m.length, 2);
  assert.ok((within500m[0].distanceMeters ?? 0) <= (within500m[1].distanceMeters ?? 0));

  const sortedByRating = filterAndSortPlaces(
    SAMPLE_PLACES,
    { ...DEFAULT_FILTER, sortBy: 'rating' },
    UNESA_KETINTANG,
    new Set()
  );
  assert.equal(sortedByRating[0].id, 'p3');
});

test('computeClusteredMarkers groups nearby places at low zoom and separates at high zoom', () => {
  const clustered = computeClusteredMarkers(SAMPLE_PLACES, 11.5);
  assert.ok(clustered.some((m) => m.kind === 'cluster'));

  const unclustered = computeClusteredMarkers(SAMPLE_PLACES, 15.5);
  assert.equal(unclustered.length, 3);
  assert.ok(unclustered.every((m) => m.kind === 'single'));
});

test('isSafePhotoUrl blocks javascript: and svg data URLs', () => {
  assert.equal(isSafePhotoUrl('/src/assets/images/kos_ketintang_ac_1796822979749.jpg'), true);
  assert.equal(isSafePhotoUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isSafePhotoUrl('javascript:alert(1)'), false);
  assert.equal(isSafePhotoUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
});
