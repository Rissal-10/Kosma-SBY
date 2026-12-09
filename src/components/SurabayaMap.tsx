import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

maplibregl.setWorkerUrl(maplibreWorkerUrl);
import {
  Compass,
  ExternalLink,
  Footprints,
  Bike,
  X,
  Plus,
  Minus,
} from 'lucide-react';
import type { Campus, PlaceSummary, RouteResult } from '../types/kosmakan';
import {
  computeClusteredMarkers,
  formatDistance,
  formatRupiah,
} from '../utils/geo';

interface SurabayaMapProps {
  campuses: Campus[];
  selectedCampus: Campus | null;
  places: PlaceSummary[];
  selectedPlaceId: string | null;
  activeRoute: {
    place: PlaceSummary;
    campus: Campus;
    route: RouteResult;
  } | null;
  onSelectPlace: (place: PlaceSummary) => void;
  onClearRoute: () => void;
}

function shortPriceTag(place: PlaceSummary): string {
  if (place.type === 'kos') {
    const jt = place.priceMin / 1_000_000;
    if (jt >= 1) {
      return `${jt.toFixed(1).replace('.0', '').replace('.', ',')}jt`;
    }
    return `${Math.round(place.priceMin / 1000)}rb`;
  }
  return `${Math.round(place.priceMin / 1000)}rb`;
}

