import React, { useEffect, useRef, useState } from 'react';
import CordelButton from '../CordelButton';
import { loadGoogleMaps } from '../../utils/googleMaps';
import { geocodeAddressFallback, mountDraggableMapMarker } from '../../utils/manualMapMarkerHelper';
import { useTranslation } from '../LanguageContext';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from './AgendaToastBanner';

/**
 * Modale de placement manuel d'un marqueur déplaçable sur Google Maps
 * lorsqu'une adresse est imprécise ou correspond à un lieu-dit.
 */
export default function ManualMapMarkerModal({
  isOpen,
  onClose,
  onSave,
  initialLat,
  initialLng,
  addressContext = '',
  onToast = null
}) {
  const { t } = useTranslation();
  const { toast: localToast, showToast: showLocalToast, clearToast } = useAgendaToast(3500);
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerInstanceRef = useRef(null);

  const [coords, setCoords] = useState({
    lat: initialLat ? Number(initialLat) : null,
    lng: initialLng ? Number(initialLng) : null
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    setLoading(true);
    setError('');

    const defaultCenter = { lat: 46.603354, lng: 1.888334 };
    let startCenter = initialLat && initialLng
      ? { lat: Number(initialLat), lng: Number(initialLng) }
      : defaultCenter;
    let startZoom = initialLat && initialLng ? 16 : 6;

    loadGoogleMaps()
      .then(async (maps) => {
        if (!active || !mapRef.current) return;

        if ((!initialLat || !initialLng) && addressContext.trim()) {
          const result = await geocodeAddressFallback(maps, addressContext);
          if (result) {
            startCenter = result;
            startZoom = 15;
            if (active && (!coords.lat || !coords.lng)) setCoords(result);
          }
        }

        if (!active || !mapRef.current) return;

        const map = new maps.Map(mapRef.current, {
          center: startCenter,
          zoom: startZoom,
          mapTypeControl: true,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: true,
          mapId: 'DEMO_MAP_ID'
        });
        mapInstanceRef.current = map;
        markerInstanceRef.current = mountDraggableMapMarker({
          maps,
          map,
          position: startCenter,
          onCoordsChange: setCoords
        });

        if (!coords.lat || !coords.lng) {
          setCoords(startCenter);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error('ManualMapMarkerModal - Échec chargement Google Maps :', err);
        if (active) {
          setError(t('agendaUi.mapLoadError'));
          setLoading(false);
        }
      });

    return () => {
      active = false;
      mapInstanceRef.current = null;
      markerInstanceRef.current = null;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (coords.lat !== null && coords.lng !== null) {
      onSave({
        latitude: parseFloat(coords.lat.toFixed(6)),
        longitude: parseFloat(coords.lng.toFixed(6))
      });
      onClose();
    } else {
      const msg = t('agendaToasts.mapMarkerRequired');
      if (typeof onToast === 'function') onToast(msg, 'error');
      else showLocalToast(msg, 'error');
    }
  };

  return (
    <div
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 select-none outline-none animate-fade-in"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-lg bg-cordel-bg shadow-2xl border-2 border-cordel-master-dark/40 overflow-hidden text-left">
        {/* 1. En-tête fixe */}
        <div className="flex-shrink-0 p-4 border-b-2 border-dashed border-cordel-master-dark/20 flex justify-between items-center bg-cordel-bg">
          <h3 className="font-extrabold text-sm uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            📌 {t('agendaUi.mapModalTitle')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-black px-2 py-0.5 rounded bg-cordel-bg border border-encre-noire hover:bg-red-100 text-red-700 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* 2. Corps défilable */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <p className="text-[11px] font-semibold text-encre-noire opacity-80 text-left leading-relaxed">
            💡 <strong>{t('agendaUi.mapInstructionPrefix')}</strong> : {t('agendaUi.mapInstructionBody')}
          </p>
          <AgendaToastBanner toast={localToast} onClose={clearToast} />

          <div className="relative w-full h-[320px] sm:h-[360px] rounded-[6px] border-2 border-encre-noire overflow-hidden bg-cordel-master-light/20">
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70 dark:bg-black/70 z-10">
                <span className="text-xs font-black uppercase tracking-wider animate-pulse text-cordel-wood">
                  ⏳ {t('agendaUi.mapLoading')}
                </span>
              </div>
            )}

            {error ? (
              <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs font-bold text-red-600 bg-red-50">
                ⚠️ {error}
              </div>
            ) : (
              <div ref={mapRef} className="w-full h-full" />
            )}
          </div>

          <div className="flex justify-between items-center text-xs bg-cordel-bg p-2 rounded border border-dashed border-encre-noire/20 font-bold">
            <span>{t('agendaUi.mapSelectedCoords')}</span>
            <span className="font-mono text-cordel-wood text-xs">
              {coords.lat !== null && coords.lng !== null
                ? `Lat: ${coords.lat.toFixed(5)} | Lng: ${coords.lng.toFixed(5)}`
                : t('agendaUi.mapNoPosition')}
            </span>
          </div>
        </div>

        {/* 3. Pied fixe */}
        <div className="flex-shrink-0 p-4 border-t-2 border-dashed border-cordel-master-dark/20 flex justify-end gap-3 bg-cordel-bg">
          <CordelButton variant="default" type="button" onClick={onClose} className="text-xs py-2 px-4">
            {t('common.cancel')}
          </CordelButton>
          <CordelButton variant="ocre" type="button" onClick={handleConfirm} className="text-xs py-2 px-4 font-black">
            ✅ {t('agendaUi.mapConfirmBtn')}
          </CordelButton>
        </div>
      </div>
    </div>
  );
}
