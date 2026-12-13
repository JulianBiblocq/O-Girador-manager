import React from 'react';

/**
 * Sous-composant de sélection du mode de visibilité d'une réunion (Étape 2)
 * et bandeau récapitulatif bilingue FR / PT-BR.
 * Extrait de ReunionPrivacySelector.jsx conformément à la Règle du Boy-Scout.
 */
export default function ReunionPrivacyModeOptions({
  reunionPrivacyMode = 'public',
  hideAgendaFromNonTarget = false,
  groupDisplayLabel = '',
  disabled = false,
  onSelectPrivacyMode,
  onToggleHideAgenda,
  t
}) {
  const summaryText = reunionPrivacyMode === 'huis_clos'
    ? t('agendaUi.privacySummaryHuisClos', { group: groupDisplayLabel })
    : reunionPrivacyMode === 'transparent'
      ? (hideAgendaFromNonTarget
        ? t('agendaUi.privacySummaryHalfClosed', { group: groupDisplayLabel })
        : t('agendaUi.privacySummaryTransparent', { group: groupDisplayLabel }))
      : t('agendaUi.privacySummaryPublic');

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label className="text-[9.5px] font-extrabold uppercase tracking-wider text-cordel-master-dark">
          {t('agendaUi.privacyStep2Label')}
        </label>
        <div className="grid grid-cols-1 gap-1.5">
          {/* Option A : Ouverte à tous */}
          <div
            onClick={() => onSelectPrivacyMode('public')}
            className={`p-2 rounded border transition-all cursor-pointer flex items-start gap-2 ${
              reunionPrivacyMode === 'public'
                ? 'bg-[var(--color-cordel-vert)]/12 border-[var(--color-cordel-vert)] shadow-2xs'
                : 'bg-white/80 border-encre-noire/20 hover:bg-white'
            }`}
          >
            <input
              type="radio"
              checked={reunionPrivacyMode === 'public'}
              onChange={() => onSelectPrivacyMode('public')}
              disabled={disabled}
              className="mt-0.5 accent-[var(--color-cordel-vert)] cursor-pointer"
            />
            <div className="flex flex-col text-[10.5px] leading-snug">
              <span className="font-black text-encre-noire">🌍 {t('agendaUi.privacyModePublicTitle')}</span>
              <span className="text-[9.5px] text-encre-noire/75">
                {t('agendaUi.privacyModePublicDesc')}
              </span>
            </div>
          </div>

          {/* Option B : Transparente + sous-option masquage ODJ/CR */}
          <div
            onClick={() => onSelectPrivacyMode('transparent')}
            className={`p-2 rounded border transition-all cursor-pointer flex flex-col gap-1.5 ${
              reunionPrivacyMode === 'transparent'
                ? 'bg-[var(--color-cordel-ocre)]/12 border-[var(--color-cordel-ocre)] shadow-2xs'
                : 'bg-white/80 border-encre-noire/20 hover:bg-white'
            }`}
          >
            <div className="flex items-start gap-2">
              <input
                type="radio"
                checked={reunionPrivacyMode === 'transparent'}
                onChange={() => onSelectPrivacyMode('transparent')}
                disabled={disabled}
                className="mt-0.5 accent-[var(--color-cordel-ocre)] cursor-pointer"
              />
              <div className="flex flex-col text-[10.5px] leading-snug">
                <span className="font-black text-encre-noire">🏛️ {t('agendaUi.privacyModeTransparentTitle')}</span>
                <span className="text-[9.5px] text-encre-noire/75">
                  {t('agendaUi.privacyModeTransparentDesc')}
                </span>
              </div>
            </div>

            {reunionPrivacyMode === 'transparent' && (
              <label
                onClick={(e) => e.stopPropagation()}
                className="ml-5 mt-0.5 p-1.5 rounded bg-white/90 border border-dashed border-[var(--color-cordel-ocre)]/50 flex items-start gap-2 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(hideAgendaFromNonTarget)}
                  onChange={(e) => onToggleHideAgenda(e.target.checked)}
                  disabled={disabled}
                  className="mt-0.5 w-3.5 h-3.5 rounded accent-cordel-wood cursor-pointer"
                />
                <span className="text-[9.5px] font-bold text-encre-noire leading-snug">
                  🔒 {t('agendaUi.privacyHideAgendaCheck')}
                </span>
              </label>
            )}
          </div>

          {/* Option C : Huis clos / Guichet fermé */}
          <div
            onClick={() => onSelectPrivacyMode('huis_clos')}
            className={`p-2 rounded border transition-all cursor-pointer flex items-start gap-2 ${
              reunionPrivacyMode === 'huis_clos'
                ? 'bg-cordel-wood/12 border-cordel-wood shadow-2xs'
                : 'bg-white/80 border-encre-noire/20 hover:bg-white'
            }`}
          >
            <input
              type="radio"
              checked={reunionPrivacyMode === 'huis_clos'}
              onChange={() => onSelectPrivacyMode('huis_clos')}
              disabled={disabled}
              className="mt-0.5 accent-cordel-wood cursor-pointer"
            />
            <div className="flex flex-col text-[10.5px] leading-snug">
              <span className="font-black text-cordel-wood">🕵️ {t('agendaUi.privacyModeHuisClosTitle')}</span>
              <span className="text-[9.5px] text-encre-noire/75">
                {t('agendaUi.privacyModeHuisClosDesc')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bandeau récapitulatif rassurant */}
      <div
        className={`p-2 rounded border text-[10px] font-bold leading-snug ${
          reunionPrivacyMode === 'huis_clos'
            ? 'bg-red-50/90 text-cordel-wood border-cordel-wood/40'
            : reunionPrivacyMode === 'transparent'
              ? 'bg-amber-50/90 text-amber-950 border-amber-500/40'
              : 'bg-emerald-50/90 text-[var(--color-cordel-vert)] border-[var(--color-cordel-vert)]/40'
        }`}
      >
        {summaryText}
      </div>
    </>
  );
}
