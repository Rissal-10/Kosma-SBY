import type { Campus, FilterState, PlaceSummary, PlaceType } from '../types/kosmakan';

const EARTH_RADIUS_M = 6371000;
const STALE_DAYS_THRESHOLD = 90;

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_M * c);
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  const km = Math.round(meters / 100) / 10;
  return `${km.toFixed(1).replace('.', ',')} km`;
}

export function estimateTravelMinutes(meters: number): {
  walkingMinutes: number;
  drivingMinutes: number;
} {
  const roadMeters = Math.max(50, meters * 1.25);
  // Avg walking speed ~4.5 km/h (75 m/min), Surabaya motorbike avg ~24 km/h (400 m/min)
  const walkingMinutes = Math.max(1, Math.round(roadMeters / 75));
  const drivingMinutes = Math.max(1, Math.round(roadMeters / 400));
  return { walkingMinutes, drivingMinutes };
}

export function formatRupiah(amount: number): string {
  const safe = Math.max(0, Math.round(amount));
  const formatted = safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
}

export function formatPriceRange(
  min: number,
  max: number,
  type: PlaceType
): string {
  const suffix = type === 'kos' ? '/bln' : '/porsi';
  if (min === max || max <= min) {
    return `${formatRupiah(min)}${suffix}`;
  }
  return `${formatRupiah(min)} – ${formatRupiah(max)}${suffix}`;
}

export function isStaleVerification(
  lastVerifiedAt: string | Date,
  referenceNow: Date = new Date()
): boolean {
  const verifiedDate =
    typeof lastVerifiedAt === 'string' ? new Date(lastVerifiedAt) : lastVerifiedAt;
  if (Number.isNaN(verifiedDate.getTime())) return true;
  const diffMs = referenceNow.getTime() - verifiedDate.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return diffDays > STALE_DAYS_THRESHOLD;
}

export function formatIndonesianDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function sanitizeWhatsAppNumber(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) return null;
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(
  rawPhone: string | null | undefined,
  placeName: string,
  type: PlaceType
): string | null {
  const normalized = sanitizeWhatsAppNumber(rawPhone);
  if (!normalized) return null;
  const greeting =
    type === 'kos'
      ? `Halo kak, saya lihat info ${placeName} di KosMakan Sby. Apakah masih ada kamar tersedia?`
      : `Halo kak, saya lihat info ${placeName} di KosMakan Sby. Apakah hari ini buka?`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(greeting)}`;
}

export function buildGoogleMapsDirectionsUrl(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}&travelmode=two-wheeler`;
}

export function computeClusteredMarkers(
  places: PlaceSummary[],
  zoom: number
): Array<
  | { kind: 'single'; place: PlaceSummary }
  | {
      kind: 'cluster';
      id: string;
      lat: number;
      lng: number;
      count: number;
      kosCount: number;
      foodCount: number;
      placeIds: string[];
    }
> {
  if (zoom >= 14.5 || places.length <= 1) {
    return places.map((place) => ({ kind: 'single', place }));
  }

  // Grid cell size in degrees decreases as zoom increases
  const cellDeg = zoom < 12.2 ? 0.018 : zoom < 13.5 ? 0.009 : 0.004;
  const buckets = new Map<string, PlaceSummary[]>();

  for (const place of places) {
    const gx = Math.floor(place.lng / cellDeg);
    const gy = Math.floor(place.lat / cellDeg);
    const key = `${gx}:${gy}`;
    const list = buckets.get(key);
    if (list) list.push(place);
    else buckets.set(key, [place]);
  }

  const output: Array<
    | { kind: 'single'; place: PlaceSummary }
    | {
        kind: 'cluster';
        id: string;
        lat: number;
        lng: number;
        count: number;
        kosCount: number;
        foodCount: number;
        placeIds: string[];
      }
  > = [];

  for (const [key, items] of buckets.entries()) {
    if (items.length === 1) {
      output.push({ kind: 'single', place: items[0] });
    } else {
      const avgLat = items.reduce((sum, p) => sum + p.lat, 0) / items.length;
      const avgLng = items.reduce((sum, p) => sum + p.lng, 0) / items.length;
      const kosCount = items.filter((p) => p.type === 'kos').length;
      const foodCount = items.length - kosCount;
      output.push({
        kind: 'cluster',
        id: `cluster-${key}`,
        lat: avgLat,
        lng: avgLng,
        count: items.length,
        kosCount,
        foodCount,
        placeIds: items.map((p) => p.id),
      });
    }
  }

  return output;
}

export function filterAndSortPlaces(
  places: PlaceSummary[],
  filters: FilterState,
  campus: Campus | null,
  favoriteIds: Set<string>
): PlaceSummary[] {
  const query = filters.search.trim().toLowerCase();

  const enriched = places
    .map((place) => {
      const distanceMeters = campus
        ? haversineMeters(campus.lat, campus.lng, place.lat, place.lng)
        : place.distanceMeters ?? 0;
      return { ...place, distanceMeters };
    })
    .filter((place) => {
      if (filters.favoritesOnly && !favoriteIds.has(place.id)) {
        return false;
      }

      if (filters.type !== 'all' && place.type !== filters.type) {
        return false;
      }

      if (campus && filters.maxDistanceMeters > 0) {
        if ((place.distanceMeters ?? 0) > filters.maxDistanceMeters) {
          return false;
        }
      }

      if (query) {
        const haystack = [
          place.name,
          place.area,
          place.address,
          place.description,
          place.foodDetail?.signatureMenu ?? '',
          place.foodDetail?.category ?? '',
          place.kosDetail?.gender ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }

      if (place.type === 'kos' && place.kosDetail) {
        if (filters.type === 'kos' || filters.type === 'all') {
          if (filters.kosMaxPrice > 0 && place.priceMin > filters.kosMaxPrice) {
            return false;
          }
          if (
            filters.kosGender !== 'all' &&
            place.kosDetail.gender !== filters.kosGender
          ) {
            return false;
          }
          if (filters.kosFacilities.length > 0) {
            const hasAll = filters.kosFacilities.every((fac) =>
              place.kosDetail!.facilities.includes(fac)
            );
            if (!hasAll) return false;
          }
        }
      }

      if (place.type === 'food' && place.foodDetail) {
        if (filters.type === 'food' || filters.type === 'all') {
          if (filters.foodMaxPrice > 0 && place.priceMin > filters.foodMaxPrice) {
            return false;
          }
          if (
            filters.foodCategory !== 'all' &&
            place.foodDetail.category !== filters.foodCategory
          ) {
            return false;
          }
          if (filters.foodHalalOnly && !place.foodDetail.isHalal) {
            return false;
          }
        }
      }

      return true;
    });

  return enriched.sort((a, b) => {
    if (filters.sortBy === 'price_asc') {
      return a.priceMin - b.priceMin;
    }
    if (filters.sortBy === 'price_desc') {
      return b.priceMin - a.priceMin;
    }
    if (filters.sortBy === 'rating') {
      if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
      return b.reviewCount - a.reviewCount;
    }
    // default: distance
    return (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0);
  });
}

export function isSafePhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/')) return true;
  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
    trimmed.length <= 2_500_000
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
