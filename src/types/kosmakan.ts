export type PlaceType = 'kos' | 'food';
export type PlaceStatus = 'pending' | 'approved' | 'rejected';
export type KosGender = 'putra' | 'putri' | 'campur';
export type FoodCategory =
  | 'nasi'
  | 'mie'
  | 'penyetan'
  | 'soto_rawon'
  | 'kopi_warkop'
  | 'warteg';

export type SortOption = 'distance' | 'price_asc' | 'price_desc' | 'rating';

export interface Campus {
  id: number;
  code: string;
  name: string;
  shortName: string;
  area: string;
  lat: number;
  lng: number;
}

export interface KosDetail {
  gender: KosGender;
  facilities: string[];
  roomsAvailable: number;
}

export interface FoodDetail {
  category: FoodCategory;
  isHalal: boolean;
  openHours: string;
  signatureMenu: string;
}

export interface PlacePhoto {
  id: string;
  url: string;
  sortOrder: number;
}

export interface PlaceReview {
  id: string;
  placeId: string;
  userUid: string;
  authorName: string;
  isVerifiedStudent: boolean;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface PlaceSummary {
  id: string;
  type: PlaceType;
  name: string;
  address: string;
  area: string;
  description: string;
  lat: number;
  lng: number;
  priceMin: number;
  priceMax: number;
  contactWa: string | null;
  status: PlaceStatus;
  rejectionReason?: string | null;
  createdByUid?: string | null;
  lastVerifiedAt: string;
  createdAt: string;
  kosDetail: KosDetail | null;
  foodDetail: FoodDetail | null;
  photos: PlacePhoto[];
  avgRating: number;
  reviewCount: number;
  distanceMeters?: number;
}

export interface PlaceDetail extends PlaceSummary {
  reviews: PlaceReview[];
}

export interface FilterState {
  type: 'all' | PlaceType;
  search: string;
  maxDistanceMeters: number;
  sortBy: SortOption;
  favoritesOnly: boolean;
  // Kos filters
  kosMaxPrice: number;
  kosGender: 'all' | KosGender;
  kosFacilities: string[];
  // Food filters
  foodMaxPrice: number;
  foodCategory: 'all' | FoodCategory;
  foodHalalOnly: boolean;
}

export interface RouteResult {
  distanceMeters: number;
  walkingMinutes: number;
  drivingMinutes: number;
  geometry: [number, number][]; // [lng, lat] pairs
  source: 'osrm' | 'estimate';
  googleMapsUrl: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  isVerifiedStudent: boolean;
}

export interface AdminReportItem {
  id: string;
  placeId: string;
  placeName: string;
  placeType: PlaceType;
  reporterName: string;
  reason: string;
  details: string;
  resolved: boolean;
  createdAt: string;
}

export interface AdminEditSuggestionItem {
  id: string;
  placeId: string;
  placeName: string;
  placeType: PlaceType;
  authorName: string;
  proposedPriceMin: number | null;
  proposedPriceMax: number | null;
  proposedContactWa: string | null;
  proposedNote: string;
  status: 'pending' | 'applied' | 'rejected';
  createdAt: string;
}

export interface AdminQueueResponse {
  pendingPlaces: PlaceSummary[];
  allPlaces: PlaceSummary[];
  approvedCount: number;
  rejectedCount: number;
  stalePlacesCount: number;
  totalReviewsCount: number;
  totalContributorsCount: number;
  reports: AdminReportItem[];
  editSuggestions: AdminEditSuggestionItem[];
}

export const KOS_FACILITY_LABELS: Record<string, string> = {
  ac: 'AC',
  km_dalam: 'KM Dalam',
  wifi: 'WiFi',
  parkir: 'Parkir Motor',
  dapur: 'Dapur Bersama',
  laundry: 'Laundry',
  kasur: 'Kasur & Lemari',
  akses_24jam: 'Akses 24 Jam',
};

export const FOOD_CATEGORY_LABELS: Record<FoodCategory, string> = {
  nasi: 'Nasi & Lauk',
  penyetan: 'Penyetan',
  soto_rawon: 'Soto & Rawon',
  mie: 'Mie & Bakso',
  warteg: 'Warteg / Prasmanan',
  kopi_warkop: 'Warkop & Kopi',
};

export const KOS_GENDER_LABELS: Record<KosGender, string> = {
  putra: 'Putra',
  putri: 'Putri',
  campur: 'Campur',
};
