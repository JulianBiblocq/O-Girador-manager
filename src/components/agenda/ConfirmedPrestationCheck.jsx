import React from 'react';
import { isConfirmedPrestationEvent } from '../../utils/agendaPrestationConfirmUtils';

/**
 * Petite coche verte Cordel affichée devant le titre d'une prestation confirmée.
 * N'ajoute aucun mot ni macaron ; retourne `null` pour tout autre événement.
 */
export default function ConfirmedPrestationCheck({ event, t, className = '' }) {
  if (!isConfirmedPrestationEvent(event)) return null;

  const label = typeof t === 'function'
    ? t('agendaUi.prestationConfirmedAria')
    : 'Prestation confirmée';

  return (
    <span
      className={`inline-flex items-center font-black text-cordel-vert text-[var(--color-cordel-vert)] select-none shrink-0 ${className}`}
      title={label}
      aria-label={label}
    >
      ✓
    </span>
  );
}
