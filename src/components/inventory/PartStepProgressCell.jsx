import React from 'react';
import { useTranslation } from '../LanguageContext';
import { getStepSignal, getStepProgressRatio } from '../../utils/workshopProjectionUtils';

/**
 * Cellule d'avancement des étapes de fabrication d'une pièce détachée dans le tableau d'atelier.
 * Extrait d'`InventoryPartsView.jsx` pour respecter la loi anti-monolithe.
 */
export default function PartStepProgressCell({ part, modelPart }) {
  const { t } = useTranslation();
  const totalEtapes = modelPart?.chapitres?.length || 0;
  const currentStep = part.currentStepIndex || 0;
  const statutEtape = part.statutEtape || 'en_cours';
  const isTerminee = statutEtape === 'terminee';
  const isWaiting = statutEtape === 'en_attente_controle';

  if (totalEtapes === 0) {
    return (
      <span className="text-[9px] text-stone-400 italic">
        {part.modelId ? t('lutherieUi.noStepDefined') : '—'}
      </span>
    );
  }

  if (isTerminee) {
    return (
      <div className="flex flex-col gap-1">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-[var(--color-cordel-vert)]/15 text-[var(--color-cordel-vert)] border border-[var(--color-cordel-vert)]/40">
          <span>✅</span> {t('lutherie.completedEtapesRatio', { count: totalEtapes, total: totalEtapes })}
        </span>
        <div className="flex items-center gap-0.5">
          {Array.from({ length: totalEtapes }, (_, idx) => (
            <span
              key={idx}
              className="w-3.5 h-3.5 rounded-full flex items-center justify-center text-[7px] font-black bg-emerald-700 text-white border border-emerald-800"
              title={t('lutherieUi.stepValidatedTooltip', { step: idx + 1 })}
            >
              ✓
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border ${
        isWaiting
          ? 'bg-amber-100 text-amber-800 border-amber-400 animate-pulse'
          : 'bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border-[var(--color-cordel-ocre)]/40'
      }`}>
        <span>{isWaiting ? '⏳' : '🛠️'}</span>
        <span>
          {t('lutherie.stepLabelWithIndex', { step: Math.min(currentStep + 1, totalEtapes) })} / {totalEtapes} • {getStepProgressRatio(totalEtapes, currentStep, statutEtape, t)}
        </span>
      </span>
      <div className="flex items-center gap-0.5">
        {Array.from({ length: totalEtapes }, (_, idx) => {
          const sig = getStepSignal(idx, currentStep, statutEtape, t);
          return (
            <span
              key={idx}
              className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[7px] font-black border ${sig.colorClass}`}
              title={t('lutherieUi.stepStatusTooltip', { step: idx + 1, status: sig.label })}
            >
              {sig.icon}
            </span>
          );
        })}
      </div>
      {modelPart?.chapitres?.[currentStep]?.titre && (
        <span className="text-[8px] text-stone-500 font-semibold truncate max-w-[130px]" title={modelPart.chapitres[currentStep].titre}>
          {modelPart.chapitres[currentStep].titre}
        </span>
      )}
    </div>
  );
}
