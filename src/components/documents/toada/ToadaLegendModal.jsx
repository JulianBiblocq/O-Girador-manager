import React from 'react';
import { useTranslation } from '../../LanguageContext';

/**
 * Modale de légende bilingue FR | PT-BR de la Grammaire Vocale v2 (`grammarVersion: 2`).
 * Présente les 5 symboles canoniques (`0`/`𝄽`, `_`, `-`/`<u>`, `'`, `/`), les rôles et la métrique.
 */
export default function ToadaLegendModal({ isOpen, onClose }) {
  const { t } = useTranslation();
  if (!isOpen) return null;

  const rules = [
    { id: 'role', badge: t('toada.legendV2.roleBadge'), desc: t('toada.legendV2.roleDesc'), color: 'bg-stone-800 text-white' },
    { id: 'rest', badge: t('toada.legendV2.restBadge'), desc: t('toada.legendV2.restDesc'), color: 'bg-[#8b2a1a] text-white font-mono' },
    { id: 'hold', badge: t('toada.legendV2.holdBadge'), desc: t('toada.legendV2.holdDesc'), color: 'bg-stone-300 text-stone-900 border border-stone-400 font-mono' },
    { id: 'syllable', badge: t('toada.legendV2.syllableBadge'), desc: t('toada.legendV2.syllableDesc'), color: 'bg-[#2d6a4f] text-white font-mono' },
    { id: 'elision', badge: t('toada.legendV2.elisionBadge'), desc: t('toada.legendV2.elisionDesc'), color: 'bg-amber-700 text-white font-mono' },
    { id: 'tie', badge: t('toada.legendV2.tieBadge'), desc: t('toada.legendV2.tieDesc'), color: 'bg-slate-700 text-white font-mono' },
    { id: 'beats', badge: t('toada.legendV2.beatsBadge'), desc: t('toada.legendV2.beatsDesc'), color: 'bg-[#b91c1c] text-white' }
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-[#fdfbf7] dark:bg-stone-900 rounded-lg shadow-2xl border border-cordel-master-dark/30 max-w-xl w-full p-5 flex flex-col gap-4 text-left max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-cordel-master-dark/20 pb-2.5 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl shrink-0">📜</span>
            <h3 className="text-xs font-black uppercase tracking-wider text-cordel-wood truncate">
              {t('toada.legendTitle')}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 py-1 rounded text-[10px] font-black uppercase bg-cordel-wood text-white hover:bg-cordel-master-dark shadow-xs cursor-pointer"
            >
              🖨️ {t('toada.printLegendBtn')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-stone-400 hover:text-stone-700 text-sm font-bold cursor-pointer px-1"
              aria-label={t('common.close')}
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {rules.map((r) => (
            <div
              key={r.id}
              className="flex items-start gap-2.5 p-2.5 rounded bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shadow-2xs"
            >
              <span className={`text-[10px] font-black px-2 py-0.5 rounded shrink-0 whitespace-nowrap ${r.color}`}>
                {r.badge}
              </span>
              <p className="text-[11px] text-stone-700 dark:text-stone-300 leading-snug">
                {r.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-cordel-master-dark/15 text-[10px] text-stone-500 italic">
          <span>{t('studioVaralUi.ecosystemFooterTagline')}</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded text-[10px] font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-300 cursor-pointer shrink-0 not-italic"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
