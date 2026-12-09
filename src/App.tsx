import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  List,
  LogOut,
  Map as MapIcon,
  Plus,
  Scale,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { api } from './lib/api';
import { filterAndSortPlaces } from './utils/geo';
import type {
  Campus,
  FilterState,
  PlaceSummary,
  RouteResult,
} from './types/kosmakan';
import { FilterSidebar } from './components/FilterSidebar';
import { SurabayaMap } from './components/SurabayaMap';
import { PlaceDetailModal } from './components/PlaceDetailModal';
import { ContributeModal } from './components/ContributeModal';
import { CompareModal } from './components/CompareModal';
import { AdminDashboard } from './components/AdminDashboard';
import { PrivacyModal } from './components/PrivacyModal';

const FAVORITES_STORAGE_KEY = 'kosmakan_sby_favorites_v1';

const DEFAULT_FILTERS: FilterState = {
  type: 'all',
  search: '',
  maxDistanceMeters: 5000,
  sortBy: 'distance',
  favoritesOnly: false,
  kosMaxPrice: 0,
  kosGender: 'all',
  kosFacilities: [],
  foodMaxPrice: 0,
  foodCategory: 'all',
  foodHalalOnly: false,
};

function loadSavedFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function getInitialView(): 'explore' | 'admin' {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
    return 'admin';
  }
  return 'explore';
}

