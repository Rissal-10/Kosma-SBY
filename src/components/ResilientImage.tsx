import React, { useState } from 'react';
import { Home, UtensilsCrossed } from 'lucide-react';
import type { PlaceType } from '../types/kosmakan';

interface ResilientImageProps {
  src?: string | null;
  alt: string;
  type: PlaceType;
  className?: string;
}

export function ResilientImage({
  src,
  alt,
  type,
  className = 'w-full h-full object-cover',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 text-center p-3 ${
          type === 'kos'
            ? 'bg-gradient-to-br from-frost via-frost-soft to-denim/20 text-denim-deep'
            : 'bg-gradient-to-br from-pistachio-soft via-frost-soft to-pistachio/30 text-pistachio-deep'
        } ${className}`}
        aria-label={alt}
      >
        {type === 'kos' ? (
          <Home className="w-6 h-6 opacity-70" />
        ) : (
          <UtensilsCrossed className="w-6 h-6 opacity-70" />
        )}
        <span className="text-[11px] font-medium line-clamp-1 opacity-80">
          {type === 'kos' ? 'Foto Kos' : 'Foto Tempat Makan'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
