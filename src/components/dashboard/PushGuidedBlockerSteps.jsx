/**
 * Sous-composant d'étapes visuelles guidées affiché directement dans `PushActivationModal`
 * lorsque l'appareil présente un blocage environnemental (WhatsApp, iOS hors écran d'accueil, ou permission refusée).
 */

import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';

export default function PushGuidedBlockerSteps({ env }) {
  const { t } = useTranslation();
  const [copiedUrl, setCopiedUrl] = useState(false);

  const handleCopySetupLink = async () => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('setup-push', '1');
      await navigator.clipboard.writeText(url.toString());
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch { /* Ignorer */ }
  };

  if (env?.isInAppBrowser) {
    return (
      <div className="space-y-2.5 text-left">
        <div className="p-2.5 bg-[var(--color-cordel-ocre,#c05621)]/15 border border-[var(--color-cordel-ocre,#c05621)] rounded-[var(--theme-border-radius,6px)] text-xs font-bold">
          {t('lot9Ui.pushStepsInAppIntro')}
        </div>
        <div className="p-3 bg-[var(--cordel-bg,#f4ecd8)] border border-[var(--theme-border-color,#181716)]/25 rounded-[var(--theme-border-radius,6px)] space-y-1.5 text-xs">
          <p className="font-black uppercase text-[11px] text-[var(--color-cordel-rouge,#8b2a1a)]">
            {t('lot9Ui.pushStepsInAppS1Title')}
          </p>
          <p className="font-medium">{t('lot9Ui.pushStepsInAppS1Desc')}</p>
        </div>
        <div className="p-3 bg-[var(--cordel-bg,#f4ecd8)] border border-[var(--theme-border-color,#181716)]/25 rounded-[var(--theme-border-radius,6px)] space-y-1.5 text-xs">
          <p className="font-black uppercase text-[11px] text-[var(--color-cordel-rouge,#8b2a1a)]">
            {t('lot9Ui.pushStepsInAppS2Title')}
          </p>
          <p className="font-medium">{t('lot9Ui.pushStepsInAppS2Desc')}</p>
        </div>
        <button
          type="button"
          onClick={handleCopySetupLink}
          className="w-full py-2 px-3 text-[11px] font-black uppercase bg-[var(--cordel-paper,#fffdf8)] border border-[var(--theme-border-color,#181716)] rounded-[var(--theme-border-radius,6px)] cursor-pointer"
        >
          {copiedUrl ? t('lot9Ui.pushStepsCopySuccess') : t('lot9Ui.pushStepsCopyBtn')}
        </button>
      </div>
    );
  }

  if (env?.isIosNotStandalone) {
    return (
      <div className="space-y-2.5 text-left">
        <div className="p-2.5 bg-[var(--color-cordel-ocre,#c05621)]/15 border border-[var(--color-cordel-ocre,#c05621)] rounded-[var(--theme-border-radius,6px)] text-xs font-bold">
          {t('lot9Ui.pushStepsIosIntro')}
        </div>
        <div className="p-3 bg-[var(--cordel-bg,#f4ecd8)] border border-[var(--theme-border-color,#181716)]/25 rounded-[var(--theme-border-radius,6px)] space-y-1.5 text-xs">
          <p className="font-black uppercase text-[11px] text-[var(--color-cordel-rouge,#8b2a1a)]">
            {t('lot9Ui.pushStepsIosS1Title')}
          </p>
          <p className="font-medium">{t('lot9Ui.pushStepsIosS1Desc')}</p>
        </div>
        <div className="p-3 bg-[var(--cordel-bg,#f4ecd8)] border border-[var(--theme-border-color,#181716)]/25 rounded-[var(--theme-border-radius,6px)] space-y-1.5 text-xs">
          <p className="font-black uppercase text-[11px] text-[var(--color-cordel-rouge,#8b2a1a)]">
            {t('lot9Ui.pushStepsIosS2Title')}
          </p>
          <p className="font-medium">{t('lot9Ui.pushStepsIosS2Desc')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 text-left">
      <div className="p-2.5 bg-[var(--color-cordel-rouge,#8b2a1a)]/15 border border-[var(--color-cordel-rouge,#8b2a1a)] rounded-[var(--theme-border-radius,6px)] text-xs font-bold">
        {t('lot9Ui.pushStepsDeniedIntro')}
      </div>
      <div className="p-3 bg-[var(--cordel-bg,#f4ecd8)] border border-[var(--theme-border-color,#181716)]/25 rounded-[var(--theme-border-radius,6px)] space-y-1.5 text-xs">
        <p className="font-black uppercase text-[11px] text-[var(--color-cordel-rouge,#8b2a1a)]">
          {t('lot9Ui.pushStepsDeniedTitle')}
        </p>
        <p className="font-medium">
          {t('lot9Ui.pushStepsDeniedS1')}<br />
          {t('lot9Ui.pushStepsDeniedS2')}
        </p>
      </div>
    </div>
  );
}