function KosMakanShell() {
  const { profile, loading: authLoading, authError, signInWithGoogle, logout, clearAuthError } =
    useAuth();

  const [view, setView] = useState<'explore' | 'admin'>(getInitialView);
  const [mobilePane, setMobilePane] = useState<'list' | 'map'>('list');
  const prevUidRef = useRef<string | null>(null);

  const navigateView = useCallback((next: 'explore' | 'admin') => {
    setView(next);
    if (typeof window !== 'undefined') {
      const targetPath = next === 'admin' ? '/admin' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
  }, []);

  // Sync browser Back / Forward buttons
  useEffect(() => {
    const onPopState = () => {
      setView(getInitialView());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Auto-redirect into dedicated Admin Dashboard immediately after admin logs in
  useEffect(() => {
    if (authLoading) return;
    const currentUid = profile?.uid ?? null;
    const justLoggedIn = prevUidRef.current === null && currentUid !== null;
    if (justLoggedIn && profile?.role === 'admin') {
      navigateView('admin');
    }
    prevUidRef.current = currentUid;
  }, [profile?.uid, profile?.role, authLoading, navigateView]);

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [selectedCampusId, setSelectedCampusId] = useState<number | null>(null);
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => loadSavedFavorites());
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Active overlays / selections
  const [selectedPlace, setSelectedPlace] = useState<PlaceSummary | null>(null);
  const [activeRoute, setActiveRoute] = useState<{
    place: PlaceSummary;
    campus: Campus;
    route: RouteResult;
  } | null>(null);
  const [contributeOpen, setContributeOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const fetchInitialData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [campusList, placeList] = await Promise.all([
        api.getCampuses(),
        api.getPlaces(),
      ]);
      setCampuses(campusList);
      setPlaces(placeList);
      setSelectedCampusId((prev) => prev ?? campusList[0]?.id ?? null);
    } catch (err: any) {
      setDataError(err.message || 'Gagal memuat data Surabaya.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  const selectedCampus = useMemo(
    () => campuses.find((c) => c.id === selectedCampusId) ?? campuses[0] ?? null,
    [campuses, selectedCampusId]
  );

  const filteredPlaces = useMemo(
    () => filterAndSortPlaces(places, filters, selectedCampus, favoriteIds),
    [places, filters, selectedCampus, favoriteIds]
  );

  const comparedPlaces = useMemo(
    () =>
      compareIds
        .map((id) => places.find((p) => p.id === id))
        .filter((p): p is PlaceSummary => Boolean(p)),
    [compareIds, places]
  );

  const toggleFavorite = (placeId: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(placeId)) next.delete(placeId);
      else next.add(placeId);
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  };

  const toggleCompare = (placeId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(placeId)) return prev.filter((id) => id !== placeId);
      if (prev.length >= 3) return [...prev.slice(1), placeId];
      return [...prev, placeId];
    });
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  const handleOpenFavorites = () => {
    navigateView('explore');
    setFilters((prev) => ({ ...prev, favoritesOnly: !prev.favoritesOnly }));
  };

  const handleShowRouteOnMap = (
    place: PlaceSummary,
    campus: Campus,
    route: RouteResult
  ) => {
    setActiveRoute({ place, campus, route });
    setSelectedPlace(null);
    navigateView('explore');
    setMobilePane('map');
  };

  // Dedicated Full-Viewport Admin Workspace Shell
  if (view === 'admin') {
    return (
      <>
        <AdminDashboard
          onDataChanged={fetchInitialData}
          onExitToPublicMap={() => navigateView('explore')}
          onOpenAddListing={() => setContributeOpen(true)}
        />
        {contributeOpen && (
          <ContributeModal
            campuses={campuses}
            defaultCampus={selectedCampus}
            defaultAutoApprove={true}
            onClose={() => setContributeOpen(false)}
            onSubmitted={fetchInitialData}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col lg:overflow-hidden bg-frost text-denim-ink">
      {/* Top Bar Contract: 3 clean single-line zones */}
      <header className="sticky top-0 z-30 h-14 bg-frost/95 backdrop-blur-md border-b border-frost-border px-4 sm:px-6 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            navigateView('explore');
            setFilters((prev) => ({ ...prev, favoritesOnly: false }));
          }}
          className="text-base sm:text-lg font-extrabold tracking-tight text-denim-ink whitespace-nowrap shrink-0 cursor-pointer"
        >
          KosMakan <span className="text-denim-deep">Sby</span>
        </button>

        {/* Zone 2: Concise single-line navigation links (Moderasi hidden from non-admins) */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-denim-muted"
        >
          <button
            type="button"
            onClick={() => {
              navigateView('explore');
              setFilters((prev) => ({ ...prev, favoritesOnly: false }));
            }}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              !filters.favoritesOnly
                ? 'text-denim-ink font-semibold underline decoration-denim decoration-2 underline-offset-8'
                : 'hover:text-denim-ink'
            }`}
          >
            Jelajah
          </button>

          <button
            type="button"
            onClick={handleOpenFavorites}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              filters.favoritesOnly
                ? 'text-denim-ink font-semibold underline decoration-denim decoration-2 underline-offset-8'
                : 'hover:text-denim-ink'
            }`}
          >
            Favorit{favoriteIds.size > 0 ? ` (${favoriteIds.size})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="whitespace-nowrap shrink-0 hover:text-denim-ink transition-colors cursor-pointer"
          >
            Bandingkan{compareIds.length > 0 ? ` (${compareIds.length})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="whitespace-nowrap shrink-0 hover:text-denim-ink transition-colors cursor-pointer"
          >
            Privasi
          </button>

          {profile?.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigateView('admin')}
              className="whitespace-nowrap shrink-0 text-denim-deep hover:text-denim-ink font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-denim" />
              Panel Admin
            </button>
          )}
        </nav>

        {/* Zone 3: Auth & Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          {!authLoading &&
            (profile ? (
              <div className="hidden sm:flex items-center gap-2 text-xs text-denim-ink pr-1">
                <span className="font-medium max-w-[140px] truncate inline-flex items-center gap-1">
                  {profile.isVerifiedStudent && (
                    <BadgeCheck
                      className="w-3.5 h-3.5 text-denim-deep shrink-0"
                      aria-label="Mahasiswa terverifikasi"
                    />
                  )}
                  {profile.name}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Keluar dari akun"
                  className="p-1.5 rounded-lg text-denim-muted hover:text-denim-ink hover:bg-white/70 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="h-9 px-3 rounded-lg text-xs font-semibold text-denim-ink hover:bg-white/80 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-denim-deep" />
                Masuk
              </button>
            ))}

          <button
            type="button"
            onClick={() => setContributeOpen(true)}
            className="h-9 px-3.5 rounded-lg bg-pistachio text-denim-ink text-xs font-bold hover:bg-pistachio-hover transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Tempat
          </button>
        </div>
      </header>

      {/* Subtle Auth Error Notice if popup fails */}
      {authError && (
        <div className="bg-pistachio-soft border-b border-pistachio-border px-4 py-2 text-xs text-denim-ink flex items-center justify-between gap-2">
          <span>{authError}</span>
          <button
            type="button"
            onClick={clearAuthError}
            className="font-semibold underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Mobile Compact Navigation & View Switcher */}
      <div className="lg:hidden sticky top-14 z-20 bg-white border-b border-frost-border px-3 py-2 flex items-center justify-between gap-2">
        <div className="inline-flex p-0.5 bg-frost rounded-lg">
          <button
            type="button"
            onClick={() => setMobilePane('list')}
            className={`h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              mobilePane === 'list'
                ? 'bg-white text-denim-ink shadow-xs'
                : 'text-denim-muted'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Daftar ({filteredPlaces.length})
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('map')}
            className={`h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              mobilePane === 'map'
                ? 'bg-white text-denim-ink shadow-xs'
                : 'text-denim-muted'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            Peta
          </button>
        </div>

        <div className="flex items-center gap-2.5 text-[11px] font-medium text-denim-muted shrink-0">
          <button
            type="button"
            onClick={handleOpenFavorites}
            className={`cursor-pointer whitespace-nowrap ${filters.favoritesOnly ? 'text-denim-ink font-semibold' : ''}`}
          >
            Favorit{favoriteIds.size > 0 ? ` (${favoriteIds.size})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="cursor-pointer whitespace-nowrap"
          >
            Banding{compareIds.length > 0 ? ` (${compareIds.length})` : ''}
          </button>
          {profile?.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigateView('admin')}
              className="cursor-pointer whitespace-nowrap text-denim-deep font-semibold"
            >
              Admin
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row relative">
          {/* Left Filter & Listing Sidebar */}
          <div
            className={`${
              mobilePane === 'list' ? 'block' : 'hidden'
            } lg:block w-full lg:w-[430px] xl:w-[460px] lg:h-full min-h-0 shrink-0`}
          >
            <FilterSidebar
              campuses={campuses}
              selectedCampus={selectedCampus}
              onSelectCampus={(id) => {
                setSelectedCampusId(id);
                setActiveRoute(null);
              }}
              filters={filters}
              onChangeFilters={setFilters}
              places={filteredPlaces}
              loading={loadingData}
              error={dataError}
              selectedPlaceId={selectedPlace?.id ?? activeRoute?.place.id ?? null}
              favoriteIds={favoriteIds}
              compareIds={compareIds}
              onSelectPlace={(p) => setSelectedPlace(p)}
              onToggleFavorite={toggleFavorite}
              onToggleCompare={toggleCompare}
              onResetFilters={handleResetFilters}
            />
          </div>

          {/* Right Interactive MapLibre Map */}
          <div
            className={`${
              mobilePane === 'map' ? 'block h-[calc(100vh-104px)] w-full' : 'hidden'
            } lg:block lg:flex-1 lg:h-full min-h-0 relative`}
          >
            <SurabayaMap
              campuses={campuses}
              selectedCampus={selectedCampus}
              places={filteredPlaces}
              selectedPlaceId={selectedPlace?.id ?? activeRoute?.place.id ?? null}
              activeRoute={activeRoute}
              onSelectPlace={(p) => setSelectedPlace(p)}
              onClearRoute={() => setActiveRoute(null)}
            />
          </div>

          {/* Floating Compare Tray when 1-3 Kos are selected */}
          {compareIds.length > 0 && (
            <div className="fixed bottom-4 right-4 z-30 bg-denim-ink text-white rounded-2xl shadow-xl border border-denim/30 px-4 py-2.5 flex items-center gap-3">
              <div className="flex items-center gap-2 text-xs">
                <Scale className="w-4 h-4 text-pistachio" />
                <span className="font-medium font-mono tabular-nums">
                  {compareIds.length} kos dipilih
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="h-8 px-3 rounded-lg bg-pistachio hover:bg-pistachio-hover text-denim-ink text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                Bandingkan
              </button>
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="text-xs text-frost/80 hover:text-white cursor-pointer"
              >
                Reset
              </button>
            </div>
          )}
        </main>

      {/* Detail Modal */}
      {selectedPlace && (
        <PlaceDetailModal
          placeSummary={selectedPlace}
          campus={selectedCampus}
          isFavorite={favoriteIds.has(selectedPlace.id)}
          isCompared={compareIds.includes(selectedPlace.id)}
          onClose={() => setSelectedPlace(null)}
          onToggleFavorite={toggleFavorite}
          onToggleCompare={toggleCompare}
          onShowRouteOnMap={handleShowRouteOnMap}
          onRefreshPlaces={fetchInitialData}
        />
      )}

      {/* Contribute New Place Modal */}
      {contributeOpen && (
        <ContributeModal
          campuses={campuses}
          defaultCampus={selectedCampus}
          onClose={() => setContributeOpen(false)}
          onSubmitted={fetchInitialData}
        />
      )}

      {/* Side-by-Side Kos Comparison Modal */}
      {compareOpen && (
        <CompareModal
          places={comparedPlaces}
          campus={selectedCampus}
          onRemove={(id) => toggleCompare(id)}
          onSelectPlace={(p) => setSelectedPlace(p)}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {/* Privacy Policy Modal */}
      {privacyOpen && <PrivacyModal onClose={() => setPrivacyOpen(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <KosMakanShell />
    </AuthProvider>
  );
}
