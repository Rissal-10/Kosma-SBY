import { auth } from './firebase';
import type {
  AdminQueueResponse,
  Campus,
  FoodCategory,
  KosGender,
  PlaceDetail,
  PlaceStatus,
  PlaceSummary,
  PlaceType,
  RouteResult,
  UserProfile,
} from '../types/kosmakan';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  try {
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}` };
  } catch {
    return {};
  }
}

async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  requireToken = false
): Promise<T> {
  const authHeaders = await getAuthHeaders();
  if (requireToken && !authHeaders.Authorization) {
    throw new Error('Silakan login dengan Google terlebih dahulu.');
  }

  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status})`);
  }
  return data as T;
}

export const api = {
  getCampuses: () => apiFetch<Campus[]>('/api/campuses'),
  getPlaces: () => apiFetch<PlaceSummary[]>('/api/places'),
  getPlaceDetail: (id: string) => apiFetch<PlaceDetail>(`/api/places/${id}`),
  getMyProfile: () => apiFetch<{ user: UserProfile }>('/api/auth/me', {}, true),
  getMySubmissions: () =>
    apiFetch<PlaceSummary[]>('/api/my-submissions', {}, true),

  createPlace: (payload: {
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
    photos: string[];
    autoApprove?: boolean;
    kosDetail?: {
      gender: KosGender;
      facilities: string[];
      roomsAvailable: number;
    };
    foodDetail?: {
      category: FoodCategory;
      isHalal: boolean;
      openHours: string;
      signatureMenu: string;
    };
  }) =>
    apiFetch<{ place: PlaceSummary; message: string }>(
      '/api/places',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),

  submitReview: (placeId: string, rating: number, comment: string) =>
    apiFetch<{ review: any }>(
      `/api/places/${placeId}/reviews`,
      { method: 'POST', body: JSON.stringify({ rating, comment }) },
      true
    ),

  submitReport: (
    placeId: string,
    reason: string,
    details: string,
    reporterName?: string
  ) =>
    apiFetch<{ message: string }>(`/api/places/${placeId}/reports`, {
      method: 'POST',
      body: JSON.stringify({ reason, details, reporterName }),
    }),

  submitEditSuggestion: (
    placeId: string,
    payload: {
      proposedPriceMin?: number | null;
      proposedPriceMax?: number | null;
      proposedContactWa?: string | null;
      proposedNote: string;
    }
  ) =>
    apiFetch<{ message: string }>(
      `/api/places/${placeId}/edits`,
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),

  getRoute: (fromLat: number, fromLng: number, toLat: number, toLng: number) =>
    apiFetch<RouteResult>(
      `/api/route?fromLat=${fromLat}&fromLng=${fromLng}&toLat=${toLat}&toLng=${toLng}`
    ),

  // Admin endpoints
  getAdminQueue: () => apiFetch<AdminQueueResponse>('/api/admin/queue', {}, true),

  moderatePlace: (
    placeId: string,
    payload: {
      status?: PlaceStatus;
      rejectionReason?: string | null;
      name?: string;
      address?: string;
      priceMin?: number;
      priceMax?: number;
      contactWa?: string | null;
      verifyNow?: boolean;
    }
  ) =>
    apiFetch<{ place: PlaceSummary }>(
      `/api/admin/places/${placeId}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    ),

  deletePlace: (placeId: string) =>
    apiFetch<{ deleted: boolean }>(
      `/api/admin/places/${placeId}`,
      { method: 'DELETE' },
      true
    ),

  resolveReport: (reportId: string, resolved: boolean) =>
    apiFetch<{ report: any }>(
      `/api/admin/reports/${reportId}`,
      { method: 'PATCH', body: JSON.stringify({ resolved }) },
      true
    ),

  handleEditSuggestion: (editId: string, action: 'apply' | 'reject') =>
    apiFetch<{ editSuggestion: any }>(
      `/api/admin/edits/${editId}`,
      { method: 'PATCH', body: JSON.stringify({ action }) },
      true
    ),
};

export async function compressImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (JPG, PNG, atau WebP).');
  }
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar.'));
      el.src = bitmapUrl;
    });

    const maxDim = 1024;
    let width = img.width;
    let height = img.height;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser tidak mendukung kompresi gambar.');
    ctx.drawImage(img, 0, 0, width, height);

    return canvas.toDataURL('image/jpeg', 0.78);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
