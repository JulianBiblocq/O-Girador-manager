import React, { useState, useEffect } from 'react';
import { useTranslation } from '../LanguageContext';
import { XiloClose } from '../XiloIcons';
import CordelButton from '../CordelButton';
import { getStepSignal, getStepProgressRatio } from '../../utils/workshopProjectionUtils';
import AutoEvalQuiz from '../pedagogy/AutoEvalQuiz';
import PartHistoryLogs from './PartHistoryLogs';

export default function PartWorkflowModal({
  isOpen,
  onClose,
  slot,
  invPart,
  project,
  model = null,
  profileData = null,
  onUpdateSlotWorkflow,
  updatePartWorkflow,
  isValidator,
  validatorName,
  onFeedback
}) {
  const { t } = useTranslation();
  const [retoucheNote, setRetoucheNote] = useState('');
  const [showRetoucheInput, setShowRetoucheInput] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [autoCloseTimer, setAutoCloseTimer] = useState(null);
  const [showStepQuiz, setShowStepQuiz] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFeedback(null);
      setShowRetoucheInput(false);
      setRetoucheNote('');
      setShowStepQuiz(false);
      if (autoCloseTimer) {
        clearTimeout(autoCloseTimer);
        setAutoCloseTimer(null);
      }
    }
  }, [isOpen, invPart?.id, slot?.slotId]);

  if (!isOpen || !slot || !invPart) return null;

  const handleClose = () => {
    if (autoCloseTimer) {
      clearTimeout(autoCloseTimer);
      setAutoCloseTimer(null);
    }
    setFeedback(null);
    onClose();
  };

  const slotWf = project?.slotsWorkflow?.[slot.slotId] || {};
  const totalSteps = slot.chapitres?.length || 0;
  const currentStep = slotWf.currentStepIndex !== undefined ? slotWf.currentStepIndex : (invPart.currentStepIndex || 0);
  const statutEtape = slotWf.statutEtape || invPart.statutEtape || 'en_cours';
  
  const isCompleted = statutEtape === 'terminee' || totalSteps === 0;
  const stepData = slot.chapitres?.[currentStep];

  const handleSoumettre = async () => {
    setLoading(true);
    try {
      if (onUpdateSlotWorkflow) {
        await onUpdateSlotWorkflow(slot.slotId, { statutEtape: 'en_attente_controle' }, false);
      } else if (invPart?.id && updatePartWorkflow) {
        await updatePartWorkflow(invPart.id, { statutEtape: 'en_attente_controle' }, { projectId: project?.id, slotId: slot?.slotId });
      }

      const fb = {
        type: 'submitted',
        title: t('lutherieUi.feedbackStepSubmittedTitle'),
        message: t('lutherieUi.feedbackStepSubmittedMsg')
      };
      setFeedback(fb);
      onFeedback?.(fb);
      const timer = setTimeout(() => {
        handleClose();
      }, 1400);
      setAutoCloseTimer(timer);
    } catch (err) {
      console.error("Erreur soumission étape :", err);
    } finally {
      setLoading(false);
    }
  };

  const handleValider = async () => {
    setLoading(true);
    try {
      const newStep = currentStep + 1;
      const isNowFinished = newStep >= totalSteps;
      
      const updates = { 
        currentStepIndex: newStep,
        statutEtape: isNowFinished ? 'terminee' : 'en_cours',
        historiqueControles: [
          ...(slotWf.historiqueControles || invPart.historiqueControles || []),
          { date: new Date().toISOString(), action: 'Validation', etape: currentStep, validateur: validatorName || 'Maître d\'atelier' }
        ]
      };

      if (onUpdateSlotWorkflow) {
        await onUpdateSlotWorkflow(slot.slotId, updates, isNowFinished);
      } else if (invPart?.id && updatePartWorkflow) {
        await updatePartWorkflow(invPart.id, updates);
      }

      const fb = {
        type: 'validated',
        title: isNowFinished ? t('lutherieUi.feedbackPhaseFinishedTitle') : t('lutherieUi.feedbackStepValidatedTitle', { step: currentStep + 1 }),
        message: isNowFinished
          ? t('lutherieUi.feedbackPhaseFinishedMsg')
          : t('lutherieUi.feedbackStepValidatedMsg', { step: currentStep + 1 })
      };
      setFeedback(fb);
      onFeedback?.(fb);
      const timer = setTimeout(() => {
        handleClose();
      }, 1400);
      setAutoCloseTimer(timer);
    } catch (err) {
      console.error("Erreur validation étape :", err);
    } finally {
      setLoading(false);
    }
  };

  const handleRetouche = async () => {
    if (!retoucheNote.trim()) return;
    setLoading(true);
    try {
      const updates = {
        statutEtape: 'en_cours',
        notesAtelier: ((slotWf.notesAtelier || invPart.notesAtelier) ? (slotWf.notesAtelier || invPart.notesAtelier) + '\n' : '') + `[Retouche Étape ${currentStep + 1}] : ${retoucheNote}`,
        historiqueControles: [
          ...(slotWf.historiqueControles || invPart.historiqueControles || []),
          { date: new Date().toISOString(), action: 'Retouche demandée', etape: currentStep, note: retoucheNote, validateur: validatorName || 'Maître d\'atelier' }
        ]
      };

      if (onUpdateSlotWorkflow) {
        await onUpdateSlotWorkflow(slot.slotId, updates, false);
      } else if (invPart?.id && updatePartWorkflow) {
        await updatePartWorkflow(invPart.id, updates);
      }

      setRetoucheNote('');
      setShowRetoucheInput(false);

      const fb = {
        type: 'retouche',
        title: t('lutherieUi.feedbackReworkSentTitle'),
        message: t('lutherieUi.feedbackReworkSentMsg')
      };
      setFeedback(fb);
      onFeedback?.(fb);
      const timer = setTimeout(() => {
        handleClose();
      }, 1400);
      setAutoCloseTimer(timer);
    } catch (err) {
      console.error("Erreur retouche étape :", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="relative bg-[#faf8f5] w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg shadow-2xl border-[3px] border-encre-noire/80 mt-2 sm:mt-0">
        <button 
          type="button"
          onClick={handleClose} 
          className="absolute top-2 right-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-encre-noire hover:text-cordel-rouge hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer select-none touch-manipulation z-10"
          title={t('common.close')}
          aria-label={t('common.close')}
        >
          <XiloClose size={22} />
        </button>

        <div className="p-6">
          <div className="mb-4 pb-4 border-b-2 border-dashed border-encre-noire/20">
            <h2 className="text-xl font-black text-cordel-wood uppercase tracking-wider pr-12 break-words">{slot.slotLabel}</h2>
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              <span className="text-xs font-bold text-stone-500 bg-stone-200 px-2 py-1 rounded">
                {t('lutherie.assignedPartPrefix', { nom: invPart.nom })}
              </span>
              {totalSteps > 0 && !isCompleted && (
                <span className="text-xs font-bold text-white bg-cordel-wood px-2 py-1 rounded shadow">
                  {t('lutherie.stepProgressBadge', { current: Math.min(currentStep + 1, totalSteps), total: totalSteps, ratio: getStepProgressRatio(totalSteps, currentStep, statutEtape, t) })}
                </span>
              )}
              {isCompleted && (
                <span className="text-xs font-bold text-white bg-cordel-vert px-2 py-1 rounded shadow">
                  {t('lutherie.stepCompletedBadge', { total: totalSteps })}
                </span>
              )}
            </div>

            {/* Rangée de pastilles numérotées des étapes */}
            {totalSteps > 0 && (
              <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                {slot.chapitres?.map((chap, stepIdx) => {
                  const signal = getStepSignal(stepIdx, currentStep, statutEtape, t);
                  return (
                    <div
                      key={stepIdx}
                      title={t('lutherieUi.stepTooltipWithStatus', { step: stepIdx + 1, title: chap.titre || '', status: signal.label })}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black border shadow-xs select-none transition-all ${signal.colorClass}`}
                    >
                      <span>{signal.icon}</span>
                      <span>{t('lutherie.stepLabelWithIndex', { step: stepIdx + 1 })}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {!isCompleted && stepData ? (
            <div className="flex flex-col gap-4">
              <div className="bg-white p-4 border border-encre-noire/10 rounded">
                <div className="flex justify-between items-start gap-2 mb-2">
                  <h3 className="text-md font-bold text-encre-noire">{stepData.titre || t('lutherieUi.untitledStep')}</h3>
                  <button
                    type="button"
                    onClick={() => setShowStepQuiz(true)}
                    className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded bg-cordel-wood/10 text-cordel-wood border border-cordel-wood/30 hover:bg-cordel-wood hover:text-white transition-all cursor-pointer flex items-center gap-1 shrink-0 active:scale-95 shadow-xs"
                    title={t('lutherie.titleTestKnowledgeStep')}
                  >
                    <span>🎯</span>
                    <span>{t('lutherie.stepQuizBtnText')}</span>
                  </button>
                </div>

                {stepData.photoUrl && (
                  <div className="w-full mb-3 overflow-hidden rounded border border-encre-noire/20 bg-stone-100 flex items-center justify-center">
                    <img 
                      src={stepData.photoUrl} 
                      alt={stepData.titre || t('lutherieUi.stepIllustrationAlt')} 
                      className="w-full max-h-56 object-contain"
                    />
                  </div>
                )}

                {stepData.texte && <p className="text-sm text-stone-700 whitespace-pre-wrap">{stepData.texte}</p>}
                
                {(stepData.outils?.length > 0 || stepData.materiaux?.length > 0) && (
                  <div className="mt-4 pt-4 border-t border-dashed border-encre-noire/10 flex flex-col gap-2">
                    {stepData.outils?.length > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-bold text-stone-500">{t('lutherie.toolsHeaderLabel')}</span>
                        {stepData.outils.map(o => <span key={o} className="text-[10px] bg-cordel-wood/10 text-cordel-wood px-2 rounded">{o}</span>)}
                      </div>
                    )}
                    {stepData.materiaux?.length > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-bold text-stone-500">{t('lutherie.materialsHeaderLabel')}</span>
                        {stepData.materiaux.map(m => <span key={m} className="text-[10px] bg-cordel-wood/10 text-cordel-wood px-2 rounded">{m}</span>)}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {invPart.notesAtelier && (
                <div className="bg-cordel-ocre/10 p-3 rounded border border-cordel-ocre/30">
                  <span className="text-[10px] uppercase font-bold text-cordel-ocre block mb-1">{t('lutherie.workshopRemarksHeader')}</span>
                  <p className="text-xs text-stone-700 whitespace-pre-wrap">{invPart.notesAtelier}</p>
                </div>
              )}

              {/* SECTION WORKFLOW OU RETOUR DE VALIDATION */}
              <div className="mt-4 pt-4 border-t-2 border-encre-noire/10 flex flex-col gap-3">
                {feedback ? (
                  <div className={`p-5 rounded-lg border-2 text-center flex flex-col items-center gap-2 animate-fade-in shadow-inner ${
                    feedback.type === 'submitted'
                      ? 'bg-[var(--color-cordel-vert)]/10 border-[var(--color-cordel-vert)] text-[var(--color-cordel-vert)]'
                      : feedback.type === 'validated'
                      ? 'bg-[var(--color-cordel-vert)]/10 border-[var(--color-cordel-vert)] text-[var(--color-cordel-vert)]'
                      : 'bg-cordel-ocre/10 border-cordel-ocre text-cordel-ocre'
                  }`}>
                    <span className="text-4xl animate-bounce">
                      {feedback.type === 'submitted' ? '📨' : feedback.type === 'validated' ? '🎉' : '🔄'}
                    </span>
                    <h4 className="text-base font-black uppercase tracking-wider">
                      {feedback.title}
                    </h4>
                    <p className="text-xs text-stone-700 font-bold max-w-sm">
                      {feedback.message}
                    </p>
                    <CordelButton 
                      variant={feedback.type === 'retouche' ? 'ocre' : 'vert'} 
                      onClick={handleClose} 
                      className="text-xs py-1.5 px-5 mt-2 font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_#181716]"
                    >
                      {t('lutherie.btnCloseNow')}
                    </CordelButton>
                  </div>
                ) : (
                  <>
                    {statutEtape === 'en_cours' && (
                      <CordelButton 
                        variant="default" 
                        onClick={handleSoumettre} 
                        disabled={loading}
                        className="w-full justify-center text-sm py-3 font-black"
                      >
                        {loading ? t('lutherieUi.submittingStep') : t('lutherieUi.btnSubmitStepReview')}
                      </CordelButton>
                    )}

                    {statutEtape === 'en_attente_controle' && (
                      <div className="flex flex-col gap-3 p-4 bg-amber-50 border border-amber-200 rounded text-center">
                        <span className="text-amber-700 font-black animate-pulse">{t('lutherie.waitingMestreReview')}</span>
                        
                        {isValidator && (
                          <div className="flex flex-col gap-2 mt-2">
                            <span className="text-[10px] uppercase font-bold text-stone-500">{t('lutherie.mestreValidatorSpaceTitle')}</span>
                            <div className="grid grid-cols-2 gap-2">
                              <CordelButton variant="vert" onClick={handleValider} disabled={loading} className="justify-center font-bold">
                                {loading ? t('lutherieUi.validatingStep') : t('lutherieUi.btnValidateStep')}
                              </CordelButton>
                              <CordelButton variant="danger" onClick={() => setShowRetoucheInput(!showRetoucheInput)} disabled={loading} className="justify-center font-bold">
                                {t('lutherie.btnRework')}
                              </CordelButton>
                            </div>
                            
                            {showRetoucheInput && (
                              <div className="flex flex-col gap-2 mt-2 text-left">
                                <textarea 
                                  value={retoucheNote}
                                  onChange={e => setRetoucheNote(e.target.value)}
                                  placeholder={t('lutherie.reworkNotePlaceholder')}
                                  className="theme-input text-xs p-2 min-h-[60px]"
                                />
                                <button 
                                  onClick={handleRetouche}
                                  disabled={loading || !retoucheNote.trim()}
                                  className="bg-cordel-rouge text-white text-xs font-bold py-1.5 rounded disabled:opacity-50 cursor-pointer"
                                >
                                  {loading ? t('lutherieUi.sendingRework') : t('lutherieUi.btnSendReworkRequest')}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

            </div>
          ) : (
            <div className="py-8 text-center text-cordel-vert font-bold flex flex-col items-center gap-2">
              <span className="text-4xl">✅</span>
              {t('lutherie.pieceReadyAndFinishedNotice')}
            </div>
          )}

          {/* Journal des contrôles et logs de la pièce */}
          <PartHistoryLogs historique={slotWf.historiqueControles || invPart.historiqueControles || []} />

        </div>
      </div>

      {/* Modale d'évaluation ciblée sur l'étape courante */}
      {showStepQuiz && (
        <AutoEvalQuiz
          instrumentModelData={model || {
            id: project?.modelId || 'model_atelier',
            nom: project?.nom || slot.slotLabel || 'Atelier',
            parts: [slot]
          }}
          targetPartId={invPart?.partId || slot?.partId || `part_0`}
          targetStepIndex={currentStep ?? 0}
          profileData={profileData}
          onClose={() => setShowStepQuiz(false)}
        />
      )}
    </div>
  );
}
