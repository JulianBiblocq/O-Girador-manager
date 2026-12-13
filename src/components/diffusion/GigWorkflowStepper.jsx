import React from 'react';
import { getGigWorkflowStepIndex } from '../../utils/diffusionUtils';
import { useTranslation } from '../LanguageContext';

/**
 * Barre de progression visuelle des 5 étapes du workflow Diffusion.
 * Utilise l'indice canonique unique `getGigWorkflowStepIndex` (aucune étape précédente décochée).
 */
export default function GigWorkflowStepper({ status }) {
  const { t } = useTranslation();
  const stepIndex = getGigWorkflowStepIndex(status);

  const steps = [
    { key: 'quote', done: stepIndex >= 1, activeClass: 'bg-orange-100 border-orange-400 text-orange-950' },
    { key: 'option', done: stepIndex >= 2, activeClass: 'bg-amber-100 border-amber-400 text-amber-950' },
    { key: 'contract', done: stepIndex >= 3, activeClass: 'bg-purple-100 border-purple-400 text-purple-950' },
    { key: 'invoice', done: stepIndex >= 4, activeClass: 'bg-blue-100 border-blue-400 text-blue-950' },
    { key: 'paid', done: stepIndex >= 5, activeClass: 'bg-green-600 border-green-700 text-white' }
  ];

  return (
    <div className="w-full bg-stone-50 p-3 rounded-lg border border-stone-200 flex flex-col gap-2">
      <span className="text-[9px] font-extrabold uppercase tracking-widest text-cordel-wood">
        {t('diffusion.stepper.title')}
      </span>
      <div className="grid grid-cols-5 gap-1 text-center">
        {steps.map((step) => (
          <div
            key={step.key}
            className={`flex flex-col items-center gap-0.5 p-1.5 rounded border text-[9px] font-extrabold ${
              step.done ? step.activeClass : 'bg-cordel-card-bg border-stone-300 text-stone-400'
            }`}
          >
            <span>{t(`diffusion.stepper.${step.key}`)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
