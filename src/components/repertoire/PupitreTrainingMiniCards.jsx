// Cartes-miniatures d'entraînements progressifs Sequenciador pour le tiroir « S'entraîner ».
import React from 'react';
import { XiloEQ } from '../XiloIcons';
import PupitreMiniCard from './PupitreMiniCard';
import { TempoRampMiniPreview } from './PupitreTrainPreviews';
import { usePracticeLauncher } from '../../hooks/usePracticeLauncher';
import { useTranslation } from '../LanguageContext';

const BADGE_NEUTRAL =
  'text-[10px] font-black px-1.5 py-0.5 rounded border border-encre-noire/20 bg-cordel-bg text-encre-noire';
const BADGE_SUCCESS =
  'text-[10px] font-black px-1.5 py-0.5 rounded bg-[var(--color-cordel-vert)] text-[var(--theme-bg)]';

/**
 * Calcule l'index du prochain palier non encore validé par l'élève (ou 0 par défaut).
 */
function resolveNextStageIndex(stages = [], completedStages = []) {
  if (!Array.isArray(stages) || stages.length === 0) return 0;
  const doneSet = new Set(Array.isArray(completedStages) ? completedStages : []);
  const pending = stages.find((stage) => !doneSet.has(stage.index));
  return pending ? pending.index : 0;
}

/**
 * Rend 1 carte PupitreMiniCard par entraînement progressif lié au morceau.
 * En mode Mestre : strictement aucune case à cocher ni lecture/écriture dans /users/{uid}/aisance.
 */
export default function PupitreTrainingMiniCards({
  trainings = [],
  aisanceMap = {},
  profileData = null,
  sequenceurUrl = undefined,
  isMestre = false
}) {
  const { t } = useTranslation();
  const { startPractice } = usePracticeLauncher(profileData, sequenceurUrl);

  if (!Array.isArray(trainings) || trainings.length === 0) return null;

  return (
    <>
      {trainings.map((training) => {
        const stages = Array.isArray(training.stages) ? training.stages : [];
        const totalStages = stages.length || Number(training.stagesCount) || 0;
        const completed =
          !isMestre && Array.isArray(aisanceMap[training.id]) ? aisanceMap[training.id] : [];
        const completedCount = completed.length;
        const nextStage = isMestre ? 0 : resolveNextStageIndex(stages, completed);
        const bpmRange = t('pedagogy.targetBpmRange', {
          start: training.startBpm,
          end: training.targetBpm
        });

        const badge =
          totalStages > 0 ? (
            isMestre ? (
              <span className={BADGE_NEUTRAL}>
                {t('mestre.repertoire.trainingStagesCount', { count: totalStages })}
              </span>
            ) : (
              <span className={completedCount > 0 ? BADGE_SUCCESS : BADGE_NEUTRAL}>
                {completedCount}/{totalStages}
              </span>
            )
          ) : null;

        return (
          <PupitreMiniCard
            key={training.id}
            icon={<XiloEQ size={15} />}
            title={training.title}
            accent="vert"
            badge={badge}
            mobileSubtitle={bpmRange}
            actionLabel={t('repertoire.cardActionTrainSequenciador')}
            isExternal={true}
            titleAttr={t('pedagogy.tooltipPracticeTocarJunto')}
            onClick={() => startPractice(training.presetId, training.id, nextStage)}
          >
            <TempoRampMiniPreview
              startBpm={training.startBpm}
              targetBpm={training.targetBpm}
              totalStages={totalStages}
              completedCount={isMestre ? 0 : completedCount}
              rangeLabel={bpmRange}
            />
          </PupitreMiniCard>
        );
      })}
    </>
  );
}
