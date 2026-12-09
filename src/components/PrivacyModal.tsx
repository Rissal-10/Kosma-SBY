import React from 'react';
import { X } from 'lucide-react';

interface PrivacyModalProps {
  onClose: () => void;
}

export function PrivacyModal({ onClose }: PrivacyModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-denim-ink/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[85vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-frost-border flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-frost-border bg-frost/60">
          <h2 id="privacy-title" className="text-base font-bold text-denim-ink">
            Kebijakan Privasi &amp; Etika Data
          </h2>
          <button
            type="button"
            aria-label="Tutup kebijakan privasi"
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-denim-muted hover:text-denim-ink hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto thin-scroll space-y-3 text-xs text-denim-muted leading-relaxed">
          <p>
            <strong className="text-denim-ink">KosMakan Sby</strong> adalah platform informasi komunitas non-komersial untuk membantu mahasiswa Surabaya menemukan kos dan tempat makan terjangkau di sekitar kampus.
          </p>
          <div>
            <h3 className="font-bold text-denim-ink mb-1">1. Data yang dikumpulkan</h3>
            <p>
              Kami hanya menyimpan nama tampilan, alamat email Google (untuk verifikasi lencana <span className="font-mono">.ac.id</span> serta pencegahan spam), dan konten kontribusi/ulasan yang Anda kirim secara sukarela.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-denim-ink mb-1">2. Privasi kontak pemilik kos &amp; warung</h3>
            <p>
              Nomor WhatsApp pemilik hanya ditampilkan sebagai tautan langsung <span className="font-mono">wa.me</span> untuk menanyakan ketersediaan kamar atau jam buka. Pemilik dapat meminta pembaruan atau penghapusan listing kapan saja melalui tombol Lapor pada halaman detail.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-denim-ink mb-1">3. Moderasi &amp; kualitas data</h3>
            <p>
              Setiap kiriman baru ditinjau moderator sebelum tayang. Listing yang belum diverifikasi lebih dari 90 hari otomatis ditandai agar mahasiswa selalu memeriksa ulang kondisi terbaru.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
