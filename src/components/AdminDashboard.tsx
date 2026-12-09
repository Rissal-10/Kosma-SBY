import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  Flag,
  Inbox,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type {
  AdminQueueResponse,
  PlaceStatus,
  PlaceSummary,
} from '../types/kosmakan';
import {
  formatIndonesianDate,
  formatPriceRange,
  isStaleVerification,
} from '../utils/geo';
import { ResilientImage } from './ResilientImage';

interface AdminDashboardProps {
  onDataChanged: () => void;
  onExitToPublicMap: () => void;
  onOpenAddListing: () => void;
}

type AdminSection = 'overview' | 'pending' | 'listings' | 'reports' | 'edits';

const SECTION_TITLES: Record<AdminSection, string> = {
  overview: 'Ringkasan',
  pending: 'Antrean Kiriman',
  listings: 'Semua Listing',
  reports: 'Laporan Pengguna',
  edits: 'Usulan Perubahan',
};

export function AdminDashboard({
  onDataChanged,
  onExitToPublicMap,
  onOpenAddListing,
}: AdminDashboardProps) {
  const { profile, loading: authLoading, signInWithGoogle, logout } = useAuth();
  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [queue, setQueue] = useState<AdminQueueResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Pending rejection notes
  const [rejectDraft, setRejectDraft] = useState<Record<string, string>>({});

  // All listings filters
  const [listingSearch, setListingSearch] = useState('');
  const [listingStatusFilter, setListingStatusFilter] = useState<
    'all' | PlaceStatus | 'stale'
  >('all');
  const [listingTypeFilter, setListingTypeFilter] = useState<'all' | 'kos' | 'food'>(
    'all'
  );
  const [reportFilter, setReportFilter] = useState<'all' | 'open' | 'resolved'>(
    'open'
  );

  // Edit modal state
  const [editingPlace, setEditingPlace] = useState<PlaceSummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editPriceMin, setEditPriceMin] = useState('');
  const [editPriceMax, setEditPriceMax] = useState('');
  const [editWa, setEditWa] = useState('');
  const [editStatus, setEditStatus] = useState<PlaceStatus>('approved');

  // Inline delete confirm state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const loadQueue = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAdminQueue();
      setQueue(data);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data dashboard admin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile?.role === 'admin') {
      loadQueue();
    }
  }, [profile?.role]);

  // Derived area breakdown for Overview
  const areaStats = useMemo(() => {
    if (!queue) return [];
    const map = new Map<string, { area: string; kos: number; food: number; total: number }>();
    for (const p of queue.allPlaces) {
      if (p.status !== 'approved') continue;
      const cur = map.get(p.area) ?? { area: p.area, kos: 0, food: 0, total: 0 };
      if (p.type === 'kos') cur.kos += 1;
      else cur.food += 1;
      cur.total += 1;
      map.set(p.area, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total).slice(0, 6);
  }, [queue]);

  const stalePlaces = useMemo(() => {
    if (!queue) return [];
    return queue.allPlaces.filter(
      (p) => p.status === 'approved' && isStaleVerification(p.lastVerifiedAt)
    );
  }, [queue]);

  const filteredListings = useMemo(() => {
    if (!queue) return [];
    const q = listingSearch.trim().toLowerCase();
    return queue.allPlaces.filter((p) => {
      if (listingTypeFilter !== 'all' && p.type !== listingTypeFilter) return false;
      if (listingStatusFilter === 'stale') {
        if (p.status !== 'approved' || !isStaleVerification(p.lastVerifiedAt)) {
          return false;
        }
      } else if (listingStatusFilter !== 'all' && p.status !== listingStatusFilter) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.area} ${p.address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [queue, listingSearch, listingStatusFilter, listingTypeFilter]);

  const filteredReports = useMemo(() => {
    if (!queue) return [];
    if (reportFilter === 'open') return queue.reports.filter((r) => !r.resolved);
    if (reportFilter === 'resolved') return queue.reports.filter((r) => r.resolved);
    return queue.reports;
  }, [queue, reportFilter]);

  // Loading auth gate
  if (authLoading) {
    return (
      <div className="min-h-screen bg-frost flex items-center justify-center p-6">
        <p className="text-xs text-denim-muted">Memeriksa sesi moderator...</p>
      </div>
    );
  }

  // Dedicated Admin Portal Sign-In Gate (Guest)
  if (!profile) {
    return (
      <div className="min-h-screen bg-frost flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-frost-border rounded-2xl p-8 space-y-6 shadow-sm">
          <div className="space-y-2.5">
            <div className="w-11 h-11 rounded-xl bg-denim text-white flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-denim-ink tracking-tight">
              Portal Admin KosMakan Sby
            </h1>
            <p className="text-sm text-denim-muted leading-relaxed">
              Masuk dengan akun Google moderator untuk mengelola antrean kiriman kos &amp; tempat makan, verifikasi data usang, serta laporan mahasiswa.
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full h-11 px-4 rounded-xl bg-pistachio text-denim-ink text-sm font-bold hover:bg-pistachio-hover transition-colors cursor-pointer shadow-xs"
            >
              Masuk dengan Google
            </button>
            <button
              type="button"
              onClick={onExitToPublicMap}
              className="w-full h-10 px-4 rounded-xl border border-frost-border bg-frost-soft text-denim-ink text-xs font-semibold hover:bg-frost transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-denim-deep" />
              Kembali ke Peta Publik
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Dedicated Access Denied Gate (Signed in as regular student)
  if (profile.role !== 'admin') {
    return (
      <div className="min-h-screen bg-frost flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-frost-border rounded-2xl p-8 space-y-5 shadow-sm">
          <div className="space-y-2">
            <h1 className="text-lg font-bold text-denim-ink">
              Akses Khusus Moderator
            </h1>
            <p className="text-sm text-denim-muted leading-relaxed">
              Akun <span className="font-mono text-denim-ink">{profile.email}</span> terdaftar sebagai akun kontributor mahasiswa. Anda dapat menambahkan tempat, menulis ulasan, dan melacak status kiriman dari peta publik.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onExitToPublicMap}
              className="flex-1 h-10 px-4 rounded-xl bg-denim-deep text-white text-xs font-semibold hover:bg-denim-ink cursor-pointer"
            >
              Kembali ke Peta Publik
            </button>
            <button
              type="button"
              onClick={logout}
              className="h-10 px-4 rounded-xl border border-frost-border text-xs font-semibold text-denim-ink hover:bg-frost cursor-pointer"
            >
              Ganti Akun
            </button>
          </div>
        </div>
      </div>
    );
  }

  const openEditModal = (place: PlaceSummary) => {
    setEditingPlace(place);
    setEditName(place.name);
    setEditAddress(place.address);
    setEditPriceMin(String(place.priceMin));
    setEditPriceMax(String(place.priceMax));
    setEditWa(place.contactWa || '');
    setEditStatus(place.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlace) return;
    setBusyId(editingPlace.id);
    setError(null);
    try {
      await api.moderatePlace(editingPlace.id, {
        name: editName.trim(),
        address: editAddress.trim(),
        priceMin: Number(editPriceMin),
        priceMax: Number(editPriceMax),
        contactWa: editWa.trim() || null,
        status: editStatus,
        verifyNow: editStatus === 'approved',
      });
      setEditingPlace(null);
      await loadQueue();
      onDataChanged();
      showToast('Perubahan listing berhasil disimpan.');
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan perubahan.');
    } finally {
      setBusyId(null);
    }
  };

  const handleApprove = async (placeId: string, name?: string) => {
    setBusyId(placeId);
    setError(null);
    try {
      await api.moderatePlace(placeId, { status: 'approved', verifyNow: true });
      await loadQueue();
      onDataChanged();
      showToast(`${name || 'Listing'} disetujui dan tayang di peta.`);
    } catch (err: any) {
      setError(err.message || 'Gagal menyetujui listing.');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyNow = async (placeId: string, name?: string) => {
    setBusyId(placeId);
    setError(null);
    try {
      await api.moderatePlace(placeId, { verifyNow: true });
      await loadQueue();
      onDataChanged();
      showToast(`Status verifikasi ${name || 'listing'} diperbarui hari ini.`);
    } catch (err: any) {
      setError(err.message || 'Gagal memperbarui verifikasi.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (placeId: string) => {
    const reason = (rejectDraft[placeId] || '').trim();
    if (reason.length < 3) {
      setError('Isi alasan penolakan minimal 3 karakter sebelum menolak kiriman.');
      return;
    }
    setBusyId(placeId);
    setError(null);
    try {
      await api.moderatePlace(placeId, {
        status: 'rejected',
        rejectionReason: reason,
      });
      await loadQueue();
      onDataChanged();
      showToast('Kiriman ditolak dengan catatan untuk kontributor.');
    } catch (err: any) {
      setError(err.message || 'Gagal menolak kiriman.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (placeId: string) => {
    setBusyId(placeId);
    setError(null);
    try {
      await api.deletePlace(placeId);
      setConfirmDeleteId(null);
      await loadQueue();
      onDataChanged();
      showToast('Listing berhasil dihapus permanen.');
    } catch (err: any) {
      setError(err.message || 'Gagal menghapus listing.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleReport = async (reportId: string, resolved: boolean) => {
    setBusyId(reportId);
    try {
      await api.resolveReport(reportId, resolved);
      await loadQueue();
      showToast(resolved ? 'Laporan ditandai selesai.' : 'Laporan dibuka kembali.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEditDecision = async (editId: string, action: 'apply' | 'reject') => {
    setBusyId(editId);
    try {
      await api.handleEditSuggestion(editId, action);
      await loadQueue();
      onDataChanged();
      showToast(
        action === 'apply'
          ? 'Usulan perubahan diterapkan ke listing.'
          : 'Usulan perubahan ditolak.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const openReportsCount = queue?.reports.filter((r) => !r.resolved).length ?? 0;
  const pendingEditsCount =
    queue?.editSuggestions.filter((e) => e.status === 'pending').length ?? 0;
  const pendingCount = queue?.pendingPlaces.length ?? 0;

  const navItems: Array<{
    key: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
    urgent?: boolean;
  }> = [
    { key: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    {
      key: 'pending',
      label: 'Antrean Kiriman',
      icon: Inbox,
      count: pendingCount,
      urgent: pendingCount > 0,
    },
    {
      key: 'listings',
      label: 'Semua Listing',
      icon: ListChecks,
      count: queue?.allPlaces.length,
    },
    {
      key: 'reports',
      label: 'Laporan',
      icon: Flag,
      count: openReportsCount,
      urgent: openReportsCount > 0,
    },
    {
      key: 'edits',
      label: 'Usulan Edit',
      icon: PencilLine,
      count: pendingEditsCount,
      urgent: pendingEditsCount > 0,
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white">
      {/* Brand Header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-frost-border bg-frost/50 shrink-0">
        <span className="text-sm font-extrabold tracking-tight text-denim-ink whitespace-nowrap">
          KosMakan <span className="text-denim-deep">Admin</span>
        </span>
        <button
          type="button"
          aria-label="Tutup menu admin"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-denim-muted hover:bg-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Navigasi panel admin" className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setSection(item.key);
                setMobileMenuOpen(false);
              }}
              className={`w-full h-10 px-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                active
                  ? 'bg-denim-deep text-white shadow-xs'
                  : 'text-denim-muted hover:text-denim-ink hover:bg-frost'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.count !== undefined && (
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active
                      ? 'text-frost'
                      : item.urgent
                        ? 'text-pistachio-deep font-bold'
                        : 'text-denim-subtle'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Workspace Switch & Account Footer */}
      <div className="p-3 border-t border-frost-border space-y-2.5 shrink-0 bg-frost-soft/60">
        <button
          type="button"
          onClick={onExitToPublicMap}
          className="w-full h-10 px-3 rounded-xl border border-frost-border bg-white hover:bg-frost text-xs font-semibold text-denim-ink flex items-center justify-between gap-2 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5 text-denim-deep" />
            Lihat Peta Publik
          </span>
        </button>

        <div className="px-2 pt-1 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-denim-ink truncate">
              {profile.name}
            </p>
            <p className="text-[11px] text-denim-muted truncate font-mono">
              {profile.email}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Keluar dari akun admin"
            title="Keluar"
            className="w-8 h-8 rounded-lg text-denim-muted hover:text-denim-ink hover:bg-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:h-screen flex bg-frost text-denim-ink lg:overflow-hidden">
      {/* Desktop Left Sidebar (256px) */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-frost-border h-full">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-denim-ink/40 backdrop-blur-[1px] flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-64 max-w-[82vw] h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Right Workspace */}
      <div className="flex-1 min-w-0 flex flex-col lg:h-full">
        {/* Contextual Workspace Header */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur-md border-b border-frost-border px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Buka menu navigasi admin"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-9 h-9 rounded-lg border border-frost-border flex items-center justify-center text-denim-ink cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-denim-subtle font-medium whitespace-nowrap">Admin</span>
              <span className="text-frost-strong">/</span>
              <h1 className="font-bold text-denim-ink truncate">
                {SECTION_TITLES[section]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadQueue}
              aria-label="Muat ulang data admin"
              className="h-9 px-3 rounded-lg border border-frost-border bg-white text-xs font-semibold text-denim-ink hover:bg-frost inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-denim-deep ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Muat Ulang</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddListing}
              className="h-9 px-3.5 rounded-lg bg-pistachio text-denim-ink text-xs font-bold hover:bg-pistachio-hover inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Listing
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 overflow-y-auto thin-scroll p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl w-full mx-auto">
          {toast && (
            <div className="p-3.5 rounded-xl bg-pistachio-soft border border-pistachio-border text-denim-ink text-xs font-medium flex items-center justify-between">
              <span>{toast}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-pistachio-deep font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center justify-between">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-red-700 font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {/* SECTION 1: RINGKASAN (OVERVIEW) */}
          {section === 'overview' && (
            <div className="space-y-6">
              {/* Primary 4-Column KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <button
                  type="button"
                  onClick={() => setSection('pending')}
                  className="text-left bg-white border border-frost-border hover:border-denim rounded-xl p-4 transition-colors cursor-pointer"
                >
                  <span className="text-xs text-denim-muted">Menunggu Moderasi</span>
                  <p className="text-2xl font-mono font-bold tabular-nums text-pistachio-deep mt-1">
                    {pendingCount}
                  </p>
                  <span className="text-[11px] text-denim-subtle mt-1 block">
                    Kiriman baru komunitas
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setListingStatusFilter('approved');
                    setSection('listings');
                  }}
                  className="text-left bg-white border border-frost-border hover:border-denim rounded-xl p-4 transition-colors cursor-pointer"
                >
                  <span className="text-xs text-denim-muted">Listing Tayang</span>
                  <p className="text-2xl font-mono font-bold tabular-nums text-denim-deep mt-1">
                    {queue?.approvedCount ?? 0}
                  </p>
                  <span className="text-[11px] text-denim-subtle mt-1 block font-mono tabular-nums">
                    {queue?.totalReviewsCount ?? 0} ulasan · {queue?.totalContributorsCount ?? 0} kontributor
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setListingStatusFilter('stale');
                    setSection('listings');
                  }}
                  className="text-left bg-white border border-frost-border hover:border-denim rounded-xl p-4 transition-colors cursor-pointer"
                >
                  <span className="text-xs text-denim-muted">Data Usang (&gt;90 hr)</span>
                  <p className="text-2xl font-mono font-bold tabular-nums text-amber-700 mt-1">
                    {queue?.stalePlacesCount ?? 0}
                  </p>
                  <span className="text-[11px] text-denim-subtle mt-1 block">
                    Perlu verifikasi ulang
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSection('reports')}
                  className="text-left bg-white border border-frost-border hover:border-denim rounded-xl p-4 transition-colors cursor-pointer"
                >
                  <span className="text-xs text-denim-muted">Laporan &amp; Usulan</span>
                  <p className="text-2xl font-mono font-bold tabular-nums text-denim-ink mt-1">
                    {openReportsCount + pendingEditsCount}
                  </p>
                  <span className="text-[11px] text-denim-subtle mt-1 block font-mono tabular-nums">
                    {openReportsCount} laporan · {pendingEditsCount} edit
                  </span>
                </button>
              </div>

              {/* Two-Column Operational Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Urgent Queue Preview */}
                <div className="lg:col-span-7 bg-white border border-frost-border rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-frost flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-denim-ink">
                        Perlu Tindakan Cepat
                      </h2>
                      <p className="text-xs text-denim-muted mt-0.5">
                        Kiriman menunggu persetujuan dan listing yang perlu verifikasi ulang.
                      </p>
                    </div>
                    {pendingCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setSection('pending')}
                        className="text-xs font-semibold text-denim-deep hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Lihat semua
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-frost">
                    {queue && queue.pendingPlaces.length === 0 && stalePlaces.length === 0 ? (
                      <div className="p-8 text-center space-y-1.5">
                        <CheckCircle2 className="w-6 h-6 text-pistachio-deep mx-auto" />
                        <p className="text-sm font-semibold text-denim-ink">
                          Semua data bersih &amp; terverifikasi
                        </p>
                        <p className="text-xs text-denim-muted">
                          Tidak ada antrean kiriman baru atau listing usang saat ini.
                        </p>
                      </div>
                    ) : (
                      <>
                        {queue?.pendingPlaces.slice(0, 3).map((item) => (
                          <div
                            key={item.id}
                            className="p-4 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-pistachio-deep">
                                Kiriman Baru · {item.type === 'kos' ? 'Kos' : 'Makan'} · {item.area}
                              </p>
                              <p className="text-sm font-bold text-denim-ink truncate">
                                {item.name}
                              </p>
                              <p className="text-xs font-mono tabular-nums text-denim-muted">
                                {formatPriceRange(item.priceMin, item.priceMax, item.type)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => handleApprove(item.id, item.name)}
                                className="h-8 px-3 rounded-lg bg-pistachio text-denim-ink text-xs font-bold hover:bg-pistachio-hover cursor-pointer whitespace-nowrap"
                              >
                                Setujui
                              </button>
                              <button
                                type="button"
                                onClick={() => setSection('pending')}
                                className="h-8 px-2.5 rounded-lg border border-frost-border text-xs font-medium text-denim-ink hover:bg-frost cursor-pointer"
                              >
                                Tinjau
                              </button>
                            </div>
                          </div>
                        ))}

                        {stalePlaces.slice(0, 3).map((item) => (
                          <div
                            key={item.id}
                            className="p-4 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-amber-700 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Terakhir dicek {formatIndonesianDate(item.lastVerifiedAt)}
                              </p>
                              <p className="text-sm font-bold text-denim-ink truncate">
                                {item.name}
                              </p>
                              <p className="text-xs text-denim-muted truncate">
                                {item.address}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => handleVerifyNow(item.id, item.name)}
                                className="h-8 px-3 rounded-lg bg-denim-deep text-white text-xs font-semibold hover:bg-denim-ink cursor-pointer whitespace-nowrap"
                              >
                                Verifikasi Ulang
                              </button>
                            </div>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>

                {/* Area Coverage Breakdown */}
                <div className="lg:col-span-5 bg-white border border-frost-border rounded-2xl p-5 space-y-4">
                  <div>
                    <h2 className="text-sm font-bold text-denim-ink">
                      Cakupan Area Kampus
                    </h2>
                    <p className="text-xs text-denim-muted mt-0.5">
                      Distribusi listing tayang (Kos vs Tempat Makan) per kawasan Surabaya.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {areaStats.map((row) => {
                      const maxTotal = areaStats[0]?.total || 1;
                      const kosPct = Math.round((row.kos / maxTotal) * 100);
                      const foodPct = Math.round((row.food / maxTotal) * 100);
                      return (
                        <div key={row.area} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-denim-ink">{row.area}</span>
                            <span className="font-mono tabular-nums text-denim-muted">
                              {row.kos} kos · {row.food} makan
                            </span>
                          </div>
                          <div className="h-2 w-full bg-frost rounded-full overflow-hidden flex">
                            <div
                              className="h-full bg-denim"
                              style={{ width: `${kosPct}%` }}
                            />
                            <div
                              className="h-full bg-pistachio"
                              style={{ width: `${foodPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-frost flex items-center gap-4 text-[11px] text-denim-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-denim inline-block" />
                      Kos
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-pistachio inline-block" />
                      Tempat Makan
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: ANTREAN KIRIMAN */}
          {section === 'pending' && (
            <div className="space-y-4">
              {!queue || queue.pendingPlaces.length === 0 ? (
                <div className="bg-white border border-frost-border rounded-2xl p-12 text-center space-y-2">
                  <CheckCircle2 className="w-7 h-7 text-pistachio-deep mx-auto" />
                  <p className="text-sm font-bold text-denim-ink">
                    Antrean kiriman bersih
                  </p>
                  <p className="text-xs text-denim-muted">
                    Seluruh kiriman tempat baru dari mahasiswa sudah selesai ditinjau.
                  </p>
                </div>
              ) : (
                queue.pendingPlaces.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-frost-border rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row gap-4"
                  >
                    <div className="w-full md:w-48 aspect-[4/3] rounded-xl overflow-hidden border border-frost-border shrink-0">
                      <ResilientImage
                        src={item.photos[0]?.url}
                        alt={item.name}
                        type={item.type}
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-denim-muted">
                        <span
                          className={
                            item.type === 'kos'
                              ? 'font-semibold text-denim-deep'
                              : 'font-semibold text-pistachio-deep'
                          }
                        >
                          {item.type === 'kos' ? 'Kos' : 'Tempat Makan'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.area}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Dikirim {formatIndonesianDate(item.createdAt)}</span>
                      </div>

                      <h2 className="text-base font-bold text-denim-ink">{item.name}</h2>
                      <p className="text-xs text-denim-muted">{item.address}</p>
                      <p className="text-xs font-mono font-bold tabular-nums text-denim-ink">
                        {formatPriceRange(item.priceMin, item.priceMax, item.type)}
                      </p>
                      {item.description && (
                        <p className="text-xs text-denim-muted leading-relaxed">
                          {item.description}
                        </p>
                      )}

                      <div className="pt-2 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleApprove(item.id, item.name)}
                          className="h-9 px-3.5 rounded-lg bg-pistachio text-denim-ink text-xs font-bold hover:bg-pistachio-hover inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Setujui &amp; Tayangkan
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="h-9 px-3 rounded-lg border border-frost-border text-xs font-medium text-denim-ink hover:bg-frost inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <PencilLine className="w-3.5 h-3.5" />
                          Edit
                        </button>

                        <div className="flex items-center gap-1.5 flex-1 min-w-[220px]">
                          <input
                            type="text"
                            aria-label={`Alasan penolakan untuk ${item.name}`}
                            value={rejectDraft[item.id] || ''}
                            onChange={(e) =>
                              setRejectDraft((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder="Alasan penolakan..."
                            className="flex-1 h-9 px-2.5 rounded-lg border border-frost-strong text-xs bg-white"
                          />
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleReject(item.id)}
                            className="h-9 px-3 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Tolak
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Hapus ${item.name}`}
                          className="h-9 w-9 rounded-lg border border-frost-border text-denim-muted hover:text-red-700 hover:border-red-200 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* SECTION 3: SEMUA LISTING (HIGH-DENSITY DATA GRID) */}
          {section === 'listings' && (
            <div className="space-y-4">
              {/* Toolbar */}
              <div className="bg-white border border-frost-border rounded-xl p-3.5 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-denim-subtle absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    aria-label="Cari listing di database"
                    value={listingSearch}
                    onChange={(e) => setListingSearch(e.target.value)}
                    placeholder="Cari nama kos, warung, alamat, atau area..."
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-frost-strong text-xs text-denim-ink"
                  />
                </div>

                <select
                  aria-label="Filter jenis listing"
                  value={listingTypeFilter}
                  onChange={(e) =>
                    setListingTypeFilter(e.target.value as 'all' | 'kos' | 'food')
                  }
                  className="h-9 px-3 rounded-lg border border-frost-strong bg-white text-xs font-medium text-denim-ink"
                >
                  <option value="all">Semua jenis</option>
                  <option value="kos">Kos saja</option>
                  <option value="food">Tempat makan saja</option>
                </select>

                <select
                  aria-label="Filter status listing"
                  value={listingStatusFilter}
                  onChange={(e) =>
                    setListingStatusFilter(
                      e.target.value as 'all' | PlaceStatus | 'stale'
                    )
                  }
                  className="h-9 px-3 rounded-lg border border-frost-strong bg-white text-xs font-medium text-denim-ink"
                >
                  <option value="all">Semua status</option>
                  <option value="approved">Tayang</option>
                  <option value="pending">Menunggu moderasi</option>
                  <option value="rejected">Ditolak</option>
                  <option value="stale">Usang (&gt;90 hari)</option>
                </select>

                <span className="text-xs font-mono tabular-nums text-denim-muted ml-auto">
                  {filteredListings.length} data
                </span>
              </div>

              {/* Data Table */}
              <div className="bg-white border border-frost-border rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs min-w-[760px]">
                    <thead>
                      <tr className="border-b border-frost-border bg-frost/60 text-denim-muted font-semibold">
                        <th className="py-3 px-4">Nama &amp; Area</th>
                        <th className="py-3 px-3">Jenis</th>
                        <th className="py-3 px-3 text-right">Harga</th>
                        <th className="py-3 px-3">Status &amp; Verifikasi</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-frost">
                      {filteredListings.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-10 text-center text-denim-muted"
                          >
                            Tidak ada listing yang cocok dengan filter pencarian.
                          </td>
                        </tr>
                      ) : (
                        filteredListings.map((item) => {
                          const stale =
                            item.status === 'approved' &&
                            isStaleVerification(item.lastVerifiedAt);
                          return (
                            <tr
                              key={item.id}
                              className="hover:bg-frost-soft transition-colors"
                            >
                              <td className="py-3 px-4 max-w-[260px]">
                                <p className="font-bold text-denim-ink truncate">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-denim-muted truncate">
                                  {item.area} · {item.address}
                                </p>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span
                                  className={
                                    item.type === 'kos'
                                      ? 'font-semibold text-denim-deep'
                                      : 'font-semibold text-pistachio-deep'
                                  }
                                >
                                  {item.type === 'kos' ? 'Kos' : 'Makan'}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-denim-ink whitespace-nowrap">
                                {formatPriceRange(
                                  item.priceMin,
                                  item.priceMax,
                                  item.type
                                )}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <div className="space-y-0.5">
                                  <span
                                    className={`font-semibold ${
                                      item.status === 'approved'
                                        ? 'text-pistachio-deep'
                                        : item.status === 'rejected'
                                          ? 'text-red-700'
                                          : 'text-denim-deep'
                                    }`}
                                  >
                                    {item.status === 'approved'
                                      ? 'Tayang'
                                      : item.status === 'rejected'
                                        ? 'Ditolak'
                                        : 'Pending'}
                                  </span>
                                  <p
                                    className={`text-[11px] ${
                                      stale
                                        ? 'text-amber-700 font-medium'
                                        : 'text-denim-subtle'
                                    }`}
                                  >
                                    {stale
                                      ? `Usang · ${formatIndonesianDate(item.lastVerifiedAt)}`
                                      : `Cek ${formatIndonesianDate(item.lastVerifiedAt)}`}
                                  </p>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  {stale && (
                                    <button
                                      type="button"
                                      disabled={busyId === item.id}
                                      onClick={() =>
                                        handleVerifyNow(item.id, item.name)
                                      }
                                      className="h-7 px-2.5 rounded-lg bg-denim-deep text-white text-[11px] font-semibold hover:bg-denim-ink cursor-pointer"
                                    >
                                      Verifikasi
                                    </button>
                                  )}
                                  {item.status !== 'approved' && (
                                    <button
                                      type="button"
                                      disabled={busyId === item.id}
                                      onClick={() =>
                                        handleApprove(item.id, item.name)
                                      }
                                      className="h-7 px-2.5 rounded-lg bg-pistachio text-denim-ink text-[11px] font-bold hover:bg-pistachio-hover cursor-pointer"
                                    >
                                      Tayangkan
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(item)}
                                    aria-label={`Edit ${item.name}`}
                                    className="h-7 px-2.5 rounded-lg border border-frost-border text-denim-ink hover:bg-frost text-[11px] font-medium cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(item.id)}
                                    aria-label={`Hapus ${item.name}`}
                                    className="h-7 w-7 rounded-lg border border-frost-border text-denim-muted hover:text-red-700 hover:border-red-200 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: LAPORAN PENGGUNA */}
          {section === 'reports' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                {(
                  [
                    { key: 'open', label: `Terbuka (${openReportsCount})` },
                    { key: 'resolved', label: 'Selesai' },
                    { key: 'all', label: 'Semua' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setReportFilter(f.key)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                      reportFilter === f.key
                        ? 'bg-denim-deep text-white border-denim-deep'
                        : 'bg-white text-denim-ink border-frost-border hover:bg-frost'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="bg-white border border-frost-border rounded-2xl divide-y divide-frost">
                {filteredReports.length === 0 ? (
                  <div className="p-10 text-center text-xs text-denim-muted">
                    Tidak ada laporan pada kategori ini.
                  </div>
                ) : (
                  filteredReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <Flag className="w-3.5 h-3.5 text-pistachio-deep shrink-0" />
                          <span className="font-bold text-denim-ink">
                            {rep.placeName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-denim-deep font-semibold">
                            {rep.reason}
                          </span>
                        </div>
                        {rep.details && (
                          <p className="text-xs text-denim-muted leading-relaxed">
                            {rep.details}
                          </p>
                        )}
                        <p className="text-[11px] text-denim-subtle">
                          Pelapor: {rep.reporterName} ·{' '}
                          {formatIndonesianDate(rep.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === rep.placeId}
                          onClick={() =>
                            handleVerifyNow(rep.placeId, rep.placeName)
                          }
                          className="h-9 px-3 rounded-lg border border-frost-border text-xs font-medium text-denim-ink hover:bg-frost cursor-pointer whitespace-nowrap"
                        >
                          Verifikasi Listing
                        </button>
                        <button
                          type="button"
                          disabled={busyId === rep.id}
                          onClick={() => handleToggleReport(rep.id, !rep.resolved)}
                          className={`h-9 px-3.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                            rep.resolved
                              ? 'bg-pistachio-soft text-pistachio-deep border-pistachio-border'
                              : 'bg-denim-deep text-white border-denim-deep hover:bg-denim-ink'
                          }`}
                        >
                          {rep.resolved ? 'Selesai (Buka lagi)' : 'Tandai Selesai'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* SECTION 5: USULAN PERUBAHAN */}
          {section === 'edits' && (
            <div className="bg-white border border-frost-border rounded-2xl divide-y divide-frost">
              {!queue || queue.editSuggestions.length === 0 ? (
                <div className="p-10 text-center text-xs text-denim-muted">
                  Belum ada usulan perubahan dari kontributor.
                </div>
              ) : (
                queue.editSuggestions.map((ed) => (
                  <div
                    key={ed.id}
                    className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <p className="text-sm font-bold text-denim-ink">
                        {ed.placeName}
                      </p>
                      <p className="text-xs text-denim-muted leading-relaxed">
                        {ed.proposedNote}
                      </p>
                      <div className="flex flex-wrap gap-3 text-xs font-mono tabular-nums text-denim-muted">
                        {ed.proposedPriceMin !== null && (
                          <span>
                            Usulan harga:{' '}
                            <strong className="text-denim-ink">
                              {formatPriceRange(
                                ed.proposedPriceMin,
                                ed.proposedPriceMax ?? ed.proposedPriceMin,
                                ed.placeType
                              )}
                            </strong>
                          </span>
                        )}
                        {ed.proposedContactWa && (
                          <span>WA: {ed.proposedContactWa}</span>
                        )}
                      </div>
                      <p className="text-[11px] text-denim-subtle">
                        Oleh {ed.authorName} · {formatIndonesianDate(ed.createdAt)} ·
                        Status:{' '}
                        <strong className="text-denim-ink">{ed.status}</strong>
                      </p>
                    </div>

                    {ed.status === 'pending' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === ed.id}
                          onClick={() => handleEditDecision(ed.id, 'apply')}
                          className="h-9 px-3.5 rounded-lg bg-pistachio text-denim-ink text-xs font-bold hover:bg-pistachio-hover cursor-pointer"
                        >
                          Terapkan
                        </button>
                        <button
                          type="button"
                          disabled={busyId === ed.id}
                          onClick={() => handleEditDecision(ed.id, 'reject')}
                          className="h-9 px-3.5 rounded-lg border border-frost-border text-denim-ink text-xs font-semibold hover:bg-frost cursor-pointer"
                        >
                          Tolak
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      </div>

      {/* Edit Listing Modal */}
      {editingPlace && (
        <div
          className="fixed inset-0 z-50 bg-denim-ink/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-edit-title"
          onClick={() => setEditingPlace(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-frost-border shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-frost-border bg-frost/60 flex items-center justify-between">
              <h2 id="admin-edit-title" className="text-sm font-bold text-denim-ink">
                Edit Listing
              </h2>
              <button
                type="button"
                aria-label="Tutup edit listing"
                onClick={() => setEditingPlace(null)}
                className="p-1.5 rounded-lg text-denim-muted hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-3.5">
              <div>
                <label htmlFor="ae-name" className="block text-xs font-medium text-denim-muted mb-1">
                  Nama Tempat
                </label>
                <input
                  id="ae-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-frost-strong text-xs text-denim-ink"
                />
              </div>
              <div>
                <label htmlFor="ae-addr" className="block text-xs font-medium text-denim-muted mb-1">
                  Alamat
                </label>
                <input
                  id="ae-addr"
                  type="text"
                  required
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-frost-strong text-xs text-denim-ink"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ae-pmin" className="block text-xs font-medium text-denim-muted mb-1">
                    Harga Min (Rp)
                  </label>
                  <input
                    id="ae-pmin"
                    type="number"
                    required
                    value={editPriceMin}
                    onChange={(e) => setEditPriceMin(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-frost-strong text-xs font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="ae-pmax" className="block text-xs font-medium text-denim-muted mb-1">
                    Harga Max (Rp)
                  </label>
                  <input
                    id="ae-pmax"
                    type="number"
                    required
                    value={editPriceMax}
                    onChange={(e) => setEditPriceMax(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-frost-strong text-xs font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ae-wa" className="block text-xs font-medium text-denim-muted mb-1">
                    No. WhatsApp
                  </label>
                  <input
                    id="ae-wa"
                    type="text"
                    value={editWa}
                    onChange={(e) => setEditWa(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-frost-strong text-xs font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="ae-status" className="block text-xs font-medium text-denim-muted mb-1">
                    Status Publikasi
                  </label>
                  <select
                    id="ae-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as PlaceStatus)}
                    className="w-full h-10 px-3 rounded-xl border border-frost-strong bg-white text-xs text-denim-ink"
                  >
                    <option value="approved">Tayang (Approved)</option>
                    <option value="pending">Menunggu Moderasi</option>
                    <option value="rejected">Ditolak</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPlace(null)}
                  className="h-9 px-4 rounded-xl border border-frost-border text-xs font-semibold text-denim-ink hover:bg-frost cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyId === editingPlace.id}
                  className="h-9 px-4 rounded-xl bg-pistachio text-denim-ink text-xs font-bold hover:bg-pistachio-hover cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Safe Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 bg-denim-ink/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-del-title"
          onClick={() => setConfirmDeleteId(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-frost-border shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h2 id="confirm-del-title" className="text-sm font-bold text-denim-ink">
                Hapus listing ini?
              </h2>
              <p className="text-xs text-denim-muted">
                Tindakan ini menghapus data listing, foto, dan ulasan terkait secara permanen dari database.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="h-9 px-4 rounded-xl border border-frost-border text-xs font-semibold text-denim-ink hover:bg-frost cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyId === confirmDeleteId}
                onClick={() => handleDelete(confirmDeleteId)}
                className="h-9 px-4 rounded-xl bg-red-700 text-white text-xs font-semibold hover:bg-red-800 cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
