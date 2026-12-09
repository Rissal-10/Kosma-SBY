import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Bike,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Flag,
  Footprints,
  Heart,
  MapPin,
  MessageCircle,
  Navigation,
  PencilLine,
  Scale,
  Star,
  X,
} from 'lucide-react';
import {
  FOOD_CATEGORY_LABELS,
  KOS_FACILITY_LABELS,
  KOS_GENDER_LABELS,
  type Campus,
  type PlaceDetail,
  type PlaceSummary,
  type RouteResult,
} from '../types/kosmakan';
import {
  buildGoogleMapsDirectionsUrl,
  buildWhatsAppUrl,
  estimateTravelMinutes,
  formatDistance,
  formatIndonesianDate,
  formatPriceRange,
  haversineMeters,
  isStaleVerification,
} from '../utils/geo';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ResilientImage } from './ResilientImage';

interface PlaceDetailModalProps {
  placeSummary: PlaceSummary;
  campus: Campus | null;
  isFavorite: boolean;
  isCompared: boolean;
  onClose: () => void;
  onToggleFavorite: (placeId: string) => void;
  onToggleCompare: (placeId: string) => void;
  onShowRouteOnMap: (place: PlaceSummary, campus: Campus, route: RouteResult) => void;
  onRefreshPlaces: () => void;
}

const REPORT_REASONS = [
  'Harga sudah berubah',
  'Tempat sudah tutup / pindah',
  'Nomor WhatsApp tidak aktif',
  'Lokasi pin di peta tidak sesuai',
  'Informasi fasilitas tidak akurat',
];

