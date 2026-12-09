import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

maplibregl.setWorkerUrl(maplibreWorkerUrl);
import {
  CheckCircle2,
  Clock,
  ImagePlus,
  MapPin,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  FOOD_CATEGORY_LABELS,
  KOS_FACILITY_LABELS,
  type Campus,
  type FoodCategory,
  type KosGender,
  type PlaceSummary,
  type PlaceType,
} from '../types/kosmakan';
import { api, compressImageFile } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatPriceRange } from '../utils/geo';

interface ContributeModalProps {
  campuses: Campus[];
  defaultCampus: Campus | null;
  defaultAutoApprove?: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}

export function ContributeModal({
  campuses,
  defaultCampus,
  defaultAutoApprove = false,
  onClose,
  onSubmitted,
}: ContributeModalProps) {
  const { profile, signInWithGoogle } = useAuth();
  const [activeTab, setActiveTab] = useState<'form' | 'mine'>('form');
  const [mySubmissions, setMySubmissions] = useState<PlaceSummary[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);

  // Form fields
  const [type, setType] = useState<PlaceType>('kos');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [area, setArea] = useState(defaultCampus?.area || 'Ketintang');
  const [description, setDescription] = useState('');
  const [lat, setLat] = useState(defaultCampus?.lat ?? -7.3156);
  const [lng, setLng] = useState(defaultCampus?.lng ?? 112.7285);
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [contactWa, setContactWa] = useState('');

  // Kos-specific
  const [gender, setGender] = useState<KosGender>('putri');
  const [facilities, setFacilities] = useState<string[]>(['wifi', 'parkir']);
  const [roomsAvailable, setRoomsAvailable] = useState('2');

  // Food-specific
  const [category, setCategory] = useState<FoodCategory>('penyetan');
  const [isHalal, setIsHalal] = useState(true);
  const [openHours, setOpenHours] = useState('09:00 - 21:00');
  const [signatureMenu, setSignatureMenu] = useState('');

  // Photos (max 5)
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [autoApprove, setAutoApprove] = useState(defaultAutoApprove);

  // Validation & submit states
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Pin picker mini-map
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pinRef = useRef<maplibregl.Marker | null>(null);

  useEffect(() => {
    if (activeTab !== 'form') return;
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    try {
      const map = new maplibregl.Map({
        container,
        style: {
          version: 8,
          sources: {
            osm: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '&copy; OSM',
            },
          },
          layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
        },
        center: [lng, lat],
        zoom: 15,
      });

      const marker = new maplibregl.Marker({ color: '#5798D7', draggable: true })
        .setLngLat([lng, lat])
        .addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLngLat();
        setLat(Number(pos.lat.toFixed(6)));
        setLng(Number(pos.lng.toFixed(6)));
      });

      map.on('click', (e: maplibregl.MapMouseEvent) => {
        marker.setLngLat([e.lngLat.lng, e.lngLat.lat]);
        setLat(Number(e.lngLat.lat.toFixed(6)));
        setLng(Number(e.lngLat.lng.toFixed(6)));
      });

      mapRef.current = map;
      pinRef.current = marker;
    } catch {
      // Fallback coordinate inputs remain editable even without WebGL
    }

    return () => {
      pinRef.current?.remove();
      mapRef.current?.remove();
      mapRef.current = null;
      pinRef.current = null;
    };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'mine' && profile) {
      setLoadingMine(true);
      api
        .getMySubmissions()
        .then(setMySubmissions)
        .catch(() => setMySubmissions([]))
        .finally(() => setLoadingMine(false));
    }
  }, [activeTab, profile]);

  const jumpPinToCampus = (c: Campus) => {
    setLat(c.lat);
    setLng(c.lng);
    setArea(c.area);
    pinRef.current?.setLngLat([c.lng, c.lat]);
    mapRef.current?.flyTo({ center: [c.lng, c.lat], zoom: 15.2, duration: 400 });
  };

  const toggleFacility = (key: string) => {
    setFacilities((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setSubmitError(null);
    setUploadingPhoto(true);
    try {
      const remaining = 5 - photos.length;
      const compressed: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const dataUrl = await compressImageFile(file);
        compressed.push(dataUrl);
      }
      setPhotos((prev) => [...prev, ...compressed].slice(0, 5));
    } catch (err: any) {
      setSubmitError(err.message || 'Gagal memproses foto.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (name.trim().length < 3) {
      next.name = 'Nama tempat minimal 3 karakter.';
    }
    if (address.trim().length < 5) {
      next.address = 'Alamat lengkap minimal 5 karakter.';
    }
    if (area.trim().length < 2) {
      next.area = 'Area/kelurahan wajib diisi.';
    }
    const pMin = Number(priceMin);
    const pMax = priceMax.trim() ? Number(priceMax) : pMin;
    if (!priceMin.trim() || !Number.isFinite(pMin) || pMin < 1000) {
      next.priceMin =
        type === 'kos'
          ? 'Masukkan harga kos minimal per bulan (contoh: 750000).'
          : 'Masukkan harga makan minimal per porsi (contoh: 12000).';
    } else if (!Number.isFinite(pMax) || pMax < pMin) {
      next.priceMax = 'Harga maksimal tidak boleh lebih kecil dari harga minimal.';
    }
    if (lat < -7.55 || lat > -7.1 || lng < 112.55 || lng > 112.95) {
      next.location = 'Lokasi pin harus berada dalam wilayah Surabaya.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!validate()) return;

    if (!profile) {
      setSubmitError('Silakan login dengan Google terlebih dahulu sebelum mengirim tempat baru.');
      return;
    }

    const pMin = Math.round(Number(priceMin));
    const pMax = priceMax.trim() ? Math.round(Number(priceMax)) : pMin;

    setSubmitting(true);
    try {
      const res = await api.createPlace({
        type,
        name: name.trim(),
        address: address.trim(),
        area: area.trim(),
        description: description.trim(),
        lat,
        lng,
        priceMin: pMin,
        priceMax: pMax,
        contactWa: contactWa.trim() || null,
        photos,
        autoApprove: profile.role === 'admin' ? autoApprove : false,
        ...(type === 'kos'
          ? {
              kosDetail: {
                gender,
                facilities,
                roomsAvailable: Math.max(0, Number(roomsAvailable) || 1),
              },
            }
          : {
              foodDetail: {
                category,
                isHalal,
                openHours: openHours.trim() || '08:00 - 21:00',
                signatureMenu: signatureMenu.trim(),
              },
            }),
      });
      setSubmitSuccess(res.message);
      setName('');
      setAddress('');
      setDescription('');
      setPriceMin('');
      setPriceMax('');
      setContactWa('');
      setPhotos([]);
      onSubmitted();
    } catch (err: any) {
      setSubmitError(err.message || 'Gagal mengirim data tempat.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-denim-ink/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contribute-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-frost-border flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-frost-border bg-frost/60 shrink-0">
          <div>
            <h2 id="contribute-title" className="text-base font-bold text-denim-ink">
              Tambah Tempat Baru
            </h2>
            <p className="text-xs text-denim-muted mt-0.5">
              Bantu mahasiswa Surabaya menemukan kos dan makan hemat. Kiriman ditinjau moderator sebelum tayang.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup formulir tambah tempat"
            onClick={onClose}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-denim-muted hover:text-denim-ink hover:bg-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch: Form vs My Submissions */}
        <div className="px-5 pt-3 border-b border-frost flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('form')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'form'
                ? 'border-denim text-denim-ink'
                : 'border-transparent text-denim-muted hover:text-denim-ink'
            }`}
          >
            Formulir Kontribusi
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mine')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'mine'
                ? 'border-denim text-denim-ink'
                : 'border-transparent text-denim-muted hover:text-denim-ink'
            }`}
          >
            Status Kiriman Saya
          </button>
        </div>

        <div className="flex-1 overflow-y-auto thin-scroll p-5">
          {activeTab === 'mine' ? (
            !profile ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm font-semibold text-denim-ink">
                  Login untuk melihat riwayat kontribusi Anda
                </p>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="h-10 px-4 rounded-xl bg-denim-ink text-white text-xs font-semibold cursor-pointer"
                >
                  Login dengan Google
                </button>
              </div>
            ) : loadingMine ? (
              <p className="text-xs text-denim-muted py-8 text-center">
                Memuat kiriman Anda...
              </p>
            ) : mySubmissions.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-semibold text-denim-ink">
                  Belum ada kiriman tempat
                </p>
                <p className="text-xs text-denim-muted">
                  Tambahkan kos atau warung favorit di dekat kampusmu sekarang.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-frost">
                {mySubmissions.map((item) => (
                  <div key={item.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-denim-ink">{item.name}</p>
                      <p className="text-xs text-denim-muted mt-0.5">
                        {item.address} ·{' '}
                        <span className="font-mono">
                          {formatPriceRange(item.priceMin, item.priceMax, item.type)}
                        </span>
                      </p>
                      {item.status === 'rejected' && item.rejectionReason && (
                        <p className="text-xs text-red-700 mt-1">
                          Alasan penolakan: {item.rejectionReason}
                        </p>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
                        item.status === 'approved'
                          ? 'text-pistachio-deep'
                          : item.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-denim-deep'
                      }`}
                    >
                      {item.status === 'approved' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Tayang
                        </>
                      ) : item.status === 'rejected' ? (
                        <>
                          <XCircle className="w-3.5 h-3.5" /> Ditolak
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5" /> Menunggu moderasi
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {!profile && (
                <div className="p-3.5 rounded-xl bg-frost-soft border border-frost-border flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-denim-ink">
                    Anda dapat mengisi formulir sekarang, lalu login Google untuk mengirim ke antrean moderasi.
                  </p>
                  <button
                    type="button"
                    onClick={signInWithGoogle}
                    className="h-9 px-3.5 rounded-lg bg-denim-ink text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Login Google
                  </button>
                </div>
              )}

              {submitSuccess && (
                <div className="p-3.5 rounded-xl bg-pistachio-soft border border-pistachio-border text-pistachio-deep text-xs font-medium">
                  {submitSuccess}
                </div>
              )}

              {submitError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
                  {submitError}
                </div>
              )}

              {/* Step 1: Type */}
              <div>
                <span className="block text-xs font-semibold text-denim-ink mb-1.5">
                  1. Jenis Tempat
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType('kos')}
                    className={`h-11 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      type === 'kos'
                        ? 'bg-denim-deep text-white border-denim-deep'
                        : 'bg-white text-denim-ink border-frost-border hover:bg-frost'
                    }`}
                  >
                    Kos Mahasiswa
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('food')}
                    className={`h-11 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      type === 'food'
                        ? 'bg-pistachio text-denim-ink border-pistachio-hover'
                        : 'bg-white text-denim-ink border-frost-border hover:bg-frost'
                    }`}
                  >
                    Tempat Makan / Warkop
                  </button>
                </div>
              </div>

              {/* Step 2: Pin on Map */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-denim-ink">
                    2. Taruh Pin di Peta Surabaya (klik atau geser pin)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {campuses.slice(0, 4).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => jumpPinToCampus(c)}
                        className="text-[11px] font-medium text-denim-deep hover:underline cursor-pointer"
                      >
                        Ke {c.shortName}
                      </button>
                    ))}
                  </div>
                </div>
                <div
                  ref={mapContainerRef}
                  className="w-full h-48 rounded-xl border border-frost-border overflow-hidden bg-frost"
                />
                <div className="flex items-center justify-between text-[11px] text-denim-muted font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-denim-deep" />
                    {lat.toFixed(5)}, {lng.toFixed(5)}
                  </span>
                  {errors.location && (
                    <span className="text-red-600 font-sans">{errors.location}</span>
                  )}
                </div>
              </div>

              {/* Step 3: Core Info */}
              <div className="space-y-3">
                <span className="block text-xs font-semibold text-denim-ink">
                  3. Informasi Utama
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="c-name" className="block text-xs font-medium text-denim-muted mb-1">
                      Nama Tempat *
                    </label>
                    <input
                      id="c-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={
                        type === 'kos'
                          ? 'Contoh: Kos Putri Melati Ketintang'
                          : 'Contoh: Penyetan Cak Budi UNESA'
                      }
                      className="w-full h-10 px-3 rounded-xl border border-frost-strong text-xs text-denim-ink focus:outline-none focus:border-denim focus:ring-2 focus:ring-denim/25"
                    />
                    {errors.name && (
                      <p className="text-[11px] text-red-600 mt-1">{errors.name}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="c-area" className="block text-xs font-medium text-denim-muted mb-1">
                      Area / Kelurahan *
                    </label>
                    <input
                      id="c-area"
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="Ketintang, Keputih, Dharmawangsa..."
                      className="w-full h-10 px-3 rounded-xl border border-frost-strong text-xs text-denim-ink focus:outline-none focus:border-denim focus:ring-2 focus:ring-denim/25"
                    />
                    {errors.area && (
                      <p className="text-[11px] text-red-600 mt-1">{errors.area}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="c-address" className="block text-xs font-medium text-denim-muted mb-1">
                    Alamat Lengkap *
                  </label>
                  <input
                    id="c-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Jl. Ketintang Baru IV No. 12, Gayungan"
                    className="w-full h-10 px-3 rounded-xl border border-frost-strong text-xs text-denim-ink focus:outline-none focus:border-denim focus:ring-2 focus:ring-denim/25"
                  />
                  {errors.address && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.address}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="c-pmin" className="block text-xs font-medium text-denim-muted mb-1">
                      {type === 'kos' ? 'Harga Min / bln (Rp) *' : 'Harga Min / porsi (Rp) *'}
                    </label>
                    <input
                      id="c-pmin"
                      type="number"
                      value={priceMin}
                      onChange={(e) => setPriceMin(e.target.value)}
                      placeholder={type === 'kos' ? '750000' : '12000'}
                      className="w-full h-10 px-3 rounded-xl border border-frost-strong text-xs font-mono"
                    />
                    {errors.priceMin && (
                      <p className="text-[11px] text-red-600 mt-1">{errors.priceMin}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="c-pmax" className="block text-xs font-medium text-denim-muted mb-1">
                      Harga Max (opsional)
                    </label>
                    <input
                      id="c-pmax"
                      type="number"
                      value={priceMax}
                      onChange={(e) => setPriceMax(e.target.value)}
                      placeholder={type === 'kos' ? '1100000' : '20000'}
                      className="w-full h-10 px-3 rounded-xl border border-frost-strong text-xs font-mono"
                    />
                    {errors.priceMax && (
                      <p className="text-[11px] text-red-600 mt-1">{errors.priceMax}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="c-wa" className="block text-xs font-medium text-denim-muted mb-1">
                      No. WhatsApp Pemilik
                    </label>
                    <input
                      id="c-wa"
                      type="text"
                      value={contactWa}
                      onChange={(e) => setContactWa(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className="w-full h-10 px-3 rounded-xl border border-frost-strong text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Conditional Kos / Food fields */}
                {type === 'kos' ? (
                  <div className="p-4 rounded-xl bg-frost-soft border border-frost-border space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="c-gender" className="block text-xs font-medium text-denim-muted mb-1">
                          Tipe Kos
                        </label>
                        <select
                          id="c-gender"
                          value={gender}
                          onChange={(e) => setGender(e.target.value as KosGender)}
                          className="w-full h-9 px-2.5 rounded-lg border border-frost-strong bg-white text-xs text-denim-ink"
                        >
                          <option value="putra">Putra</option>
                          <option value="putri">Putri</option>
                          <option value="campur">Campur</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="c-rooms" className="block text-xs font-medium text-denim-muted mb-1">
                          Perkiraan Kamar Kosong
                        </label>
                        <input
                          id="c-rooms"
                          type="number"
                          min={0}
                          value={roomsAvailable}
                          onChange={(e) => setRoomsAvailable(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-frost-strong bg-white text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-denim-muted mb-1.5">
                        Fasilitas
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(KOS_FACILITY_LABELS).map(([k, lbl]) => {
                          const active = facilities.includes(k);
                          return (
                            <button
                              key={k}
                              type="button"
                              onClick={() => toggleFacility(k)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-denim-deep text-white border-denim-deep'
                                  : 'bg-white text-denim-ink border-frost-border hover:bg-frost'
                              }`}
                            >
                              {lbl}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-pistachio-soft/60 border border-pistachio-border space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="c-foodcat" className="block text-xs font-medium text-denim-muted mb-1">
                          Kategori Makanan
                        </label>
                        <select
                          id="c-foodcat"
                          value={category}
                          onChange={(e) => setCategory(e.target.value as FoodCategory)}
                          className="w-full h-9 px-2.5 rounded-lg border border-frost-strong bg-white text-xs text-denim-ink"
                        >
                          {Object.entries(FOOD_CATEGORY_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="c-hours" className="block text-xs font-medium text-denim-muted mb-1">
                          Jam Buka
                        </label>
                        <input
                          id="c-hours"
                          type="text"
                          value={openHours}
                          onChange={(e) => setOpenHours(e.target.value)}
                          placeholder="08:00 - 21:00"
                          className="w-full h-9 px-2.5 rounded-lg border border-frost-strong bg-white text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="c-sig" className="block text-xs font-medium text-denim-muted mb-1">
                        Menu Andalan
                      </label>
                      <input
                        id="c-sig"
                        type="text"
                        value={signatureMenu}
                        onChange={(e) => setSignatureMenu(e.target.value)}
                        placeholder="Contoh: Nasi Ayam Penyet + Es Teh Rp 14.000"
                        className="w-full h-9 px-2.5 rounded-lg border border-frost-strong bg-white text-xs"
                      />
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs font-medium text-denim-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isHalal}
                        onChange={(e) => setIsHalal(e.target.checked)}
                        className="rounded border-frost-strong accent-pistachio-deep"
                      />
                      Tempat makan Halal
                    </label>
                  </div>
                )}

                <div>
                  <label htmlFor="c-desc" className="block text-xs font-medium text-denim-muted mb-1">
                    Deskripsi singkat
                  </label>
                  <textarea
                    id="c-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ceritakan akses jalan, suasana, aturan kos, atau porsi makan..."
                    className="w-full p-2.5 rounded-xl border border-frost-strong text-xs text-denim-ink"
                  />
                </div>
              </div>

              {/* Step 4: Photos (max 5, client-compressed) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-denim-ink">
                    4. Foto Lokasi (maks. 5 foto, otomatis dikompresi)
                  </span>
                  <span className="text-[11px] font-mono text-denim-muted">
                    {photos.length}/5
                  </span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {photos.map((url, idx) => (
                    <div
                      key={idx}
                      className="relative w-20 h-20 rounded-xl overflow-hidden border border-frost-border"
                    >
                      <img
                        src={url}
                        alt={`Preview foto ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        aria-label={`Hapus foto ${idx + 1}`}
                        onClick={() =>
                          setPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-denim-ink/80 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}

                  {photos.length < 5 && (
                    <label className="w-20 h-20 rounded-xl border border-dashed border-frost-strong bg-frost-soft hover:bg-frost flex flex-col items-center justify-center gap-1 text-[11px] text-denim-muted cursor-pointer transition-colors">
                      <ImagePlus className="w-4 h-4 text-denim-deep" />
                      <span>{uploadingPhoto ? '...' : 'Unggah'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handlePhotoUpload}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
              </div>

              {profile?.role === 'admin' && (
                <label className="flex items-center gap-2 p-3 rounded-xl bg-pistachio-soft border border-pistachio-border text-xs font-medium text-denim-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoApprove}
                    onChange={(e) => setAutoApprove(e.target.checked)}
                    className="rounded border-pistachio-deep accent-pistachio-deep"
                  />
                  Langsung tayangkan di peta publik (mode Admin)
                </label>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-frost">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 px-4 rounded-xl border border-frost-border text-xs font-semibold text-denim-ink hover:bg-frost cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 px-5 rounded-xl bg-pistachio text-denim-ink text-xs font-bold hover:bg-pistachio-hover disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'Mengirim...'
                    : profile?.role === 'admin' && autoApprove
                      ? 'Simpan & Tayangkan'
                      : 'Kirim untuk Moderasi'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