export function SurabayaMap({
  campuses,
  selectedCampus,
  places,
  selectedPlaceId,
  activeRoute,
  onSelectPlace,
  onClearRoute,
}: SurabayaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const campusMarkersRef = useRef<maplibregl.Marker[]>([]);
  const [zoom, setZoom] = useState(14.6);
  const [mapReady, setMapReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const onSelectPlaceRef = useRef(onSelectPlace);
  onSelectPlaceRef.current = onSelectPlace;

  // Initialize MapLibre GL JS with OpenStreetMap raster tiles once
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    try {
      const initialCenter: [number, number] = selectedCampus
        ? [selectedCampus.lng, selectedCampus.lat]
        : [112.7285, -7.3156];

      const map = new maplibregl.Map({
        container,
        style: {
          version: 8,
          sources: {
            osm: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '&copy; OpenStreetMap contributors',
            },
          },
          layers: [
            {
              id: 'osm-tiles',
              type: 'raster',
              source: 'osm',
              minzoom: 0,
              maxzoom: 19,
            },
          ],
        },
        center: initialCenter,
        zoom: 14.6,
        minZoom: 11,
        maxZoom: 18,
      });

      map.on('load', () => {
        setMapReady(true);
      });

      map.on('zoomend', () => {
        setZoom(map.getZoom());
      });

      map.on('error', () => {
        // Ignore individual tile fetch hiccups without breaking UI
      });

      mapRef.current = map;

      const resizeObserver = new ResizeObserver(() => {
        map.resize();
      });
      resizeObserver.observe(container);

      return () => {
        resizeObserver.disconnect();
        markersRef.current.forEach((m) => m.remove());
        campusMarkersRef.current.forEach((m) => m.remove());
        mapRef.current?.remove();
        mapRef.current = null;
      };
    } catch {
      setWebglFailed(true);
    }

    return () => {
      markersRef.current.forEach((m) => m.remove());
      campusMarkersRef.current.forEach((m) => m.remove());
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly to selected campus when campus changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedCampus) return;
    map.flyTo({
      center: [selectedCampus.lng, selectedCampus.lat],
      zoom: 14.7,
      duration: 650,
    });
  }, [selectedCampus?.id]);

  // Render Campus Markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    campusMarkersRef.current.forEach((m) => m.remove());
    campusMarkersRef.current = [];

    for (const campus of campuses) {
      const isSelected = selectedCampus?.id === campus.id;
      const el = document.createElement('div');
      el.className = 'select-none pointer-events-auto';
      const inner = document.createElement('div');
      inner.className = isSelected
        ? 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-denim-ink text-frost text-xs font-semibold shadow-md border border-white/90 whitespace-nowrap'
        : 'flex items-center gap-1 px-2 py-1 rounded-md bg-frost/95 text-denim-ink text-[11px] font-medium shadow-sm border border-frost-strong whitespace-nowrap';
      inner.textContent = campus.shortName;
      el.appendChild(inner);

      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([campus.lng, campus.lat])
        .addTo(map);
      campusMarkersRef.current.push(marker);
    }
  }, [campuses, selectedCampus]);

  const clusteredItems = useMemo(
    () => computeClusteredMarkers(places, zoom),
    [places, zoom]
  );

  // Render Clustered & Individual Place Markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const item of clusteredItems) {
      if (item.kind === 'cluster') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute(
          'aria-label',
          `Klaster ${item.count} tempat (${item.kosCount} kos, ${item.foodCount} makan)`
        );
        btn.className =
          'flex items-center justify-center w-10 h-10 rounded-full bg-denim-ink text-frost text-xs font-mono font-semibold border-2 border-white shadow-md hover:scale-105 transition-transform cursor-pointer';
        btn.textContent = String(item.count);
        btn.onclick = () => {
          map.flyTo({
            center: [item.lng, item.lat],
            zoom: Math.min(16, map.getZoom() + 1.8),
            duration: 450,
          });
        };

        const marker = new maplibregl.Marker({ element: btn, anchor: 'center' })
          .setLngLat([item.lng, item.lat])
          .addTo(map);
        markersRef.current.push(marker);
      } else {
        const place = item.place;
        const isSelected = place.id === selectedPlaceId;
        const isKos = place.type === 'kos';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute(
          'aria-label',
          `${isKos ? 'Kos' : 'Tempat makan'} ${place.name} - ${formatRupiah(place.priceMin)}`
        );
        btn.className = [
          'flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold border-2 shadow-sm transition-transform cursor-pointer whitespace-nowrap',
          isSelected ? 'scale-110 z-20 ring-2 ring-denim-ink/30' : 'hover:scale-105',
          isKos
            ? isSelected
              ? 'bg-denim-deep text-white border-white'
              : 'bg-denim text-white border-white'
            : isSelected
              ? 'bg-pistachio-hover text-denim-ink border-denim-ink'
              : 'bg-pistachio text-denim-ink border-white',
        ].join(' ');
        btn.textContent = `${isKos ? 'K' : 'M'} · ${shortPriceTag(place)}`;
        btn.onclick = (e) => {
          e.stopPropagation();
          onSelectPlaceRef.current(place);
        };

        const marker = new maplibregl.Marker({ element: btn, anchor: 'bottom' })
          .setLngLat([place.lng, place.lat])
          .addTo(map);
        markersRef.current.push(marker);
      }
    }
  }, [clusteredItems, selectedPlaceId]);

  // Render Route Polyline when activeRoute is set
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const sourceId = 'kosmakan-route-source';
    const layerId = 'kosmakan-route-line';
    const outlineId = 'kosmakan-route-outline';

    const removeRouteLayer = () => {
      if (map.getLayer(layerId)) map.removeLayer(layerId);
      if (map.getLayer(outlineId)) map.removeLayer(outlineId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);
    };

    removeRouteLayer();

    if (!activeRoute || activeRoute.route.geometry.length < 2) return;

    map.addSource(sourceId, {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: activeRoute.route.geometry,
        },
      },
    });

    map.addLayer({
      id: outlineId,
      type: 'line',
      source: sourceId,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#ffffff',
        'line-width': 7,
        'line-opacity': 0.9,
      },
    });

    map.addLayer({
      id: layerId,
      type: 'line',
      source: sourceId,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': activeRoute.place.type === 'kos' ? '#5798D7' : '#8E9926',
        'line-width': 4,
      },
    });

    const bounds = new maplibregl.LngLatBounds();
    for (const coord of activeRoute.route.geometry) {
      bounds.extend(coord as [number, number]);
    }
    map.fitBounds(bounds, { padding: 80, maxZoom: 16, duration: 600 });

    return () => {
      if (map.getStyle()) {
        removeRouteLayer();
      }
    };
  }, [activeRoute, mapReady]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map || !selectedCampus) return;
    map.flyTo({
      center: [selectedCampus.lng, selectedCampus.lat],
      zoom: 14.7,
      duration: 500,
    });
  };

  if (webglFailed) {
    return (
      <div
        data-testid="surabaya-map-fallback"
        className="relative w-full h-full bg-frost flex flex-col items-center justify-center p-6 text-center"
      >
        <p className="text-sm font-semibold text-denim-ink">
          Peta interaktif Surabaya ({selectedCampus?.shortName || 'Surabaya'})
        </p>
        <p className="text-xs text-denim-muted mt-1 max-w-sm">
          Perangkat tidak mendukung WebGL untuk MapLibre GL. Gunakan daftar di samping untuk melihat seluruh {places.length} lokasi dan rute Google Maps.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-frost overflow-hidden" data-testid="surabaya-map">
      <div ref={containerRef} className="w-full h-full" />

      {/* Right Map Zoom & Recenter Controls */}
      <div className="absolute top-4 right-4 z-10 flex flex-col gap-1.5">
        <div className="flex flex-col bg-white border border-frost-border rounded-xl shadow-sm overflow-hidden">
          <button
            type="button"
            aria-label="Perbesar peta"
            onClick={() => mapRef.current?.zoomIn({ duration: 200 })}
            className="w-10 h-10 flex items-center justify-center text-denim-ink hover:bg-frost border-b border-frost-border transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Perkecil peta"
            onClick={() => mapRef.current?.zoomOut({ duration: 200 })}
            className="w-10 h-10 flex items-center justify-center text-denim-ink hover:bg-frost transition-colors cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        {selectedCampus && (
          <button
            type="button"
            aria-label={`Fokus ke ${selectedCampus.shortName}`}
            title={`Kembali ke ${selectedCampus.shortName}`}
            onClick={handleRecenter}
            className="w-10 h-10 flex items-center justify-center bg-white border border-frost-border rounded-xl shadow-sm text-denim-deep hover:bg-frost transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Bottom-left Compact Legend */}
      <div className="absolute bottom-4 left-4 z-10 bg-frost/95 backdrop-blur-sm border border-frost-strong rounded-xl px-3.5 py-2 shadow-sm text-xs font-medium text-denim-ink flex items-center gap-4">
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-full bg-denim inline-block ring-1 ring-white" />
          Kos (K)
        </span>
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-full bg-pistachio inline-block ring-1 ring-pistachio-deep/40" />
          Makan (M)
        </span>
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-sm bg-denim-ink inline-block" />
          Kampus
        </span>
      </div>

      {/* Active Route Floating Summary Card */}
      {activeRoute && (
        <div
          data-testid="active-route-banner"
          className="absolute top-4 left-4 right-16 sm:right-auto sm:max-w-md z-20 bg-white border border-frost-border rounded-2xl shadow-lg p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-denim-muted">
                Rute ke {activeRoute.campus.shortName}
              </p>
              <h3 className="text-sm font-semibold text-denim-ink truncate mt-0.5">
                {activeRoute.place.name}
              </h3>
            </div>
            <button
              type="button"
              aria-label="Tutup rute"
              onClick={onClearRoute}
              className="p-1.5 rounded-lg text-denim-muted hover:text-denim-ink hover:bg-frost transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 mt-3 pt-3 border-t border-frost text-xs font-mono tabular-nums text-denim-ink">
            <span className="font-semibold">
              {formatDistance(activeRoute.route.distanceMeters)}
            </span>
            <span className="flex items-center gap-1 text-denim-muted">
              <Footprints className="w-3.5 h-3.5" />
              {activeRoute.route.walkingMinutes} mnt jalan
            </span>
            <span className="flex items-center gap-1 text-denim-muted">
              <Bike className="w-3.5 h-3.5" />
              {activeRoute.route.drivingMinutes} mnt motor
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 mt-3">
            <span className="text-[11px] text-denim-subtle">
              {activeRoute.route.source === 'osrm'
                ? 'Rute jalan via OSRM'
                : 'Estimasi jarak langsung'}
            </span>
            <a
              href={activeRoute.route.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-denim-deep hover:text-denim-ink underline decoration-denim underline-offset-2 whitespace-nowrap"
            >
              Buka Google Maps
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