export function PlaceDetailModal({
  placeSummary,
  campus,
  isFavorite,
  isCompared,
  onClose,
  onToggleFavorite,
  onToggleCompare,
  onShowRouteOnMap,
  onRefreshPlaces,
}: PlaceDetailModalProps) {
  const { profile, signInWithGoogle } = useAuth();
  const [detail, setDetail] = useState<PlaceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [photoIdx, setPhotoIdx] = useState(0);

  // Route state
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeInfo, setRouteInfo] = useState<RouteResult | null>(null);

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Report & Edit suggestion panels
  const [activeTool, setActiveTool] = useState<'none' | 'report' | 'edit'>('none');
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [toolSubmitting, setToolSubmitting] = useState(false);
  const [toolFeedback, setToolFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const [editPriceMin, setEditPriceMin] = useState(String(placeSummary.priceMin));
  const [editPriceMax, setEditPriceMax] = useState(String(placeSummary.priceMax));
  const [editWa, setEditWa] = useState(placeSummary.contactWa || '');
  const [editNote, setEditNote] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setPhotoIdx(0);
    setRouteInfo(null);
    setActiveTool('none');
    setToolFeedback(null);
    setReviewFeedback(null);

    api
      .getPlaceDetail(placeSummary.id)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch(() => {
        if (active) {
          setDetail({ ...placeSummary, reviews: [] });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [placeSummary.id]);

  const place = detail ?? { ...placeSummary, reviews: [] };
  const distanceMeters = campus
    ? haversineMeters(campus.lat, campus.lng, place.lat, place.lng)
    : place.distanceMeters ?? 0;
  const quickEstimate = estimateTravelMinutes(distanceMeters);
  const stale = isStaleVerification(place.lastVerifiedAt);
  const waUrl = buildWhatsAppUrl(place.contactWa, place.name, place.type);
  const gmapsUrl = campus
    ? buildGoogleMapsDirectionsUrl(campus.lat, campus.lng, place.lat, place.lng)
    : `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;

  const handleLoadRoute = async () => {
    if (!campus) return;
    setRouteLoading(true);
    try {
      const route = await api.getRoute(
        campus.lat,
        campus.lng,
        place.lat,
        place.lng
      );
      setRouteInfo(route);
      onShowRouteOnMap(place, campus, route);
    } catch {
      // Fallback already handled server-side, but guard against network error
      const fallback: RouteResult = {
        distanceMeters,
        walkingMinutes: quickEstimate.walkingMinutes,
        drivingMinutes: quickEstimate.drivingMinutes,
        geometry: [
          [campus.lng, campus.lat],
          [place.lng, place.lat],
        ],
        source: 'estimate',
        googleMapsUrl: gmapsUrl,
      };
      setRouteInfo(fallback);
      onShowRouteOnMap(place, campus, fallback);
    } finally {
      setRouteLoading(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewFeedback(null);
    if (comment.trim().length < 5) {
      setReviewFeedback({
        type: 'err',
        text: 'Tulis komentar minimal 5 karakter agar membantu mahasiswa lain.',
      });
      return;
    }

    setReviewSubmitting(true);
    try {
      await api.submitReview(place.id, rating, comment.trim());
      const updated = await api.getPlaceDetail(place.id);
      setDetail(updated);
      setComment('');
      setReviewFeedback({
        type: 'ok',
        text: 'Ulasan Anda tersimpan. Terima kasih sudah berbagi pengalaman!',
      });
      onRefreshPlaces();
    } catch (err: any) {
      setReviewFeedback({
        type: 'err',
        text: err.message || 'Gagal mengirim ulasan.',
      });
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setToolFeedback(null);
    setToolSubmitting(true);
    try {
      const res = await api.submitReport(
        place.id,
        reportReason,
        reportDetails.trim()
      );
      setReportDetails('');
      setToolFeedback({ type: 'ok', text: res.message });
    } catch (err: any) {
      setToolFeedback({
        type: 'err',
        text: err.message || 'Gagal mengirim laporan.',
      });
    } finally {
      setToolSubmitting(false);
    }
  };

  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setToolFeedback(null);
    if (editNote.trim().length < 5) {
      setToolFeedback({
        type: 'err',
        text: 'Jelaskan perubahan yang Anda ketahui (minimal 5 karakter).',
      });
      return;
    }
    setToolSubmitting(true);
    try {
      const res = await api.submitEditSuggestion(place.id, {
        proposedPriceMin: editPriceMin ? Number(editPriceMin) : null,
        proposedPriceMax: editPriceMax ? Number(editPriceMax) : null,
        proposedContactWa: editWa.trim() || null,
        proposedNote: editNote.trim(),
      });
      setEditNote('');
      setToolFeedback({ type: 'ok', text: res.message });
    } catch (err: any) {
      setToolFeedback({
        type: 'err',
        text: err.message || 'Gagal mengirim usulan perubahan.',
      });
    } finally {
      setToolSubmitting(false);
    }
  };

  const photos = place.photos;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-denim-ink/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="place-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-frost-border flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-frost-border bg-frost/60 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-denim-muted">
              <span
                className={
                  place.type === 'kos'
                    ? 'text-denim-deep font-semibold'
                    : 'text-pistachio-deep font-semibold'
                }
              >
                {place.type === 'kos'
                  ? `Kos ${KOS_GENDER_LABELS[place.kosDetail?.gender || 'campur']}`
                  : FOOD_CATEGORY_LABELS[place.foodDetail?.category || 'nasi']}
              </span>
              <span aria-hidden="true">·</span>
              <span>{place.area}</span>
              {campus && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-denim-ink">
                    {formatDistance(distanceMeters)} ke {campus.shortName}
                  </span>
                </>
              )}
            </div>
            <h2
              id="place-detail-title"
              className="text-lg font-bold text-denim-ink truncate mt-0.5"
            >
              {place.name}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Tutup detail tempat"
            onClick={onClose}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-denim-muted hover:text-denim-ink hover:bg-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Detail Content */}
        <div className="flex-1 overflow-y-auto thin-scroll p-5 space-y-6">
          {/* Photo Gallery (FR-09) */}
          <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-frost border border-frost-border">
            <ResilientImage
              src={photos[photoIdx]?.url}
              alt={`${place.name} foto ${photoIdx + 1}`}
              type={place.type}
            />
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Foto sebelumnya"
                  onClick={() =>
                    setPhotoIdx((i) => (i === 0 ? photos.length - 1 : i - 1))
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-denim-ink flex items-center justify-center shadow hover:bg-white cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Foto berikutnya"
                  onClick={() =>
                    setPhotoIdx((i) => (i === photos.length - 1 ? 0 : i + 1))
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-denim-ink flex items-center justify-center shadow hover:bg-white cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-denim-ink/80 text-frost text-[11px] font-mono tabular-nums">
                  {photoIdx + 1} / {photos.length}
                </div>
              </>
            )}
          </div>

          {/* Price + Verification + Quick Actions */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="text-xl font-mono font-bold tabular-nums text-denim-ink">
                  {formatPriceRange(place.priceMin, place.priceMax, place.type)}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-denim-muted mt-1">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-denim" />
                    Terakhir diverifikasi: {formatIndonesianDate(place.lastVerifiedAt)}
                  </span>
                  {place.reviewCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-denim-ink font-medium">
                        <Star className="w-3.5 h-3.5 fill-pistachio text-pistachio-deep" />
                        {place.avgRating.toFixed(1)} ({place.reviewCount} ulasan)
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {place.type === 'kos' && (
                  <button
                    type="button"
                    onClick={() => onToggleCompare(place.id)}
                    className={`h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isCompared
                        ? 'bg-denim-deep text-white border-denim-deep'
                        : 'bg-white text-denim-ink border-frost-border hover:bg-frost'
                    }`}
                  >
                    <Scale className="w-4 h-4" />
                    {isCompared ? 'Dibandingkan' : 'Bandingkan'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleFavorite(place.id)}
                  className={`h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isFavorite
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-white text-denim-ink border-frost-border hover:bg-frost'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${isFavorite ? 'fill-rose-600 text-rose-600' : ''}`}
                  />
                  {isFavorite ? 'Tersimpan' : 'Simpan'}
                </button>
              </div>
            </div>

            {/* Stale Warning (>90 days per FR-13) */}
            {stale && (
              <div className="p-3.5 rounded-xl bg-pistachio-soft border border-pistachio-border text-denim-ink text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-pistachio-deep shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Informasi mungkin sudah usang</p>
                  <p className="text-denim-muted mt-0.5 leading-relaxed">
                    Data tempat ini terakhir diverifikasi lebih dari 90 hari lalu. Cek ketersediaan langsung lewat WhatsApp atau kirim pembaruan jika ada perubahan harga.
                  </p>
                </div>
              </div>
            )}

            {/* Primary CTA Buttons: WhatsApp, Rute ke Kampus, Google Maps Fallback (FR-10, FR-11, FR-12) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-11 px-4 rounded-xl bg-pistachio text-denim-ink text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-pistachio-hover transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  Hubungi WhatsApp
                </a>
              ) : (
                <span className="h-11 px-4 rounded-xl bg-frost text-denim-muted text-xs font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap">
                  <MessageCircle className="w-4 h-4" />
                  Kontak WA belum ada
                </span>
              )}

              <button
                type="button"
                disabled={!campus || routeLoading}
                onClick={handleLoadRoute}
                className="h-11 px-4 rounded-xl bg-denim-deep text-white text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-denim-ink disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Navigation className="w-4 h-4" />
                {routeLoading ? 'Menghitung rute...' : 'Rute ke Kampus'}
              </button>

              <a
                href={gmapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-4 rounded-xl border border-frost-strong bg-white text-denim-ink text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-frost transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4 text-denim-deep" />
                Buka Google Maps
              </a>
            </div>

            {/* Route Result Summary Inside Detail */}
            {campus && (
              <div className="p-3.5 rounded-xl bg-frost/70 border border-frost-border flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-denim-muted">
                  <MapPin className="w-4 h-4 text-denim-deep shrink-0" />
                  <span>
                    Dari <strong className="text-denim-ink">{campus.shortName}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-4 font-mono tabular-nums text-denim-ink">
                  <span className="font-semibold">
                    {formatDistance(routeInfo?.distanceMeters ?? distanceMeters)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-denim-muted">
                    <Footprints className="w-3.5 h-3.5" />
                    {routeInfo?.walkingMinutes ?? quickEstimate.walkingMinutes} mnt jalan
                  </span>
                  <span className="inline-flex items-center gap-1 text-denim-muted">
                    <Bike className="w-3.5 h-3.5" />
                    {routeInfo?.drivingMinutes ?? quickEstimate.drivingMinutes} mnt motor
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Description, Address & Domain Details */}
          <div className="space-y-4 pt-4 border-t border-frost">
            <div>
              <h3 className="text-sm font-bold text-denim-ink">Tentang tempat ini</h3>
              <p className="text-sm text-denim-muted leading-relaxed mt-1">
                {place.description || 'Belum ada deskripsi tambahan dari kontributor.'}
              </p>
              <p className="text-xs text-denim-muted mt-2">
                <strong className="text-denim-ink">Alamat:</strong> {place.address}, {place.area}, Surabaya
              </p>
            </div>

            {place.type === 'kos' && place.kosDetail && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-frost-soft border border-frost-border">
                    <span className="text-denim-muted block">Tipe Penghuni</span>
                    <span className="font-semibold text-denim-ink mt-0.5 block">
                      Kos {KOS_GENDER_LABELS[place.kosDetail.gender]}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-frost-soft border border-frost-border">
                    <span className="text-denim-muted block">Kamar Tersedia</span>
                    <span className="font-mono font-semibold tabular-nums text-denim-ink mt-0.5 block">
                      {place.kosDetail.roomsAvailable} kamar
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-frost-soft border border-frost-border col-span-2 sm:col-span-1">
                    <span className="text-denim-muted block">Koordinat</span>
                    <span className="font-mono tabular-nums text-denim-ink mt-0.5 block">
                      {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
                    </span>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-denim-ink mb-2">
                    Fasilitas tersedia
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {place.kosDetail.facilities.map((fac) => (
                      <div
                        key={fac}
                        className="flex items-center gap-2 text-xs text-denim-ink"
                      >
                        <Check className="w-3.5 h-3.5 text-denim shrink-0" />
                        <span>{KOS_FACILITY_LABELS[fac] || fac}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {place.type === 'food' && place.foodDetail && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-frost-soft border border-frost-border">
                  <span className="text-denim-muted block">Kategori &amp; Halal</span>
                  <span className="font-semibold text-denim-ink mt-0.5 block">
                    {FOOD_CATEGORY_LABELS[place.foodDetail.category]} ·{' '}
                    {place.foodDetail.isHalal ? 'Halal' : 'Non-Halal'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-frost-soft border border-frost-border">
                  <span className="text-denim-muted block">Jam Buka</span>
                  <span className="font-mono font-semibold tabular-nums text-denim-ink mt-0.5 block">
                    {place.foodDetail.openHours}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-frost-soft border border-frost-border">
                  <span className="text-denim-muted block">Menu Andalan</span>
                  <span className="font-semibold text-denim-ink mt-0.5 block">
                    {place.foodDetail.signatureMenu || 'Menu harian mahasiswa'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Community Trust Actions: Report & Suggest Edit (FR-18, FR-19) */}
          <div className="pt-4 border-t border-frost space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setToolFeedback(null);
                  setActiveTool((v) => (v === 'report' ? 'none' : 'report'));
                }}
                className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTool === 'report'
                    ? 'bg-denim-ink text-white border-denim-ink'
                    : 'bg-white text-denim-ink border-frost-border hover:bg-frost'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                Lapor data salah / usang
              </button>

              <button
                type="button"
                onClick={() => {
                  setToolFeedback(null);
                  setActiveTool((v) => (v === 'edit' ? 'none' : 'edit'));
                }}
                className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTool === 'edit'
                    ? 'bg-denim-ink text-white border-denim-ink'
                    : 'bg-white text-denim-ink border-frost-border hover:bg-frost'
                }`}
              >
                <PencilLine className="w-3.5 h-3.5" />
                Usulkan perubahan
              </button>
            </div>

            {toolFeedback && (
              <p
                className={`text-xs font-medium px-3 py-2 rounded-lg ${
                  toolFeedback.type === 'ok'
                    ? 'bg-pistachio-soft text-pistachio-deep border border-pistachio-border'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {toolFeedback.text}
              </p>
            )}

            {activeTool === 'report' && (
              <form
                onSubmit={handleSubmitReport}
                className="p-4 rounded-xl bg-frost-soft border border-frost-border space-y-3"
              >
                <div>
                  <label
                    htmlFor="report-reason"
                    className="block text-xs font-semibold text-denim-ink mb-1"
                  >
                    Alasan laporan
                  </label>
                  <select
                    id="report-reason"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-frost-strong bg-white text-xs text-denim-ink"
                  >
                    {REPORT_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="report-details"
                    className="block text-xs font-semibold text-denim-ink mb-1"
                  >
                    Keterangan tambahan (opsional)
                  </label>
                  <textarea
                    id="report-details"
                    rows={2}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Contoh: Harga terbaru bulan ini naik jadi Rp 950.000..."
                    className="w-full p-2.5 rounded-lg border border-frost-strong bg-white text-xs text-denim-ink"
                  />
                </div>
                <button
                  type="submit"
                  disabled={toolSubmitting}
                  className="h-9 px-4 rounded-lg bg-denim-ink text-white text-xs font-semibold hover:bg-denim-deep disabled:opacity-50 cursor-pointer"
                >
                  {toolSubmitting ? 'Mengirim...' : 'Kirim Laporan'}
                </button>
              </form>
            )}

            {activeTool === 'edit' && (
              <div className="p-4 rounded-xl bg-frost-soft border border-frost-border space-y-3">
                {!profile ? (
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-denim-muted">
                      Login dengan Google untuk mengirim usulan pembaruan harga atau kontak.
                    </p>
                    <button
                      type="button"
                      onClick={signInWithGoogle}
                      className="h-9 px-3.5 rounded-lg bg-denim-ink text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      Login Google
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitEdit} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label
                          htmlFor="edit-pmin"
                          className="block text-xs font-medium text-denim-muted mb-1"
                        >
                          Harga Min Baru (Rp)
                        </label>
                        <input
                          id="edit-pmin"
                          type="number"
                          value={editPriceMin}
                          onChange={(e) => setEditPriceMin(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-frost-strong bg-white text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="edit-pmax"
                          className="block text-xs font-medium text-denim-muted mb-1"
                        >
                          Harga Max Baru (Rp)
                        </label>
                        <input
                          id="edit-pmax"
                          type="number"
                          value={editPriceMax}
                          onChange={(e) => setEditPriceMax(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-frost-strong bg-white text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="edit-wa"
                          className="block text-xs font-medium text-denim-muted mb-1"
                        >
                          No. WhatsApp Baru
                        </label>
                        <input
                          id="edit-wa"
                          type="text"
                          value={editWa}
                          onChange={(e) => setEditWa(e.target.value)}
                          placeholder="08xxxxxxxxxx"
                          className="w-full h-9 px-2.5 rounded-lg border border-frost-strong bg-white text-xs font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="edit-note"
                        className="block text-xs font-medium text-denim-muted mb-1"
                      >
                        Catatan perubahan *
                      </label>
                      <textarea
                        id="edit-note"
                        rows={2}
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="Jelaskan pembaruan yang Anda temui di lokasi..."
                        className="w-full p-2.5 rounded-lg border border-frost-strong bg-white text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={toolSubmitting}
                      className="h-9 px-4 rounded-lg bg-denim-deep text-white text-xs font-semibold hover:bg-denim-ink disabled:opacity-50 cursor-pointer"
                    >
                      {toolSubmitting ? 'Mengirim...' : 'Kirim Usulan Perubahan'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Reviews Section (FR-21, FR-22) */}
          <div className="pt-4 border-t border-frost space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-denim-ink">
                Ulasan Mahasiswa ({place.reviews.length})
              </h3>
              <span className="text-xs text-denim-muted">
                1 ulasan per akun · Email .ac.id terverifikasi
              </span>
            </div>

            {/* Review Form */}
            {!profile ? (
              <div className="p-4 rounded-xl bg-frost-soft border border-frost-border flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-denim-muted">
                  Pernah ngekos atau makan di sini? Login dengan Google untuk menulis ulasan (gunakan email <span className="font-mono">.ac.id</span> untuk lencana Mahasiswa Terverifikasi).
                </p>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="h-9 px-4 rounded-lg bg-denim-ink text-white text-xs font-semibold hover:bg-denim-deep whitespace-nowrap cursor-pointer"
                >
                  Login Google
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitReview}
                className="p-4 rounded-xl bg-frost-soft border border-frost-border space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-denim-ink">
                    Beri rating sebagai {profile.name}
                  </span>
                  <div className="flex items-center gap-1" role="radiogroup" aria-label="Pilih rating bintang">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rating ${star} bintang`}
                        onClick={() => setRating(star)}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= rating
                              ? 'fill-pistachio text-pistachio-deep'
                              : 'text-frost-strong'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={2}
                  aria-label="Tulis komentar ulasan"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Bagikan pengalaman jujur soal kebersihan, keamanan, porsi, atau keramahan..."
                  className="w-full p-2.5 rounded-lg border border-frost-strong bg-white text-xs text-denim-ink focus:outline-none focus:ring-2 focus:ring-denim/30"
                />

                {reviewFeedback && (
                  <p
                    className={`text-xs font-medium ${
                      reviewFeedback.type === 'ok' ? 'text-pistachio-deep' : 'text-red-700'
                    }`}
                  >
                    {reviewFeedback.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="h-9 px-4 rounded-lg bg-denim-deep text-white text-xs font-semibold hover:bg-denim-ink disabled:opacity-50 cursor-pointer"
                >
                  {reviewSubmitting ? 'Menyimpan...' : 'Kirim Ulasan'}
                </button>
              </form>
            )}

            {/* Review List */}
            {loading ? (
              <div className="space-y-2 animate-pulse">
                <div className="h-14 bg-frost rounded-xl" />
                <div className="h-14 bg-frost rounded-xl" />
              </div>
            ) : place.reviews.length === 0 ? (
              <p className="text-xs text-denim-muted py-2">
                Belum ada ulasan untuk tempat ini. Jadilah mahasiswa pertama yang mengulas!
              </p>
            ) : (
              <div className="divide-y divide-frost">
                {place.reviews.map((rev) => (
                  <div key={rev.id} className="py-3 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-denim-ink">
                          {rev.authorName}
                        </span>
                        {rev.isVerifiedStudent && (
                          <span className="inline-flex items-center gap-1 text-denim-deep font-medium">
                            <BadgeCheck className="w-3.5 h-3.5 text-denim" />
                            Mahasiswa terverifikasi
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-denim-muted font-mono tabular-nums">
                        <span className="inline-flex items-center gap-0.5 text-denim-ink font-semibold">
                          <Star className="w-3 h-3 fill-pistachio text-pistachio-deep" />
                          {rev.rating}.0
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatIndonesianDate(rev.createdAt)}</span>
                      </div>
                    </div>
                    <p className="text-xs text-denim-muted leading-relaxed mt-1.5">
                      {rev.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
