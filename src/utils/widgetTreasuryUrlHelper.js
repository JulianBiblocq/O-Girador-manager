/**
 * Détection des paramètres de retour de paiement HelloAsso dans l'URL
 * (`?payment=success`, `?checkout=success`, `?status=success`).
 * Extrait de `WidgetTreasury.jsx` (protocole anti-monolithe — Lot 9.1).
 */

export function hasTreasuryPaymentSuccessReturnParam() {
  if (typeof window === 'undefined') return false;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
  return (
    searchParams.get('payment') === 'success' ||
    searchParams.get('checkout') === 'success' ||
    searchParams.get('status') === 'success' ||
    hashParams.get('payment') === 'success' ||
    hashParams.get('checkout') === 'success'
  );
}

export function clearTreasuryReturnUrlQuery() {
  try {
    window.history.replaceState({}, document.title, window.location.pathname);
  } catch {
    // Nettoyage URL ignoré
  }
}
