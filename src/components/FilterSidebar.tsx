import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Heart,
  MapPin,
  Scale,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import {
  FOOD_CATEGORY_LABELS,
  KOS_FACILITY_LABELS,
  KOS_GENDER_LABELS,
  type Campus,
  type FilterState,
  type FoodCategory,
  type KosGender,
  type PlaceSummary,
  type SortOption,
} from '../types/kosmakan';
import {
  formatDistance,
  formatPriceRange,
  isStaleVerification,
} from '../utils/geo';
import { ResilientImage } from './ResilientImage';

interface FilterSidebarProps {
  campuses: Campus[];
  selectedCampus: Campus | null;
  onSelectCampus: (campusId: number) => void;
  filters: FilterState;
  onChangeFilters: (next: FilterState) => void;
  places: PlaceSummary[];
  loading: boolean;
  error: string | null;
  selectedPlaceId: string | null;
  favoriteIds: Set<string>;
  compareIds: string[];
  onSelectPlace: (place: PlaceSummary) => void;
  onToggleFavorite: (placeId: string) => void;
  onToggleCompare: (placeId: string) => void;
  onResetFilters: () => void;
}

const DISTANCE_OPTIONS = [
  { label: '≤ 500 m', value: 500 },
  { label: '≤ 1 km', value: 1000 },
  { label: '≤ 2 km', value: 2000 },
  { label: '≤ 5 km', value: 5000 },
  { label: 'Semua Surabaya', value: 0 },
];

const KOS_PRICE_OPTIONS = [
  { label: 'Semua harga', value: 0 },
  { label: '≤ Rp 700rb', value: 700000 },
  { label: '≤ Rp 1 juta', value: 1000000 },
  { label: '≤ Rp 1,5 juta', value: 1500000 },
];

const FOOD_PRICE_OPTIONS = [
  { label: 'Semua harga', value: 0 },
  { label: '≤ Rp 12rb', value: 12000 },
  { label: '≤ Rp 15rb', value: 15000 },
  { label: '≤ Rp 20rb', value: 20000 },
];

