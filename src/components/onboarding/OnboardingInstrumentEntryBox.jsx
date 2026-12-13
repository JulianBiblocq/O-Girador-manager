import React from 'react';

/**
 * Aiguillage musical d'entrée lors de l'inscription (`OnboardingPublicBlock`).
 * Propose en une ligne deux parcours bilingues FR | PT-BR :
 * - Débutant / découverte du groupe (aucun menu d'instrument, orientation en attente)
 * - Membre ayant déjà un pupitre dans le groupe (déclaration du pupitre actuel à confirmer)
 */
export default function OnboardingInstrumentEntryBox({
  hasDeclaredPupitre = false,
  instrumentDeclare = '',
  pupitresList = [],
  isInstrumentDeclareMissing = false,
  submitting = false,
  onSelectMode,
  onSelectPupitre,
  translate
}) {
  return (
    <div className="p-3 rounded bg-amber-50/90 dark:bg-amber-950/30 border border-cordel-wood/30 flex flex-col gap-2.5 text-left">
      <span className="text-[11px] font-black uppercase text-cordel-wood tracking-wider">
        🥁 {translate('onboarding.instrumentEntryTitle')}
      </span>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold">
        <label
          className={`flex items-center gap-2 p-2.5 rounded border cursor-pointer select-none transition-colors ${
            !hasDeclaredPupitre
              ? 'bg-amber-100/90 border-cordel-wood text-encre-noire shadow-xs'
              : 'bg-white/70 border-cordel-master-dark/20 text-cordel-master-dark hover:bg-white'
          }`}
        >
          <input
            type="radio"
            name="musicalEntryMode"
            checked={!hasDeclaredPupitre}
            onChange={() => onSelectMode(false)}
            disabled={submitting}
            className="w-4 h-4 accent-cordel-wood cursor-pointer shrink-0"
          />
          <span>
            {translate('onboarding.entryBeginnerOption')}
          </span>
        </label>

        <label
          className={`flex items-center gap-2 p-2.5 rounded border cursor-pointer select-none transition-colors ${
            hasDeclaredPupitre
              ? 'bg-amber-100/90 border-cordel-wood text-encre-noire shadow-xs'
              : 'bg-white/70 border-cordel-master-dark/20 text-cordel-master-dark hover:bg-white'
          }`}
        >
          <input
            type="radio"
            name="musicalEntryMode"
            checked={hasDeclaredPupitre}
            onChange={() => onSelectMode(true)}
            disabled={submitting}
            className="w-4 h-4 accent-cordel-wood cursor-pointer shrink-0"
          />
          <span>
            {translate('onboarding.entryHasPupitreOption')}
          </span>
        </label>
      </div>

      {!hasDeclaredPupitre ? (
        <p className="text-[11px] text-cordel-master-dark font-medium leading-relaxed">
          💡 {translate('onboarding.entryBeginnerHint')}
        </p>
      ) : (
        <div id="field-instrumentDeclare" className="flex flex-col gap-1.5 pt-1 border-t border-dashed border-cordel-wood/25">
          <label className="text-[10.5px] uppercase font-black tracking-wider text-cordel-wood flex items-center gap-1">
            <span>{translate('onboarding.currentPupitreLabel')}</span>
            <span className="text-red-500 font-bold">*</span>
          </label>
          <select
            name="instrumentDeclare"
            value={instrumentDeclare}
            onChange={(e) => onSelectPupitre(e.target.value)}
            disabled={submitting}
            required={hasDeclaredPupitre}
            className={`theme-input w-full text-xs font-bold bg-cordel-bg-light ${
              isInstrumentDeclareMissing ? 'border-2 border-red-500 bg-red-50 text-red-900' : ''
            }`}
          >
            <option value="">
              {translate('onboarding.currentPupitrePlaceholder')}
            </option>
            {pupitresList.map((pupitre) => (
              <option key={pupitre} value={pupitre}>
                {pupitre}
              </option>
            ))}
          </select>
          {isInstrumentDeclareMissing && (
            <span className="text-[10px] text-red-600 font-black">
              ⚠️ {translate('onboarding.currentPupitreRequired')}
            </span>
          )}
          <p
            role="status"
            className="text-[11px] font-semibold text-emerald-900 bg-emerald-50/90 border border-emerald-700/30 rounded px-2.5 py-1.5 leading-snug"
          >
            ✨ {translate('onboarding.declaredPupitreNotice')}
          </p>
        </div>
      )}
    </div>
  );
}
