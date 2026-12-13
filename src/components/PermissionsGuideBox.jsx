import React from 'react';
import CordelAccordion from './CordelAccordion';
import { useTranslation } from './LanguageContext';

/**
 * Guide pédagogique pliable en 3 étapes pour configurer les badges et droits d'accès du bureau.
 * Intègre un lien cliquable 1 clic vers l'onglet Badges dans l'Étape 1 (`onOpenBadges`).
 *
 * @param {Object} props
 * @param {boolean} [props.defaultOpen=false] - État d'ouverture initial
 * @param {string} [props.className] - Classes CSS additionnelles
 * @param {Function} [props.onOpenBadges] - Callback 1 clic vers l'onglet Badges (`config-badges`)
 * @param {Function} [props.onNavigateToTagManager] - Alias rétrocompatible vers l'onglet Badges
 */
export default function PermissionsGuideBox({
  defaultOpen = false,
  className = '',
  onOpenBadges,
  onNavigateToTagManager
}) {
  const { t } = useTranslation();
  const handleOpenBadges = onOpenBadges || onNavigateToTagManager;

  return (
    <CordelAccordion
      title={t('guidePermissions.title')}
      subtitle={t('guidePermissions.subtitle')}
      icon="💡"
      defaultOpen={defaultOpen}
      className={`mb-4 border-amber-500/50 bg-amber-50/60 dark:bg-amber-950/20 text-left ${className}`}
    >
      <div className="flex flex-col gap-3.5 text-xs text-[var(--encre-noire)] leading-relaxed py-1">
        <p className="font-semibold opacity-90">
          {t('guidePermissions.intro')}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-1">
          {/* Step 1 */}
          <div className="p-3 bg-[var(--cordel-card-bg)] border border-[var(--cordel-border)] rounded-[8px] flex flex-col gap-1.5 shadow-xs">
            <div className="font-extrabold text-[var(--cordel-wood)] text-xs flex items-center gap-1.5">
              <span>1️⃣</span>
              <span>{t('guidePermissions.step1Title')}</span>
            </div>
            <p className="text-[11px] opacity-85">
              {t('guidePermissions.step1Desc')}
            </p>
            {handleOpenBadges && (
              <button
                type="button"
                onClick={handleOpenBadges}
                className="mt-auto text-[10px] font-extrabold text-[var(--cordel-wood)] hover:underline text-left pt-1 cursor-pointer flex items-center gap-1"
              >
                {t('guidePermissions.step1Link')}
              </button>
            )}
          </div>

          {/* Step 2 */}
          <div className="p-3 bg-[var(--cordel-card-bg)] border border-[var(--cordel-border)] rounded-[8px] flex flex-col gap-1.5 shadow-xs">
            <div className="font-extrabold text-[var(--cordel-wood)] text-xs flex items-center gap-1.5">
              <span>2️⃣</span>
              <span>{t('guidePermissions.step2Title')}</span>
            </div>
            <p className="text-[11px] opacity-85">
              {t('guidePermissions.step2Desc')}
            </p>
          </div>

          {/* Step 3 */}
          <div className="p-3 bg-[var(--cordel-card-bg)] border border-[var(--cordel-border)] rounded-[8px] flex flex-col gap-1.5 shadow-xs">
            <div className="font-extrabold text-[var(--cordel-wood)] text-xs flex items-center gap-1.5">
              <span>3️⃣</span>
              <span>{t('guidePermissions.step3Title')}</span>
            </div>
            <p className="text-[11px] opacity-85">
              {t('guidePermissions.step3Desc')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 p-2 bg-amber-100/50 dark:bg-amber-900/20 border border-dashed border-amber-600/30 rounded text-[11px] font-medium opacity-90">
          <span>ℹ️</span>
          <span>
            <strong>{t('settings.security.permissionsGuideBox.note')}</strong> {t('guidePermissions.note')}
          </span>
        </div>
      </div>
    </CordelAccordion>
  );
}
