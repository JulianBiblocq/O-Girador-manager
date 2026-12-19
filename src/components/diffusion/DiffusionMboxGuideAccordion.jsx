import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';

const GUIDE_SECTIONS = [
  { key: 'gmail', icon: '📧' },
  { key: 'imap', icon: '🦊' },
  { key: 'appleOutlook', icon: '💻' },
  { key: 'workflow', icon: '🔎' }
];

/**
 * Accordéon pas-à-pas intégré dans la modale d'import `.mbox` :
 * de l'export depuis la messagerie jusqu'à la vérification des fiches `⚠️ À vérifier`.
 */
export default function DiffusionMboxGuideAccordion({ defaultOpen = false }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="rounded-lg border-2 border-stone-300 bg-cordel-card-bg overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-stone-50 cursor-pointer"
      >
        <span className="text-xs font-extrabold text-[var(--encre-noire)]">
          📖 {t('diffusion.crm.mboxGuide.title')}
        </span>
        <span className="text-xs font-black text-stone-500 shrink-0">
          {isOpen ? '▾' : '▸'}
        </span>
      </button>

      {isOpen && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-dashed border-stone-200 space-y-2.5 text-left">
          <p className="text-[11px] font-semibold text-stone-700 leading-relaxed">
            {t('diffusion.crm.mboxGuide.intro')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {GUIDE_SECTIONS.map(({ key, icon }) => (
              <div
                key={key}
                className="p-2.5 rounded border border-stone-200 bg-stone-50 space-y-1"
              >
                <div className="text-[11px] font-extrabold text-cordel-wood flex items-center gap-1.5">
                  <span>{icon}</span>
                  <span>{t(`diffusion.crm.mboxGuide.${key}Title`)}</span>
                </div>
                <p className="text-[11px] text-stone-700 leading-relaxed">
                  {t(`diffusion.crm.mboxGuide.${key}Body`)}
                </p>
              </div>
            ))}
          </div>
          <p className="text-[10px] font-bold text-[var(--color-cordel-vert)] bg-emerald-50/70 border border-emerald-200 rounded px-2.5 py-1.5">
            🔒 {t('diffusion.crm.mboxGuide.privacyNote')}
          </p>
        </div>
      )}
    </div>
  );
}
