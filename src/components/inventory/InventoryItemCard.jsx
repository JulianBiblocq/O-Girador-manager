import React from 'react';
import CordelCard from '../CordelCard';
import {
  normalizeInstrumentAttribution,
  getInstrumentIcon,
  getInstrumentTypeLabel,
  getEtatLabel,
  getCautionTypeLabel
} from './inventoryConstants';
import { useTranslation } from '../LanguageContext';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import { formatLutherieSpecSummary } from '../../utils/lutherieSpecUtils.js';

/**
 * Composant de présentation sous forme de carte individuelle pour un élément d'inventaire.
 *
 * @param {Object} props Propriétés du composant
 * @param {Object} props.item Élément d'inventaire
 * @param {Object} props.usersMap Carte associant l'ID membre à son Nom Complet
 * @param {Function} props.onEdit Callback de modification
 * @param {Function} props.onDelete Callback de suppression
 * @param {Function} props.onToggleBorrow Status toggle (En stock / Emprunté)
 * @param {Function} props.onDiagnose Callback de diagnostic
 * @param {Array} props.inventoryParts Liste de toutes les pièces détachées
 * @param {string} props.kitCompletionText Texte formaté du statut du kit
 * @param {Function} props.t Fonction de traduction
 */
export default function InventoryItemCard({ groupId, item, usersMap, onEdit, onDelete, _onToggleBorrow, onDiagnose, inventoryParts, kitCompletionText, t: propT }) {
  const { t: hookT } = useTranslation();
  const t = propT || hookT;
  const { formatAmount } = useAssociationCurrency(groupId);
  const iconPath = getInstrumentIcon(item.type);
  const attr = normalizeInstrumentAttribution(item);
  const lutherieSummary = formatLutherieSpecSummary(item.lutherieSpec, t);

  const getEtatBadgeClass = (etat) => {
    switch (etat) {
      case 'Neuf': return 'bg-[var(--color-cordel-vert)]/15 text-[var(--color-cordel-vert)] border-[#2d6a4f]/30 font-black';
      case 'Bon': return 'bg-[var(--color-cordel-vert)]/10 text-[var(--color-cordel-vert)] border-[#2d6a4f]/20 font-bold';
      case 'Moyen': return 'bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border-[#c05621]/30 font-bold';
      case 'À réparer': return 'bg-[var(--theme-primary)]/15 text-[var(--theme-primary)] border-[var(--theme-primary)]/30 font-black';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const isBorrowed = item.status === 'Emprunté';
  const borrowerName = item.borrowedBy ? usersMap[item.borrowedBy] || t('logisticsUi.unknownBorrower') : '';
  const ownerDisplay = item.proprietaire === 'Association'
    ? t('inventory.ownerAssoc')
    : (usersMap[item.proprietaire] || item.proprietaire);
  const locationDisplay = item.localisationPhysique === 'Local'
    ? t('inventory.locationLocal')
    : (usersMap[item.localisationPhysique] || item.localisationPhysique);

  return (
    <CordelCard className="p-3.5 flex flex-col justify-between gap-3 text-left relative group">
      {/* En-tête de carte : Icône, Titre et Badges */}
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-[6px] bg-cordel-bg border-2 border-encre-noire flex items-center justify-center p-1.5 shrink-0 shadow-xs">
          <img src={iconPath} alt={item.type} className="w-full h-full object-contain dark:invert" />
        </div>

        <div className="flex flex-col gap-1 flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-black text-sm text-encre-noire truncate leading-tight">
              {item.nom}
            </h4>
            <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${getEtatBadgeClass(item.etat)}`}>
              {getEtatLabel(item.etat, t)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-cordel-wood">
            <span className="bg-cordel-bg-light px-2 py-0.5 rounded border border-cordel-master-dark/15">
              🏷️ {getInstrumentTypeLabel(item.type, t)}
            </span>
            <span className="bg-cordel-bg-light px-2 py-0.5 rounded border border-cordel-master-dark/15">
              📦 {ownerDisplay}
            </span>
            {item.localisationPhysique && (
              <span className="bg-cordel-bg-light px-2 py-0.5 rounded border border-cordel-master-dark/15">
                📍 {locationDisplay}
              </span>
            )}
            {kitCompletionText && kitCompletionText !== "-" && (
              <span className="bg-cordel-bg-light px-2 py-0.5 rounded border border-cordel-master-dark/15">
                {t('logistics.kitLabel')} {kitCompletionText}
              </span>
            )}
            {lutherieSummary && <span className="bg-cordel-bg-light px-2 py-0.5 rounded border border-cordel-master-dark/15 text-[9px] text-stone-600 dark:text-stone-300">{lutherieSummary}</span>}

            {/* Badge sobre de régime d'attribution */}
            {attr.regimeMiseADisposition === 'pret_gratuit' && (
              <span className="bg-cordel-bg-light px-2 py-0.5 rounded border border-cordel-master-dark/15 text-[9.5px] font-bold text-[var(--color-cordel-vert)]" title={t('logistics.pretGracieuxTitle')}>
                {t('logistics.pretGratuitBadge')}
              </span>
            )}
            {attr.regimeMiseADisposition === 'cotisation' && (
              <span className="bg-cordel-bg-light px-2 py-0.5 rounded border border-cordel-master-dark/15 text-[9.5px] font-bold text-[var(--color-cordel-ocre)]" title={t('logistics.misADispositionCotisationTitle')}>
                {t('logistics.cotisationBadge')}
              </span>
            )}
            {attr.regimeMiseADisposition === 'personnel' && (
              <span className="bg-cordel-bg-light px-2 py-0.5 rounded border border-cordel-master-dark/15 text-[9.5px] font-bold text-stone-600 dark:text-stone-400" title={t('logistics.instrumentPersonnelMembreTitle')}>
                {t('logistics.personnelBadge')}
              </span>
            )}

            {/* Pastille de caution (uniquement si cautionRequise: true) */}
            {attr.cautionRequise && (
              <span
                className={`px-2 py-0.5 rounded border text-[9.5px] font-bold flex items-center gap-1 ${
                  attr.caution.statut === 'recue'
                    ? 'bg-[var(--color-cordel-vert)]/10 text-[var(--color-cordel-vert)] border-[#2d6a4f]/30'
                    : attr.caution.statut === 'restituee'
                      ? 'bg-stone-100 text-stone-600 border-stone-300'
                      : 'bg-[var(--color-cordel-ocre)]/10 text-[var(--color-cordel-ocre)] border-[#c05621]/30 font-black'
                }`}
                title={
                  attr.caution.referencePiece
                    ? t('logisticsUi.cautionTooltipRef', { type: getCautionTypeLabel(attr.caution.type, t), ref: attr.caution.referencePiece })
                    : t('logisticsUi.cautionTooltip', { type: getCautionTypeLabel(attr.caution.type, t) })
                }
              >
                {attr.caution.statut === 'recue' && t('logisticsUi.cautionBadgeReceived', { amount: formatAmount(attr.caution.montant) })}
                {attr.caution.statut === 'en_attente' && t('logisticsUi.cautionBadgePending', { amount: formatAmount(attr.caution.montant) })}
                {attr.caution.statut === 'restituee' && t('logisticsUi.cautionBadgeReturnedFull')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Nomenclature (Pièces détachées) */}
      {inventoryParts && item.nomenclature && item.nomenclature.length > 0 && (
        <div className="flex flex-col gap-1 pt-1.5 border-t border-dashed border-cordel-master-dark/10">
          <span className="text-[9px] uppercase font-bold tracking-wider text-cordel-wood mb-0.5">{t('logistics.nomenclaturePiecesTitle')}</span>
          <div className="flex flex-wrap gap-1">
            {item.nomenclature.map(partId => {
              const part = inventoryParts.find(p => p.id === partId);
              if (!part) return null;
              return (
                <span key={partId} className="bg-white/60 border border-encre-noire/15 px-1.5 py-0.5 rounded text-[9px] font-semibold flex items-center gap-1">
                  <span className="opacity-70">{part.typePiece}:</span> {part.nom}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Statut d'emprunt */}
      <div className="pt-2 border-t border-dashed border-cordel-master-dark/20 text-xs flex items-center justify-between gap-2">
        {isBorrowed ? (
          <span className="text-[var(--color-cordel-ocre)] bg-[var(--color-cordel-ocre)]/10 px-2 py-1 rounded border border-[#c05621]/30 font-extrabold text-[10.5px]">
            {t('logistics.borrowedBy')} <strong>{borrowerName}</strong>
          </span>
        ) : (
          <span className="text-[var(--color-cordel-vert)] bg-[var(--color-cordel-vert)]/10 px-2 py-1 rounded border border-[#2d6a4f]/30 font-bold text-[10.5px]">
            {t('logistics.inStockBadge')}
          </span>
        )}

        {/* Action Rapide Modifier/Supprimer */}
        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="p-1 px-2 text-xs font-bold bg-cordel-bg hover:bg-neutral-200 border border-encre-noire rounded cursor-pointer"
            title={t('logistics.editTitle')}
          >
            ✏️
          </button>
          {item.status === 'En réparation' && onDiagnose && (
            <button
              type="button"
              onClick={() => onDiagnose(item)}
              className="p-1 px-2 text-xs font-bold bg-cordel-rouge/10 hover:bg-cordel-rouge text-cordel-rouge hover:text-white border border-cordel-rouge/40 rounded cursor-pointer transition-colors"
              title={t('logistics.diagnoseRepairTitle')}
            >
              🩺
            </button>
          )}
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            className="p-1 px-2 text-xs font-bold bg-[var(--theme-primary)]/10 hover:bg-[var(--theme-primary)] text-[var(--theme-primary)] hover:text-white border border-[var(--theme-primary)]/40 rounded cursor-pointer transition-colors"
            title={t('logistics.deleteTitle')}
          >
            🗑️
          </button>
        </div>
      </div>
    </CordelCard>
  );
}
