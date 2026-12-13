import React from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS } from './diffusionUiTokens';

/**
 * Tableau réutilisable d'édition des lignes tarifaires (Devis & Factures Diffusion).
 * Le symbole monétaire provient de la devise de l'association (`currencySymbol`).
 */
export default function BillingLinesEditor({
  lignes = [],
  onLineChange,
  onAddLine,
  onRemoveLine,
  showTemplates = false,
  currencySymbol = '€'
}) {
  const { t } = useTranslation();
  const linkClass = 'text-[10px] font-bold text-[var(--color-cordel-ocre)] hover:underline cursor-pointer';

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-700">
          {t('diffusion.billing.linesTitle')}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {showTemplates && (
            <>
              <button type="button" onClick={() => onAddLine('km')} className={linkClass}>{t('diffusion.billing.addTravel')}</button>
              <button type="button" onClick={() => onAddLine('repas')} className={linkClass}>{t('diffusion.billing.addMeals')}</button>
              <button type="button" onClick={() => onAddLine('hebergement')} className={linkClass}>{t('diffusion.billing.addLodging')}</button>
            </>
          )}
          <button type="button" onClick={() => onAddLine()} className="text-[10px] font-extrabold text-[var(--color-cordel-vert)] hover:underline underline cursor-pointer">
            {t('diffusion.billing.addLine')}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1 border border-stone-200 rounded overflow-hidden">
        <div className="grid grid-cols-12 gap-1 bg-stone-100 p-2 text-[9px] font-extrabold uppercase text-stone-600 border-b">
          <div className="col-span-6">{t('diffusion.billing.colDescription')}</div>
          <div className="col-span-2 text-center">{t('diffusion.billing.colQty')}</div>
          <div className="col-span-3 text-right">{t('diffusion.billing.colUnitPrice', { symbol: currencySymbol })}</div>
          <div className="col-span-1" />
        </div>

        {lignes.map((line) => (
          <div key={line.id} className="grid grid-cols-12 gap-1 p-1.5 text-xs border-b last:border-0 bg-cordel-card-bg items-center">
            <input
              type="text"
              value={line.description}
              onChange={(e) => onLineChange(line.id, 'description', e.target.value)}
              placeholder={t('diffusion.billing.linePlaceholder')}
              className={`col-span-6 ${DIFFUSION_INPUT_CLASS} font-semibold`}
            />
            <input
              type="number"
              min="1"
              value={line.quantite}
              onChange={(e) => onLineChange(line.id, 'quantite', e.target.value)}
              className={`col-span-2 ${DIFFUSION_INPUT_CLASS} text-center font-bold`}
            />
            <input
              type="number"
              step="0.01"
              value={line.prixUnitaire}
              onChange={(e) => onLineChange(line.id, 'prixUnitaire', e.target.value)}
              className={`col-span-3 ${DIFFUSION_INPUT_CLASS} text-right font-mono font-bold`}
            />
            <button
              type="button"
              onClick={() => onRemoveLine(line.id)}
              disabled={lignes.length <= 1}
              className="col-span-1 text-center text-[var(--color-cordel-rouge)] hover:opacity-80 disabled:opacity-30 font-bold cursor-pointer"
              title={t('diffusion.billing.removeLine')}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