export function FilterSidebar({
  campuses,
  selectedCampus,
  onSelectCampus,
  filters,
  onChangeFilters,
  places,
  loading,
  error,
  selectedPlaceId,
  favoriteIds,
  compareIds,
  onSelectPlace,
  onToggleFavorite,
  onToggleCompare,
  onResetFilters,
}: FilterSidebarProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilterCount =
    (filters.maxDistanceMeters > 0 && filters.maxDistanceMeters < 5000 ? 1 : 0) +
    (filters.kosGender !== 'all' ? 1 : 0) +
    (filters.kosMaxPrice > 0 ? 1 : 0) +
    filters.kosFacilities.length +
    (filters.foodMaxPrice > 0 ? 1 : 0) +
    (filters.foodCategory !== 'all' ? 1 : 0) +
    (filters.foodHalalOnly ? 1 : 0);

  const toggleFacility = (key: string) => {
    const exists = filters.kosFacilities.includes(key);
    onChangeFilters({
      ...filters,
      kosFacilities: exists
        ? filters.kosFacilities.filter((f) => f !== key)
        : [...filters.kosFacilities, key],
    });
  };

  return (
    <aside className="flex flex-col h-full bg-white border-r border-frost-border overflow-hidden">
      {/* Campus & Primary Search Controls */}
      <div className="p-4 border-b border-frost-border space-y-3 shrink-0 bg-frost-soft/70">
        {/* Campus Selector (FR-03) */}
        <div>
          <label
            htmlFor="campus-selector"
            className="block text-xs font-medium text-denim-muted mb-1"
          >
            Kampus acuan
          </label>
          <div className="relative">
            <MapPin className="w-4 h-4 text-denim-deep absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="campus-selector"
              value={selectedCampus?.id ?? ''}
              onChange={(e) => onSelectCampus(Number(e.target.value))}
              className="w-full h-11 pl-9 pr-3 rounded-xl border border-frost-strong bg-white text-sm font-semibold text-denim-ink focus:outline-none focus:ring-2 focus:ring-denim/30 focus:border-denim"
            >
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortName} — {c.area}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search Input (FR-08) */}
        <div className="relative">
          <Search className="w-4 h-4 text-denim-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Cari kos, warung, atau area"
            value={filters.search}
            onChange={(e) =>
              onChangeFilters({ ...filters, search: e.target.value })
            }
            placeholder="Cari nama kos, penyetan, atau jalan..."
            className="w-full h-10 pl-9 pr-8 rounded-xl border border-frost-border bg-white text-sm text-denim-ink placeholder:text-denim-subtle focus:outline-none focus:ring-2 focus:ring-denim/30 focus:border-denim"
          />
          {filters.search && (
            <button
              type="button"
              aria-label="Hapus pencarian"
              onClick={() => onChangeFilters({ ...filters, search: '' })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-denim-subtle hover:text-denim-ink cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Type Segmented Control + Filter Toggle */}
        <div className="flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Filter jenis tempat"
            className="grid grid-cols-3 gap-1 p-1 bg-frost rounded-xl flex-1 border border-frost-border/60"
          >
            {(
              [
                { key: 'all', label: 'Semua' },
                { key: 'kos', label: 'Kos' },
                { key: 'food', label: 'Makan' },
              ] as const
            ).map((tab) => {
              const active = filters.type === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    onChangeFilters({ ...filters, type: tab.key })
                  }
                  className={`h-8 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? tab.key === 'food'
                        ? 'bg-pistachio text-denim-ink shadow-xs'
                        : tab.key === 'kos'
                          ? 'bg-denim-deep text-white shadow-xs'
                          : 'bg-denim-ink text-white shadow-xs'
                      : 'text-denim-muted hover:text-denim-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((v) => !v)}
            className={`h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filtersOpen || activeFilterCount > 0
                ? 'border-denim-ink bg-denim-ink text-white'
                : 'border-frost-border bg-white text-denim-ink hover:bg-frost'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
        </div>

        {/* Collapsible Detailed Filters (FR-04, FR-05) */}
        {filtersOpen && (
          <div className="pt-3 border-t border-frost-border space-y-3.5">
            {/* Distance Radius */}
            <div>
              <span className="block text-xs font-medium text-denim-muted mb-1.5">
                Jarak maksimal ke {selectedCampus?.shortName || 'kampus'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {DISTANCE_OPTIONS.map((opt) => {
                  const active = filters.maxDistanceMeters === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onChangeFilters({
                          ...filters,
                          maxDistanceMeters: opt.value,
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-denim-ink text-white border-denim-ink'
                          : 'bg-white text-denim-ink border-frost-border hover:bg-frost'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Kos-Specific Filters */}
            {(filters.type === 'kos' || filters.type === 'all') && (
              <div className="space-y-2.5 pt-2 border-t border-frost-border">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="kos-max-price"
                      className="block text-xs font-medium text-denim-muted mb-1"
                    >
                      Budget Kos / bulan
                    </label>
                    <select
                      id="kos-max-price"
                      value={filters.kosMaxPrice}
                      onChange={(e) =>
                        onChangeFilters({
                          ...filters,
                          kosMaxPrice: Number(e.target.value),
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-frost-strong text-xs text-denim-ink bg-white"
                    >
                      {KOS_PRICE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="kos-gender"
                      className="block text-xs font-medium text-denim-muted mb-1"
                    >
                      Tipe Kos
                    </label>
                    <select
                      id="kos-gender"
                      value={filters.kosGender}
                      onChange={(e) =>
                        onChangeFilters({
                          ...filters,
                          kosGender: e.target.value as 'all' | KosGender,
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-frost-strong text-xs text-denim-ink bg-white"
                    >
                      <option value="all">Semua tipe</option>
                      <option value="putra">Putra</option>
                      <option value="putri">Putri</option>
                      <option value="campur">Campur</option>
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-denim-muted mb-1.5">
                    Fasilitas wajib
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(KOS_FACILITY_LABELS).map(([key, label]) => {
                      const active = filters.kosFacilities.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleFacility(key)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-denim-deep text-white border-denim-deep'
                              : 'bg-white text-denim-ink border-frost-border hover:bg-frost'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Food-Specific Filters */}
            {(filters.type === 'food' || filters.type === 'all') && (
              <div className="space-y-2.5 pt-2 border-t border-frost-border">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="food-max-price"
                      className="block text-xs font-medium text-denim-muted mb-1"
                    >
                      Harga Makan / porsi
                    </label>
                    <select
                      id="food-max-price"
                      value={filters.foodMaxPrice}
                      onChange={(e) =>
                        onChangeFilters({
                          ...filters,
                          foodMaxPrice: Number(e.target.value),
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-frost-strong text-xs text-denim-ink bg-white"
                    >
                      {FOOD_PRICE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="food-category"
                      className="block text-xs font-medium text-denim-muted mb-1"
                    >
                      Kategori Makan
                    </label>
                    <select
                      id="food-category"
                      value={filters.foodCategory}
                      onChange={(e) =>
                        onChangeFilters({
                          ...filters,
                          foodCategory: e.target.value as 'all' | FoodCategory,
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-frost-strong text-xs text-denim-ink bg-white"
                    >
                      <option value="all">Semua kategori</option>
                      {Object.entries(FOOD_CATEGORY_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-denim-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.foodHalalOnly}
                    onChange={(e) =>
                      onChangeFilters({
                        ...filters,
                        foodHalalOnly: e.target.checked,
                      })
                    }
                    className="rounded border-frost-strong accent-pistachio-deep"
                  />
                  Hanya tampilkan tempat makan Halal
                </label>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onResetFilters}
                className="text-xs font-medium text-denim-muted hover:text-denim-ink underline underline-offset-2 cursor-pointer"
              >
                Reset semua filter
              </button>
            </div>
          </div>
        )}

        {/* Result Count & Sort Row (FR-06) */}
        <div className="flex items-center justify-between gap-2 pt-1 text-xs text-denim-muted">
          <span className="font-mono tabular-nums" data-testid="results-count">
            {places.length} tempat ditemukan
          </span>
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-denim-subtle" />
            <label htmlFor="sort-select" className="sr-only">
              Urutkan hasil
            </label>
            <select
              id="sort-select"
              value={filters.sortBy}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  sortBy: e.target.value as SortOption,
                })
              }
              className="text-xs font-semibold text-denim-ink bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="distance">Terdekat</option>
              <option value="price_asc">Termurah</option>
              <option value="price_desc">Termahal</option>
              <option value="rating">Rating tertinggi</option>
            </select>
          </div>
        </div>
      </div>

      {/* Scrollable Results List */}
      <div className="flex-1 overflow-y-auto thin-scroll divide-y divide-frost">
        {loading ? (
          <div className="p-4 space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex gap-3 animate-pulse">
                <div className="w-24 h-20 rounded-xl bg-frost shrink-0" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-3.5 bg-frost rounded w-3/4" />
                  <div className="h-3 bg-frost-soft rounded w-1/2" />
                  <div className="h-3.5 bg-frost rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-6 text-center space-y-2">
            <p className="text-sm font-semibold text-red-700">{error}</p>
            <p className="text-xs text-denim-muted">
              Coba muat ulang halaman beberapa saat lagi.
            </p>
          </div>
        ) : places.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-denim-ink">
              Belum ada tempat yang cocok dengan filter ini
            </p>
            <p className="text-xs text-denim-muted max-w-xs mx-auto leading-relaxed">
              Coba perluas radius jarak ke kampus, ubah batas harga, atau reset filter untuk melihat seluruh listing sekitar{' '}
              {selectedCampus?.shortName || 'Surabaya'}.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="px-4 py-2 rounded-xl bg-denim-ink text-white text-xs font-semibold hover:bg-denim-deep transition-colors cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          places.map((place) => {
            const isSelected = place.id === selectedPlaceId;
            const isFav = favoriteIds.has(place.id);
            const isCompared = compareIds.includes(place.id);
            const stale = isStaleVerification(place.lastVerifiedAt);

            return (
              <article
                key={place.id}
                className={`p-4 transition-colors ${
                  isSelected ? 'bg-frost' : 'hover:bg-frost-soft'
                }`}
              >
                <div className="flex gap-3.5">
                  <button
                    type="button"
                    onClick={() => onSelectPlace(place)}
                    aria-label={`Lihat detail ${place.name}`}
                    className="w-24 h-24 rounded-xl overflow-hidden shrink-0 border border-frost-border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim"
                  >
                    <ResilientImage
                      src={place.photos[0]?.url}
                      alt={place.name}
                      type={place.type}
                    />
                  </button>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      {/* Clean Zero-Pill Metadata Line */}
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-denim-subtle truncate">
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
                        <span className="font-mono tabular-nums text-denim-muted">
                          {formatDistance(place.distanceMeters ?? 0)}
                        </span>
                        {place.reviewCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 text-denim-ink font-mono tabular-nums">
                              <Star className="w-3 h-3 fill-pistachio text-pistachio-deep" />
                              {place.avgRating.toFixed(1)}
                            </span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectPlace(place)}
                        className="text-left block w-full mt-0.5 cursor-pointer group"
                      >
                        <h3 className="text-sm font-bold text-denim-ink group-hover:text-denim-deep transition-colors line-clamp-1">
                          {place.name}
                        </h3>
                      </button>

                      <p className="text-xs text-denim-muted line-clamp-1 mt-0.5">
                        {place.address}
                      </p>

                      {stale && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 mt-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          Mungkin usang (&gt;90 hari)
                        </p>
                      )}
                    </div>

                    <div className="mt-2 space-y-2">
                      <p className="text-xs font-mono font-bold tabular-nums text-denim-ink whitespace-nowrap truncate">
                        {formatPriceRange(place.priceMin, place.priceMax, place.type)}
                      </p>

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectPlace(place)}
                          className="text-[11px] font-semibold text-denim-deep hover:text-denim-ink underline decoration-denim/60 underline-offset-2 cursor-pointer whitespace-nowrap"
                        >
                          Lihat detail
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {place.type === 'kos' && (
                            <button
                              type="button"
                              onClick={() => onToggleCompare(place.id)}
                              aria-label={
                                isCompared
                                  ? `Hapus ${place.name} dari perbandingan`
                                  : `Bandingkan ${place.name}`
                              }
                              className={`h-7 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border transition-colors cursor-pointer whitespace-nowrap ${
                                isCompared
                                  ? 'bg-denim-deep text-white border-denim-deep'
                                  : 'bg-white text-denim-muted border-frost-border hover:text-denim-ink hover:bg-frost-soft'
                              }`}
                            >
                              <Scale className="w-3 h-3" />
                              {isCompared ? 'Dipilih' : 'Bandingkan'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(place.id)}
                            aria-label={
                              isFav
                                ? `Hapus ${place.name} dari favorit`
                                : `Simpan ${place.name} ke favorit`
                            }
                            className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                              isFav
                                ? 'bg-rose-50 text-rose-600 border-rose-200'
                                : 'bg-white text-denim-subtle border-frost-border hover:text-denim-ink hover:bg-frost-soft'
                            }`}
                          >
                            <Heart
                              className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-600' : ''}`}
                            />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </aside>
  );
}
