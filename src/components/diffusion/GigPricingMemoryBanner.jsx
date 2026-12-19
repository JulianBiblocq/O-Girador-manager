import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { useDiffusionMoney } from '../../hooks/useDiffusionMoney';
import { useTranslation } from '../LanguageContext';
import { formatCurrencyAmount } from '../../utils/treasuryMathUtils';
import { fetchMatchingContactForGig } from '../../services/gigContactHistorySyncService';
import {
  computeLastTarif,
  findMatchingContactForGig,
  normalizeHistoricalPrestations
} from '../../utils/diffusionHistoryUtils';

/**
 * Bandeau sobre « Mémoire tarifaire » affiché au-dessus des lignes d'un devis
 * lorsque la fiche contact CRM liée possède un historique tarifaire.
 */
export default function GigPricingMemoryBanner({
  gig,
  groupId,
  associationSettings = {},
  contacts = null,
  onApplyLastTarif
}) {
  const { t, locale } = useTranslation();
  const money = useDiffusionMoney(associationSettings);
  const [resolvedContact, setResolvedContact] = useState(null);

  useEffect(() => {
    if (!gig) {
      setResolvedContact(null);
      return undefined;
    }
    if (Array.isArray(contacts)) {
      setResolvedContact(findMatchingContactForGig(gig, contacts));
      return undefined;
    }
    let active = true;
    fetchMatchingContactForGig(db, { gig, groupId })
      .then((found) => {
        if (active) setResolvedContact(found);
      })
      .catch((err) => {
        console.warn('GigPricingMemoryBanner - Lecture contact ignorée :', err);
        if (active) setResolvedContact(null);
      });
    return () => { active = false; };
  }, [gig?.id, gig?.contactId, gig?.contactEmail, gig?.groupId, groupId, contacts]);

  const prestations = normalizeHistoricalPrestations(resolvedContact?.prestations_historiques, money.currency);
  const lastTarif = computeLastTarif(prestations, resolvedContact?.dernier_tarif_pratique);
  if (!resolvedContact || (prestations.length === 0 && !(lastTarif > 0))) return null;

  const recentPrestations = prestations.slice(0, 3);
  return (
    <div className="p-3 rounded-lg border border-[var(--color-cordel-ocre)] bg-amber-50/70 flex flex-col gap-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold uppercase text-[var(--color-cordel-ocre)]">
          💡 {t('diffusion.quote.pricingMemoryTitle')}
          {resolvedContact.nom_structure ? ` — ${resolvedContact.nom_structure}` : ''}
        </span>
        {lastTarif > 0 && onApplyLastTarif && (
          <button
            type="button"
            onClick={() => onApplyLastTarif(lastTarif)}
            className="px-2.5 py-1 text-[10px] font-extrabold uppercase rounded border border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)] hover:brightness-95 cursor-pointer"
          >
            {t('diffusion.quote.pricingMemoryApplyBtn', { amount: money.format(lastTarif) })}
          </button>
        )}
      </div>

      {recentPrestations.length > 0 ? (
        <ul className="space-y-1 text-[11px] text-[var(--encre-noire)]">
          {recentPrestations.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                {item.annee ? `${item.annee} — ` : ''}
                {item.evenement || t('diffusion.quote.pricingMemoryUnnamedEvent')}
              </span>
              <span className="font-mono font-bold">
                {typeof item.montant === 'number'
                  ? formatCurrencyAmount(item.montant, { currency: item.devise || money.currency, locale })
                  : t('diffusion.quote.pricingMemoryNoAmount')}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] font-semibold text-[var(--encre-noire)]">
          {t('diffusion.quote.pricingMemoryLastOnly', { amount: money.format(lastTarif) })}
        </p>
      )}
    </div>
  );
}
