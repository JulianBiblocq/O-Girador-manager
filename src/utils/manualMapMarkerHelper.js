/**
 * Utilitaires Google Maps pour la modale de placement manuel de marqueur
 * (géocodage de repli et montage du marqueur déplaçable AdvancedMarker / Marker).
 */

/** Géocode une adresse textuelle en coordonnées `{ lat, lng }` (ou `null` en cas d'échec). */
export async function geocodeAddressFallback(maps, addressContext) {
  if (!maps?.Geocoder || !String(addressContext || '').trim()) return null;
  try {
    const geocoder = new maps.Geocoder();
    return await new Promise((resolve) => {
      geocoder.geocode({ address: addressContext }, (results, status) => {
        if (status === 'OK' && results?.[0]?.geometry?.location) {
          const loc = results[0].geometry.location;
          resolve({ lat: loc.lat(), lng: loc.lng() });
        } else {
          resolve(null);
        }
      });
    });
  } catch (geoErr) {
    console.warn('Géocodage du contexte adresse échoué :', geoErr);
    return null;
  }
}

/** Instancie un marqueur déplaçable (AdvancedMarkerElement ou Marker classique) et lie le clic carte. */
export function mountDraggableMapMarker({ maps, map, position, onCoordsChange }) {
  if (maps.marker && maps.marker.AdvancedMarkerElement) {
    const marker = new maps.marker.AdvancedMarkerElement({
      position,
      map,
      gmpDraggable: true,
      title: "Glissez ce marqueur jusqu'à la position exacte"
    });
    marker.addListener('dragend', () => {
      const pos = marker.position;
      if (!pos) return;
      const lat = typeof pos.lat === 'function' ? pos.lat() : (pos.lat !== undefined ? pos.lat : pos[0]);
      const lng = typeof pos.lng === 'function' ? pos.lng() : (pos.lng !== undefined ? pos.lng : pos[1]);
      onCoordsChange({ lat, lng });
    });
    map.addListener('click', (e) => {
      if (!e.latLng) return;
      marker.position = e.latLng;
      onCoordsChange({ lat: e.latLng.lat(), lng: e.latLng.lng() });
    });
    return marker;
  }

  const marker = new maps.Marker({
    position,
    map,
    draggable: true,
    title: "Glissez ce marqueur jusqu'à la position exacte"
  });
  marker.addListener('dragend', () => {
    const pos = marker.getPosition();
    if (pos) onCoordsChange({ lat: pos.lat(), lng: pos.lng() });
  });
  map.addListener('click', (e) => {
    if (!e.latLng) return;
    marker.setPosition(e.latLng);
    onCoordsChange({ lat: e.latLng.lat(), lng: e.latLng.lng() });
  });
  return marker;
}
