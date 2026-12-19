import React from 'react';
import { useTranslation } from '../LanguageContext';
import { resolveLocalizedGuideText } from '../../config/poleGuides';
import SetupGuideAccordionList from './SetupGuideAccordionList';

/**
 * Contenu détaillé d'un sous-onglet du Guide de mise en route :
 * résumé, cartes explicatives, tiroirs pas-à-pas, liste de contrôle interactive
 * et barre d'actions directes filtrées selon les droits effectifs.
 */
export default function SetupGuideTabPanel({
  tab,
  isPt = false,
  checkedIds = [],
  onToggleCheck,
  saving = false,
  simulationNotice = false,
  visibleActions = [],
  canAccessDestination = null,
  onTriggerAction
}) {
  const { t } = useTranslation();

  if (!tab) return null;

  return (
    <div className="space-y-4">
      {/* En-tête d'objectif du sous-onglet */}
      <div className="p-3.5 bg-cordel-bg-light border-2 border-encre-noire/70 rounded-[6px_10px_7px_9px]">
        <h3 className="text-sm sm:text-base font-black uppercase tracking-wide text-cordel-wood flex items-center gap-2">
          <span>{tab.icon}</span>
          <span>{resolveLocalizedGuideText(tab.title, isPt)}</span>
        </h3>
        <p className="text-xs sm:text-sm text-encre-noire/85 font-medium leading-relaxed mt-1.5">
          {resolveLocalizedGuideText(tab.intro, isPt)}
        </p>
      </div>

      {/* Cartes explicatives */}
      {Array.isArray(tab.cards) && tab.cards.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {tab.cards.map((card, index) => {
            const isFullWidth = tab.cards.length % 2 === 1 && index === tab.cards.length - 1;
            return (
              <div
                key={card.id}
                className={`p-3.5 bg-cordel-bg-light border-2 border-encre-noire/80 rounded-[6px_9px_7px_8px] shadow-[2px_2px_0px_0px_var(--color-encre-noire)] space-y-1.5 ${
                  isFullWidth ? 'md:col-span-2' : ''
                }`}
              >
                <h4 className="text-xs font-black uppercase tracking-wide text-cordel-wood flex items-center gap-1.5">
                  <span className="text-base shrink-0">{card.icon}</span>
                  <span>{resolveLocalizedGuideText(card.title, isPt)}</span>
                </h4>
                <p className="text-xs text-encre-noire/85 leading-relaxed font-medium">
                  {resolveLocalizedGuideText(card.body, isPt)}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Tiroirs accordéons pas-à-pas (frise 4 étapes, Cloud/Vidéo, E-mails/Brevo) */}
      <SetupGuideAccordionList
        key={tab.id}
        groups={tab.accordionGroups}
        isPt={isPt}
        canAccessDestination={canAccessDestination}
        onTriggerAction={onTriggerAction}
      />

      {/* Encart Liste de contrôle interactive partagée par le Bureau */}
      <div className="p-3.5 bg-cordel-bg/85 border-2 border-encre-noire rounded-[6px_10px_7px_9px] space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="text-xs font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            <span>✅</span>
            <span>{t('setupGuide.checklistTitle')}</span>
          </h4>
          <span className="text-[10px] font-bold text-encre-noire/70">
            {saving ? t('setupGuide.savingLabel') : t('setupGuide.sharedBureauHint')}
          </span>
        </div>

        {simulationNotice && (
          <div className="px-2.5 py-1.5 rounded border border-encre-noire/40 bg-cordel-bg-light text-[11px] font-bold text-cordel-wood">
            👁️ {t('setupGuide.simulationReadOnlyNotice')}
          </div>
        )}

        <div className="space-y-2">
          {(tab.checklist || []).map((item) => {
            const isChecked = checkedIds.includes(item.id);
            return (
              <label
                key={item.id}
                className={`flex items-start gap-2.5 p-2.5 rounded-[5px_7px_5px_6px] border-2 cursor-pointer transition-colors ${
                  isChecked
                    ? 'bg-cordel-bg-light border-[var(--color-cordel-vert)]'
                    : 'bg-cordel-bg-light border-encre-noire/40 hover:border-encre-noire'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleCheck(item.id)}
                  className="mt-0.5 w-4 h-4 accent-[var(--color-cordel-vert)] cursor-pointer shrink-0"
                />
                <span
                  className={`text-xs font-bold leading-snug ${
                    isChecked ? 'line-through text-encre-noire/65' : 'text-encre-noire'
                  }`}
                >
                  {resolveLocalizedGuideText(item.label, isPt)}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Barre d'accès directs aux écrans concernés */}
      {visibleActions.length > 0 && (
        <div className="p-3.5 bg-cordel-bg-light border-2 border-dashed border-encre-noire/50 rounded-[6px_9px_7px_8px] space-y-2">
          <h4 className="text-[11px] font-black uppercase tracking-wider text-cordel-wood">
            🎯 {t('setupGuide.directActionsTitle')}
          </h4>
          <div className="flex flex-wrap gap-2">
            {visibleActions.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => onTriggerAction(action)}
                className="px-3 py-1.5 text-[11px] font-black rounded-[5px_7px_5px_6px] border-2 border-encre-noire theme-bg-ocre text-encre-noire hover:brightness-105 shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer transition-all"
              >
                {action.icon} {resolveLocalizedGuideText(action.label, isPt)}
                {action.type === 'navigate-tab' || action.type === 'navigate-view' ? ' →' : ''}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
