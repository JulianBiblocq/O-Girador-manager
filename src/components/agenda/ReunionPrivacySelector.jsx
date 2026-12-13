import React from 'react';
import {
  getDefaultPrivacyForTargetGroup,
  getTargetGroupDisplayName
} from '../../utils/reunionPrivacyUtils';
import { getCanonicalTagKey } from '../../utils/memberUtils';
import { useTranslation } from '../LanguageContext';
import ReunionPrivacyModeOptions from './ReunionPrivacyModeOptions';

/**
 * Sélecteur simplifié "🎯 Participants & Confidentialité" pour les réunions et sondages de réunion.
 * Combine l'Étape 1 (Groupe convoqué), l'Étape 2 (Mode de visibilité avec pré-sélection automatique)
 * et le bandeau récapitulatif dynamique rassurant l'administrateur.
 */
export default function ReunionPrivacySelector({
  targetGroup = 'all',
  reunionPrivacyMode = 'public',
  hideAgendaFromNonTarget = false,
  tagsDisponibles = [],
  disabled = false,
  onChange
}) {
  const { t } = useTranslation();
  const normalizedTarget = (!targetGroup || targetGroup === 'publique') ? 'all' : targetGroup;

  // Filtrer les badges personnalisés (hors CA / Bureau déjà affichés en pastilles principales)
  const customBadges = (Array.isArray(tagsDisponibles) ? tagsDisponibles : [])
    .map((t) => {
      if (typeof t === 'string') return { id: t, label: t };
      const id = t?.id || t?.nomM || t?.nom || t?.label || '';
      const label = t?.nomM || t?.nom || t?.label || id;
      return { id, label };
    })
    .filter((b) => {
      if (!b.id) return false;
      const canonical = getCanonicalTagKey(b.id);
      return !['ca', 'bureau', 'president', 'tresorier', 'secretaire'].includes(canonical);
    });

  // Clic sur un groupe à l'Étape 1 : applique automatiquement le préréglage recommandé à l'Étape 2
  const handleSelectTargetGroup = (nextGroup) => {
    if (disabled || !onChange) return;
    const preset = getDefaultPrivacyForTargetGroup(nextGroup);
    onChange(preset);
  };

  // Clic manuel sur un mode de visibilité à l'Étape 2
  const handleSelectPrivacyMode = (nextMode) => {
    if (disabled || !onChange) return;
    const nextHide = nextMode === 'huis_clos'
      ? true
      : (nextMode === 'public' ? false : Boolean(hideAgendaFromNonTarget));
    const nextTarget = nextMode === 'public' && normalizedTarget === 'all' ? 'all' : normalizedTarget;
    const nextAudience = (nextTarget === 'all' && nextMode === 'public') ? 'publique' : 'ca';

    onChange({
      targetGroup: nextTarget,
      reunionPrivacyMode: nextMode,
      hideAgendaFromNonTarget: nextHide,
      audience: nextAudience,
      portee: nextAudience,
      pollRestrictionType: nextTarget === 'all' ? 'aucun' : 'tag',
      pollTarget: nextTarget === 'all' ? '' : (nextTarget === 'ca' ? 'CA' : (nextTarget === 'bureau' ? 'Bureau' : nextTarget))
    });
  };

  // Bascule de la sous-option de masquage de l'ODJ / CR en mode Transparente
  const handleToggleHideAgenda = (checked) => {
    if (disabled || !onChange) return;
    const nextAudience = (normalizedTarget === 'all' && reunionPrivacyMode === 'public') ? 'publique' : 'ca';
    onChange({
      targetGroup: normalizedTarget,
      reunionPrivacyMode,
      hideAgendaFromNonTarget: Boolean(checked),
      audience: nextAudience,
      portee: nextAudience,
      pollRestrictionType: normalizedTarget === 'all' ? 'aucun' : 'tag',
      pollTarget: normalizedTarget === 'all' ? '' : (normalizedTarget === 'ca' ? 'CA' : (normalizedTarget === 'bureau' ? 'Bureau' : normalizedTarget))
    });
  };

  const rawGroupLabel = getTargetGroupDisplayName(normalizedTarget, tagsDisponibles, false);
  const groupDisplayLabel = normalizedTarget === 'all'
    ? t('agendaUi.privacyGroupAll')
    : normalizedTarget === 'ca'
      ? t('agendaUi.privacyGroupCaShort')
      : normalizedTarget === 'bureau'
        ? t('agendaUi.privacyGroupBureauShort')
        : rawGroupLabel;

  const isCustomSelected = !['all', 'ca', 'bureau'].includes(normalizedTarget);

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden p-3 bg-cordel-bg-light/85 border-2 border-dashed border-[var(--cordel-border)] rounded-[6px_10px_5px_8px] flex flex-col gap-3 text-left select-none">
      <div className="flex items-center justify-between gap-2 border-b border-dashed border-encre-noire/15 pb-1.5 w-full min-w-0">
        <span className="text-[10.5px] font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5 min-w-0 truncate">
          <span className="shrink-0">🎯</span>
          <span className="truncate">{t('agendaUi.privacyTitle')}</span>
        </span>
        <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-white/80 border border-encre-noire/20 text-encre-noire shrink-0">
          {groupDisplayLabel}
        </span>
      </div>

      {/* Étape 1 — Groupe convoqué */}
      <div className="flex flex-col gap-1.5 w-full min-w-0">
        <label className="text-[9.5px] font-extrabold uppercase tracking-wider text-cordel-master-dark">
          {t('agendaUi.privacyStep1Label')}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 w-full min-w-0">
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleSelectTargetGroup('all')}
            className={`py-2 px-2.5 text-[10px] font-black uppercase rounded border transition-all cursor-pointer flex items-center justify-center gap-1.5 min-w-0 ${
              normalizedTarget === 'all'
                ? 'bg-[var(--color-cordel-vert)] text-white border-encre-noire shadow-[2px_2px_0px_0px_#181716]'
                : 'bg-white text-encre-noire border-encre-noire/30 hover:bg-neutral-50'
            }`}
          >
            <span className="shrink-0">👥</span>
            <span className="truncate">{t('agendaUi.privacyGroupAll')}</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => handleSelectTargetGroup('ca')}
            className={`py-2 px-2.5 text-[10px] font-black uppercase rounded border transition-all cursor-pointer flex items-center justify-center gap-1.5 min-w-0 ${
              normalizedTarget === 'ca'
                ? 'bg-[var(--color-cordel-ocre)] text-white border-encre-noire shadow-[2px_2px_0px_0px_#181716]'
                : 'bg-white text-encre-noire border-encre-noire/30 hover:bg-neutral-50'
            }`}
          >
            <span className="shrink-0">🏛️</span>
            <span className="truncate">{t('agendaUi.privacyGroupCa')}</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => handleSelectTargetGroup('bureau')}
            className={`py-2 px-2.5 text-[10px] font-black uppercase rounded border transition-all cursor-pointer flex items-center justify-center gap-1.5 min-w-0 ${
              normalizedTarget === 'bureau'
                ? 'bg-cordel-wood text-white border-encre-noire shadow-[2px_2px_0px_0px_#181716]'
                : 'bg-white text-encre-noire border-encre-noire/30 hover:bg-neutral-50'
            }`}
          >
            <span className="shrink-0">🔒</span>
            <span className="truncate">{t('agendaUi.privacyGroupBureauOnly')}</span>
          </button>
        </div>

        {customBadges.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 w-full min-w-0 mt-0.5">
            <span className="text-[9px] font-bold text-encre-noire/70 shrink-0">{t('agendaUi.privacyOtherBadge')}</span>
            <select
              value={isCustomSelected ? normalizedTarget : ''}
              disabled={disabled}
              onChange={(e) => {
                if (e.target.value) handleSelectTargetGroup(e.target.value);
              }}
              className="theme-input w-full sm:flex-1 min-w-0 max-w-full truncate text-sm px-3 py-2 bg-white"
            >
              <option value="">{t('agendaUi.privacySelectCustomBadge')}</option>
              {customBadges.map((b) => (
                <option key={b.id} value={b.id}>🏷️ {b.label}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Étape 2 — Mode de visibilité & bandeau récapitulatif */}
      <ReunionPrivacyModeOptions
        reunionPrivacyMode={reunionPrivacyMode}
        hideAgendaFromNonTarget={hideAgendaFromNonTarget}
        groupDisplayLabel={groupDisplayLabel}
        disabled={disabled}
        onSelectPrivacyMode={handleSelectPrivacyMode}
        onToggleHideAgenda={handleToggleHideAgenda}
        t={t}
      />
    </div>
  );
}

