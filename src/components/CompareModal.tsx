import React from 'react';
import { Check, MessageCircle, Minus, Star, Trash2, X } from 'lucide-react';
import {
  KOS_FACILITY_LABELS,
  KOS_GENDER_LABELS,
  type Campus,
  type PlaceSummary,
} from '../types/kosmakan';
import {
  buildWhatsAppUrl,
  formatDistance,
  formatPriceRange,
  haversineMeters,
} from '../utils/geo';
import { ResilientImage } from './ResilientImage';

interface CompareModalProps {
  places: PlaceSummary[];
  campus: Campus | null;
  onRemove: (placeId: string) => void;
  onSelectPlace: (place: PlaceSummary) => void;
  onClose: () => void;
}

export function CompareModal({
  places,
  campus,
  onRemove,
  onSelectPlace,
  onClose,
}: CompareModalProps) {
  const facilityKeys = Object.keys(KOS_FACILITY_LABELS);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-denim-ink/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-4xl max-h-[90vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-frost-border flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-frost-border bg-frost/60 shrink-0">
          <div>
            <h2 id="compare-modal-title" className="text-base font-bold text-denim-ink">
              Bandingkan Kos ({places.length}/3)
            </h2>
            <p className="text-xs text-denim-muted mt-0.5">
              Bandingkan harga bulanan, jarak ke {campus?.shortName || 'kampus'}, dan fasilitas secara berdampingan.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup perbandingan kos"
            onClick={onClose}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-denim-muted hover:text-denim-ink hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto thin-scroll p-5">
          {places.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-semibold text-denim-ink">
                Belum ada kos yang dipilih untuk dibandingkan
              </p>
              <p className="text-xs text-denim-muted max-w-sm mx-auto">
                Klik tombol &ldquo;Bandingkan&rdquo; pada 2 hingga 3 kartu kos di daftar untuk melihat perbandingannya di sini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs min-w-[560px]">
                <thead>
                  <tr className="border-b border-frost-border">
                    <th className="py-3 pr-4 w-36 text-denim-muted font-semibold align-top">
                      Kriteria
                    </th>
                    {places.map((p) => (
                      <th key={p.id} className="py-3 px-3 align-top">
                        <div className="space-y-2">
                          <div className="relative aspect-[16/10] rounded-xl overflow-hidden border border-frost-border">
                            <ResilientImage
                              src={p.photos[0]?.url}
                              alt={p.name}
                              type="kos"
                            />
                            <button
                              type="button"
                              aria-label={`Hapus ${p.name} dari perbandingan`}
                              onClick={() => onRemove(p.id)}
                              className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-white/90 text-denim-ink hover:text-red-700 flex items-center justify-center shadow cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectPlace(p);
                            }}
                            className="text-left text-sm font-bold text-denim-ink hover:text-denim-deep line-clamp-2 cursor-pointer"
                          >
                            {p.name}
                          </button>
                          <p className="text-[11px] font-normal text-denim-muted line-clamp-1">
                            {p.area}
                          </p>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-frost">
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-denim-muted">
                      Harga / bulan
                    </td>
                    {places.map((p) => (
                      <td
                        key={p.id}
                        className="py-3 px-3 font-mono font-bold tabular-nums text-denim-ink"
                      >
                        {formatPriceRange(p.priceMin, p.priceMax, 'kos')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-denim-muted">
                      Jarak ke {campus?.shortName || 'kampus'}
                    </td>
                    {places.map((p) => {
                      const dist = campus
                        ? haversineMeters(campus.lat, campus.lng, p.lat, p.lng)
                        : p.distanceMeters ?? 0;
                      return (
                        <td
                          key={p.id}
                          className="py-3 px-3 font-mono font-semibold tabular-nums text-denim-deep"
                        >
                          {formatDistance(dist)}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-denim-muted">Tipe Kos</td>
                    {places.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-denim-ink font-medium">
                        {KOS_GENDER_LABELS[p.kosDetail?.gender || 'campur']}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-denim-muted">
                      Kamar Kosong
                    </td>
                    {places.map((p) => (
                      <td
                        key={p.id}
                        className="py-3 px-3 font-mono tabular-nums text-denim-ink"
                      >
                        {p.kosDetail?.roomsAvailable ?? 0} kamar
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-denim-muted">Rating</td>
                    {places.map((p) => (
                      <td
                        key={p.id}
                        className="py-3 px-3 font-mono tabular-nums text-denim-ink"
                      >
                        {p.reviewCount > 0 ? (
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Star className="w-3.5 h-3.5 fill-pistachio text-pistachio-deep" />
                            {p.avgRating.toFixed(1)} ({p.reviewCount})
                          </span>
                        ) : (
                          <span className="text-denim-subtle">Belum ada</span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {facilityKeys.map((fk) => (
                    <tr key={fk}>
                      <td className="py-2.5 pr-4 text-denim-muted">
                        {KOS_FACILITY_LABELS[fk]}
                      </td>
                      {places.map((p) => {
                        const has = p.kosDetail?.facilities.includes(fk);
                        return (
                          <td key={p.id} className="py-2.5 px-3">
                            {has ? (
                              <span className="inline-flex items-center gap-1 text-denim-deep font-medium">
                                <Check className="w-3.5 h-3.5 text-denim" /> Ada
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-denim-subtle">
                                <Minus className="w-3.5 h-3.5" /> Tidak
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}

                  <tr>
                    <td className="py-4 pr-4 font-semibold text-denim-muted">Kontak</td>
                    {places.map((p) => {
                      const waUrl = buildWhatsAppUrl(p.contactWa, p.name, 'kos');
                      return (
                        <td key={p.id} className="py-4 px-3">
                          {waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="h-9 px-3 rounded-lg bg-pistachio text-denim-ink font-bold inline-flex items-center gap-1.5 hover:bg-pistachio-hover whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              Chat WA
                            </a>
                          ) : (
                            <span className="text-denim-subtle">Belum ada WA</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
