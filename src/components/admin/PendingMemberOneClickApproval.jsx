import React, { useState, useEffect } from 'react';
import { useTranslation } from '../LanguageContext';
import { resolveMemberArtisticProfile } from '../../utils/memberArtisticProfileUtils';
import { PENDING_ORIENTATION_SENTINEL } from '../../services/memberLifecycleService';

/**
 * Composant réutilisable de validation 1 clic d'un compte membre en attente.
 * Pré-remplit automatiquement le sélecteur sur `member.instrumentDeclare` s'il existe,
 * propose l'option explicite « Laisser en attente d'orientation (Mestre) »,
 * et gère directement le cas des danseurs/danseuses purs (100 % Danse).
 */
export default function PendingMemberOneClickApproval({
  member,
  pupitresList = [],
  associationSettings = null,
  saving = false,
  onApprove,
  compact = false
}) {
  const { t } = useTranslation();

  const declaredPupitre = String(member?.instrumentDeclare || '').trim();
  const artistic = resolveMemberArtisticProfile(member, associationSettings);
  const isPureDancer = artistic.isPureDancer && !declaredPupitre;

  const computeInitialSelection = () => {
    if (isPureDancer) return '';
    return declaredPupitre || PENDING_ORIENTATION_SENTINEL;
  };

  const [selectedPupitre, setSelectedPupitre] = useState(computeInitialSelection);

  useEffect(() => {
    setSelectedPupitre(computeInitialSelection());
  }, [member?.id, declaredPupitre, isPureDancer]);

  if (!member || !onApprove) return null;

  const handleConfirm = () => {
    onApprove(member.id, isPureDancer ? '' : selectedPupitre);
  };

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 rounded border border-emerald-700/35 bg-emerald-50/90 dark:bg-emerald-950/30 ${
        compact ? 'px-2 py-1' : 'p-2 w-full'
      }`}
    >
      {declaredPupitre && (
        <span className="text-[9px] font-black px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-400">
          🥁 {t('memberLifecycle.declaredPupitreBadge')} : {declaredPupitre}
        </span>
      )}

      {isPureDancer ? (
        <span className="text-[9px] font-black px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-400">
          💃 {t('memberLifecycle.pureDancerBadge')}
        </span>
      ) : (
        <select
          aria-label={t('memberLifecycle.selectPupitreAria')}
          value={selectedPupitre}
          onChange={(e) => setSelectedPupitre(e.target.value)}
          disabled={saving}
          className="theme-input text-[10px] font-bold py-1 px-1.5 bg-white text-encre-noire min-w-[165px] flex-1"
        >
          <option value={PENDING_ORIENTATION_SENTINEL}>
            ⏳ {t('memberLifecycle.leavePendingOrientation')}
          </option>
          {declaredPupitre && !pupitresList.includes(declaredPupitre) && (
            <option value={declaredPupitre}>{declaredPupitre}</option>
          )}
          {pupitresList.map((pupitre) => (
            <option key={`approve-pup-${pupitre}`} value={pupitre}>
              {pupitre}
            </option>
          ))}
        </select>
      )}

      <button
        type="button"
        onClick={handleConfirm}
        disabled={saving}
        className="text-[9.5px] font-black uppercase bg-[var(--color-cordel-vert,#2d6a4f)] hover:brightness-110 text-white border border-encre-noire px-2.5 py-1 rounded shadow-[1.5px_1.5px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer disabled:opacity-50 shrink-0"
        title={t('memberLifecycle.validateOneClickTooltip')}
      >
        {saving ? '...' : `✅ ${t('memberLifecycle.validateOneClickBtn')}`}
      </button>
    </div>
  );
}
