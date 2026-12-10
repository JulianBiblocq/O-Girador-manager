/**
 * Écran d'accueil par défaut d'AutoEvalQuizContainer (sélection Défi Mix ou thèmes) (< 95 lignes utiles).
 */
import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';

export default function AutoEvalQuizHomeScreen({
  globalConfig,
  selectedDifficulty,
  onSelectDifficulty,
  dancadorStepsCount = 0,
  onStartQuiz,
  onShowToadaProgress,
  onExit
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-8 w-full max-w-none p-4 select-none relative">
      {onExit && (
        <button
          type="button"
          onClick={() => onExit(null)}
          className="absolute top-0 left-0 z-10 text-[10px] font-black uppercase text-encre-noire/50 hover:text-cordel-rouge cursor-pointer"
        >
          {t('pedagogy.backToWorkshop')}
        </button>
      )}
      <div className="text-center flex flex-col gap-2">
        <h2 className="text-2xl md:text-3xl font-heading uppercase text-cordel-wood tracking-widest">
          {t('pedagogy.student.autoEvaluation')}
        </h2>
        <p className="text-sm text-cordel-master-dark opacity-80 max-w-lg mx-auto mb-2">
          {t('pedagogy.student.testezVosConnaissancesSur')}
        </p>
      </div>

      <CordelCard className="p-6 flex flex-col gap-6 items-center text-center bg-[#fdfaf2] border-2 border-dashed border-cordel-wood/30">
        <h3 className="text-xl font-black uppercase text-cordel-wood tracking-wider">
          {t('pedagogy.student.defiDuJour')}
        </h3>
        <p className="text-xs">{t('pedagogy.student.unMelangeDeToutes')}</p>
        <CordelButton variant="primary" onClick={() => onStartQuiz('MIX')} className="text-lg px-8 py-3">
          {t('pedagogy.student.lancerLeDefiMix')}{globalConfig.questionCount} Q)
        </CordelButton>
      </CordelCard>

      <div className="flex flex-col gap-4">
        <div className="flex justify-between items-end border-b-2 border-dashed border-cordel-master-dark/30 pb-2">
          <h3 className="font-black text-sm uppercase tracking-widest text-cordel-wood">
            {t('pedagogy.student.entrainementParTheme')}
          </h3>
          <select
            className="text-[10px] p-1 border-2 border-encre-noire/20 rounded font-bold uppercase text-cordel-master-dark"
            value={selectedDifficulty}
            onChange={(e) => onSelectDifficulty(e.target.value)}
          >
            <option value="easy">{t('pedagogy.student.debutant')}</option>
            <option value="medium">{t('pedagogy.student.confirme')}</option>
            <option value="hard">{t('pedagogy.student.expert')}</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {globalConfig.themes.toadas && (
            <button type="button" onClick={onShowToadaProgress} className="p-4 bg-white border-2 border-encre-noire/20 rounded-lg text-left hover:border-cordel-wood transition-colors group cursor-pointer">
              <span className="block text-sm font-black text-cordel-wood group-hover:text-cordel-rouge uppercase tracking-wider mb-1">{t('pedagogy.student.toadasProgression')}</span>
              <span className="text-[10px] text-encre-noire/70">{t('pedagogy.student.reviserLeRepertoireEt')}</span>
            </button>
          )}
          {globalConfig.themes.traduction && (
            <button type="button" onClick={() => onStartQuiz('traduction')} className="p-4 bg-white border-2 border-encre-noire/20 rounded-lg text-left hover:border-cordel-wood transition-colors group cursor-pointer">
              <span className="block text-sm font-black text-cordel-wood group-hover:text-cordel-rouge uppercase tracking-wider mb-1">{t('pedagogy.student.traduction')}</span>
              <span className="text-[10px] text-encre-noire/70">{t('pedagogy.student.testerVotreVocabulaireFrancais')}</span>
            </button>
          )}
          {globalConfig.themes.culture && (
            <button type="button" onClick={() => onStartQuiz('culture')} className="p-4 bg-white border-2 border-encre-noire/20 rounded-lg text-left hover:border-cordel-wood transition-colors group cursor-pointer">
              <span className="block text-sm font-black text-cordel-wood group-hover:text-cordel-rouge uppercase tracking-wider mb-1">{t('pedagogy.student.culture')}</span>
              <span className="text-[10px] text-encre-noire/70">{t('pedagogy.student.questionsSurLHistoire')}</span>
            </button>
          )}
          {globalConfig.themes.atelier && (
            <button type="button" onClick={() => onStartQuiz('atelier')} className="p-4 bg-white border-2 border-encre-noire/20 rounded-lg text-left hover:border-cordel-wood transition-colors group cursor-pointer">
              <span className="block text-sm font-black text-cordel-wood group-hover:text-cordel-rouge uppercase tracking-wider mb-1">{t('pedagogy.student.atelier')}</span>
              <span className="text-[10px] text-encre-noire/70">{t('pedagogy.student.revisionsTechniquesSurLa')}</span>
            </button>
          )}
          {globalConfig.themes.danse && dancadorStepsCount > 0 && (
            <button type="button" onClick={() => onStartQuiz('danse')} className="p-4 bg-white border-2 border-encre-noire/20 rounded-lg text-left hover:border-cordel-wood transition-colors group cursor-pointer">
              <span className="block text-sm font-black text-cordel-wood group-hover:text-cordel-rouge uppercase tracking-wider mb-1">{t('pedagogy.student.danseDancador')}</span>
              <span className="text-[10px] text-encre-noire/70">{t('pedagogy.student.reconnaissanceVisuelleDesPas')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
