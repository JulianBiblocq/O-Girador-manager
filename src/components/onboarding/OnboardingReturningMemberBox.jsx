import React from 'react';

/**
 * Bloc de routage Ancien / Nouveau membre lors de l'onboarding.
 * Affiche la mention rassurante bilingue de traitement prioritaire pour les réinscriptions.
 */
export default function OnboardingReturningMemberBox({
  estAncienMembre,
  onSelectAncien,
  nomAssociation = '',
  submitting = false,
  translate
}) {
  return (
    <div className="p-3 rounded bg-amber-100/80 border border-cordel-wood/30 flex flex-col gap-2 text-left">
      <label className="text-[11px] font-black uppercase text-cordel-wood tracking-wider">
        {translate('onboarding.returningMemberTitle', 'Est-ce une réinscription à')} {nomAssociation || "l'association"} ?{' '}
        <span className="text-red-500 font-bold">*</span>
      </label>

      <div className="flex items-center gap-5 text-xs font-bold mt-0.5">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="radio"
            name="estAncienMembre"
            checked={estAncienMembre === true}
            onChange={() => onSelectAncien(true)}
            disabled={submitting}
            className="w-4 h-4 accent-cordel-wood cursor-pointer"
          />
          <span>{translate('onboarding.returningMemberYes', 'Oui (Ancien membre)')}</span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="radio"
            name="estAncienMembre"
            checked={estAncienMembre === false}
            onChange={() => onSelectAncien(false)}
            disabled={submitting}
            className="w-4 h-4 accent-cordel-wood cursor-pointer"
          />
          <span>{translate('onboarding.returningMemberNo', 'Non (Nouveau membre)')}</span>
        </label>
      </div>

      {estAncienMembre === true && (
        <p
          role="status"
          className="text-[11px] font-semibold text-emerald-900 bg-emerald-50/90 border border-emerald-700/30 rounded px-2.5 py-2 leading-snug"
        >
          ✨ {translate(
            'onboarding.returningMemberPriorityNotice',
            "Votre réinscription est signalée en priorité à l'équipe pour validation rapide de votre accès."
          )}
        </p>
      )}
    </div>
  );
}
