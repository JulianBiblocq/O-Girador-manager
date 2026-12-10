import React, { useState, useEffect, useRef, useCallback } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import SeloAxeStamp from '../SeloAxeStamp';
import FirestoreMediaRenderer from './FirestoreMediaRenderer';
import StudentToadasProgress from './StudentToadasProgress';
import QuizResultSummaryCard, { QuizAnswerFeedbackBox } from './QuizResultSummaryCard';
import QuizOptionsGrid from '../pedagogy/QuizOptionsGrid';
import { buildAutoEvalThemeQuestions } from '../../utils/autoEvalThemeBuilder';
import { persistAutoEvalQuizResults } from '../../utils/autoEvalResultsSync';
import { useDancadorSteps } from '../../hooks/useDancadorData';
import { useTranslation } from '../LanguageContext';

const DEFAULT_GLOBAL_CONFIG = {
  themes: { toadas: true, traduction: true, culture: true, atelier: true, danse: true },
  difficulty: 'medium',
  questionCount: 10
};

export default function AutoEvalQuizContainer({
  profileData,
  allSongs = [],
  allSheets = [],
  initialTheme = null,
  targetedToadaId = null,
  preGeneratedQuestions = null,
  isExamMode = false,
  examConfig = null,
  qcmGlobalConfig: externalQcmConfig = null,
  dancadorSteps: externalDancadorSteps = null,
  onExit = null,
  inModal = false,
  onProgressChange = null
}) {
  const { t } = useTranslation();
  const [step, setStep] = useState(initialTheme ? 'QUIZ' : 'HOME');
  const [globalConfig, setGlobalConfig] = useState(DEFAULT_GLOBAL_CONFIG);
  const [loadedQcmConfig, setLoadedQcmConfig] = useState(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState('medium');
  const [selectedTheme, setSelectedTheme] = useState(initialTheme || 'MIX');
  const [showToadaProgress, setShowToadaProgress] = useState(false);

  const [questions, setQuestions] = useState([]);
  const [emptyState, setEmptyState] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [wrongAnswers, setWrongAnswers] = useState([]);
  const [questionResults, setQuestionResults] = useState([]);
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [savingScore, setSavingScore] = useState(false);
  const [customDistractors, setCustomDistractors] = useState({});

  const feedbackTimerRef = useRef(null);
  const autoStartKeyRef = useRef(null);

  // Évite une double écoute Firestore lorsque les pas Dançador sont déjà fournis par le parent
  const hasExternalSteps = Array.isArray(externalDancadorSteps);
  const { steps: fetchedSteps, loading: dancadorLoading } = useDancadorSteps(
    hasExternalSteps ? null : profileData?.groupId
  );
  const dancadorSteps = hasExternalSteps ? externalDancadorSteps : fetchedSteps;
  const effectiveQcmConfig = externalQcmConfig || loadedQcmConfig;

  // Charger la configuration associative (quizConfig, quizDistractors, qcmGlobalConfig)
  useEffect(() => {
    let mounted = true;
    const loadConfig = async () => {
      if (!profileData?.groupId) return;
      try {
        const snap = await getDoc(doc(db, 'associations', profileData.groupId));
        if (!mounted || !snap.exists()) return;
        const data = snap.data();
        if (data.quizConfig) {
          const cfg = data.quizConfig;
          setGlobalConfig({
            themes: { ...DEFAULT_GLOBAL_CONFIG.themes, ...(cfg.themes || {}) },
            difficulty: cfg.difficulty || 'medium',
            questionCount: cfg.questionCount || 10
          });
          setSelectedDifficulty(cfg.difficulty || 'medium');
        }
        if (data.quizDistractors) setCustomDistractors(data.quizDistractors);
        if (data.qcmGlobalConfig) setLoadedQcmConfig(data.qcmGlobalConfig);
      } catch (err) {
        console.error('Error loading quiz config:', err);
      }
    };
    loadConfig();
    return () => {
      mounted = false;
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, [profileData?.groupId]);

  const startQuiz = useCallback((theme, specificToadaId = null) => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    setSelectedTheme(theme);
    setScore(0);
    setCurrentIndex(0);
    setWrongAnswers([]);
    setQuestionResults([]);
    setSelectedChoice(null);
    setShowFeedback(false);
    setEmptyState(false);

    const difficultyToUse = isExamMode && examConfig ? examConfig.difficulty : selectedDifficulty;
    const targetCount = isExamMode && examConfig ? examConfig.questionCount : globalConfig.questionCount;

    const generated = buildAutoEvalThemeQuestions({
      theme,
      specificToadaId,
      targetCount,
      difficulty: difficultyToUse,
      globalConfig,
      qcmGlobalConfig: effectiveQcmConfig,
      customDistractors,
      allSongs,
      allSheets,
      dancadorSteps,
      preGeneratedQuestions,
      t
    });

    if (generated.length === 0) {
      setQuestions([]);
      setEmptyState(true);
      setStep('QUIZ');
      return;
    }

    setQuestions(generated);
    setStep('QUIZ');
  }, [
    isExamMode, examConfig, selectedDifficulty, globalConfig, effectiveQcmConfig,
    customDistractors, allSongs, allSheets, dancadorSteps, preGeneratedQuestions, t
  ]);

  // Démarrage direct sans verrou allSongs.length > 0 (Traduction, Culture et Danse fonctionnent sans chant)
  useEffect(() => {
    if (!initialTheme || step !== 'QUIZ' || questions.length > 0) return;
    if (initialTheme === 'danse' && !hasExternalSteps && dancadorLoading) return;
    const launchKey = `${initialTheme}::${targetedToadaId || ''}::${allSongs.length}::${allSheets.length}::${dancadorSteps.length}`;
    if (autoStartKeyRef.current === launchKey) return;
    autoStartKeyRef.current = launchKey;
    startQuiz(initialTheme, targetedToadaId);
  }, [
    initialTheme, step, questions.length, targetedToadaId, hasExternalSteps,
    dancadorLoading, allSongs.length, allSheets.length, dancadorSteps.length, startQuiz
  ]);

  useEffect(() => {
    if (!onProgressChange) return;
    if (step === 'QUIZ' && !emptyState && questions.length > 0) {
      onProgressChange({ current: currentIndex + 1, total: questions.length, score });
    } else {
      onProgressChange(null);
    }
  }, [onProgressChange, step, emptyState, questions.length, currentIndex, score]);

  const finishQuiz = async (finalScoreValue, allResultsList) => {
    setStep('RESULT');
    if (!profileData?.uid) return;
    setSavingScore(true);
    try {
      await persistAutoEvalQuizResults({
        db,
        profileData,
        selectedTheme,
        selectedDifficulty,
        targetedToadaId,
        finalScore: finalScoreValue,
        totalQuestions: questions.length,
        allResults: allResultsList
      });
      if (onExit && isExamMode) {
        onExit({ score: finalScoreValue, total: questions.length });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingScore(false);
    }
  };

  const handleChoiceClick = (choice) => {
    if (showFeedback) return;
    setSelectedChoice(choice);
    setShowFeedback(true);

    const currentQ = questions[currentIndex];
    const nextResults = [...questionResults, { q: currentQ, isCorrect: Boolean(choice.isCorrect) }];
    const nextScore = choice.isCorrect ? score + 1 : score;
    setQuestionResults(nextResults);

    if (choice.isCorrect) {
      setScore(nextScore);
    } else {
      const correctText = currentQ.choices
        ? currentQ.choices.find((c) => c.isCorrect)?.text
        : (currentQ.correctAnswer || '');
      setWrongAnswers((prev) => [...prev, { prompt: currentQ.questionText || currentQ.prompt, correct: correctText }]);
    }

    feedbackTimerRef.current = setTimeout(() => {
      if (currentIndex < questions.length - 1) {
        setCurrentIndex((idx) => idx + 1);
        setSelectedChoice(null);
        setShowFeedback(false);
      } else {
        finishQuiz(nextScore, nextResults);
      }
    }, choice.isCorrect ? 1500 : 3500);
  };

  if (showToadaProgress) {
    return (
      <div className="w-full relative">
        <button
          type="button"
          onClick={() => (onExit ? onExit(null) : setShowToadaProgress(false))}
          className="absolute top-4 left-4 z-10 text-[10px] font-black uppercase text-encre-noire/50 hover:text-cordel-rouge cursor-pointer"
        >
          🔙 {t('common.back') || t('pedagogy.student.retour')}
        </button>
        <div className="pt-8">
          <StudentToadasProgress
            profileData={profileData}
            allSongs={allSongs}
            allSheets={allSheets}
            onSelectToada={(toadaId) => {
              setShowToadaProgress(false);
              startQuiz('toadas', toadaId);
            }}
          />
        </div>
      </div>
    );
  }

  if (step === 'HOME') {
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
          <CordelButton variant="primary" onClick={() => startQuiz('MIX')} className="text-lg px-8 py-3">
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
              onChange={(e) => setSelectedDifficulty(e.target.value)}
            >
              <option value="easy">{t('pedagogy.student.debutant')}</option>
              <option value="medium">{t('pedagogy.student.confirme')}</option>
              <option value="hard">{t('pedagogy.student.expert')}</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {globalConfig.themes.toadas && (
              <button type="button" onClick={() => setShowToadaProgress(true)} className="p-4 bg-white border-2 border-encre-noire/20 rounded-lg text-left hover:border-cordel-wood transition-colors group cursor-pointer">
                <span className="block text-sm font-black text-cordel-wood group-hover:text-cordel-rouge uppercase tracking-wider mb-1">{t('pedagogy.student.toadasProgression')}</span>
                <span className="text-[10px] text-encre-noire/70">{t('pedagogy.student.reviserLeRepertoireEt')}</span>
              </button>
            )}
            {globalConfig.themes.traduction && (
              <button type="button" onClick={() => startQuiz('traduction')} className="p-4 bg-white border-2 border-encre-noire/20 rounded-lg text-left hover:border-cordel-wood transition-colors group cursor-pointer">
                <span className="block text-sm font-black text-cordel-wood group-hover:text-cordel-rouge uppercase tracking-wider mb-1">{t('pedagogy.student.traduction')}</span>
                <span className="text-[10px] text-encre-noire/70">{t('pedagogy.student.testerVotreVocabulaireFrancais')}</span>
              </button>
            )}
            {globalConfig.themes.culture && (
              <button type="button" onClick={() => startQuiz('culture')} className="p-4 bg-white border-2 border-encre-noire/20 rounded-lg text-left hover:border-cordel-wood transition-colors group cursor-pointer">
                <span className="block text-sm font-black text-cordel-wood group-hover:text-cordel-rouge uppercase tracking-wider mb-1">{t('pedagogy.student.culture')}</span>
                <span className="text-[10px] text-encre-noire/70">{t('pedagogy.student.questionsSurLHistoire')}</span>
              </button>
            )}
            {globalConfig.themes.atelier && (
              <button type="button" onClick={() => startQuiz('atelier')} className="p-4 bg-white border-2 border-encre-noire/20 rounded-lg text-left hover:border-cordel-wood transition-colors group cursor-pointer">
                <span className="block text-sm font-black text-cordel-wood group-hover:text-cordel-rouge uppercase tracking-wider mb-1">{t('pedagogy.student.atelier')}</span>
                <span className="text-[10px] text-encre-noire/70">{t('pedagogy.student.revisionsTechniquesSurLa')}</span>
              </button>
            )}
            {globalConfig.themes.danse && dancadorSteps.length > 0 && (
              <button type="button" onClick={() => startQuiz('danse')} className="p-4 bg-white border-2 border-encre-noire/20 rounded-lg text-left hover:border-cordel-wood transition-colors group cursor-pointer">
                <span className="block text-sm font-black text-cordel-wood group-hover:text-cordel-rouge uppercase tracking-wider mb-1">{t('pedagogy.student.danseDancador')}</span>
                <span className="text-[10px] text-encre-noire/70">{t('pedagogy.student.reconnaissanceVisuelleDesPas')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (step === 'QUIZ') {
    if (emptyState) {
      return (
        <CordelCard className="p-8 max-w-xl mx-auto flex flex-col items-center text-center gap-4 bg-[#fdfaf2]">
          <span className="text-4xl">📭</span>
          <p className="text-sm font-bold text-encre-noire">{t('pedagogy.student.notEnoughData')}</p>
          <CordelButton variant="default" onClick={() => (onExit ? onExit(null) : setStep('HOME'))} className="text-xs px-5 py-2 font-black uppercase">
            {onExit ? (inModal ? t('pedagogy.reflex.fermerBouton') : t('pedagogy.backToWorkshop')) : t('pedagogy.student.back')}
          </CordelButton>
        </CordelCard>
      );
    }

    if (!questions || questions.length === 0) {
      return (
        <div className="flex flex-col gap-6 w-full max-w-2xl mx-auto p-8 text-center animate-pulse text-cordel-wood font-bold">
          {t('pedagogy.student.generationDuQcmEn')}
        </div>
      );
    }

    const q = questions[currentIndex];
    const promptText = q.questionText || q.prompt;
    const promptDisplay = (q.targetWord || q.type === 'translation')
      ? t('pedagogy.translatePrompt', { term: q.targetWord || q.prompt?.replace(/^Traduis\s*:\s*"?/, '').replace(/"?$/, '') })
      : promptText;
    const choices = q.choices || q.options?.map((o) => ({ text: o, isCorrect: o === q.correctAnswer })) || [];

    return (
      <div className={`flex flex-col gap-5 w-full max-w-none select-none ${inModal ? 'p-0' : 'p-4'}`}>
        {!inModal && (
          <div className="flex justify-between items-center bg-white p-3 rounded-xl border-2 border-encre-noire/20 shadow-sm">
            <CordelButton variant="default" onClick={() => (onExit ? onExit() : setStep('HOME'))} className="text-[10px] px-3 py-1 font-black uppercase">
              {t('pedagogy.btnQuitTraining')}
            </CordelButton>
            <span className="font-black text-xs text-cordel-wood uppercase tracking-widest">
              {t('pedagogy.questionProgress', { current: currentIndex + 1, total: questions.length })}
            </span>
            <span className="text-xs font-bold text-cordel-vert">⭐ {score}</span>
          </div>
        )}

        <CordelCard className={`p-5 md:p-7 flex flex-col gap-6 items-center text-center justify-center relative ${inModal ? '' : 'min-h-[50vh]'}`}>
          <p className="text-xl md:text-2xl font-bold text-encre-noire leading-snug">{promptDisplay}</p>

          {q.visualElement?.type === 'orixaBadge' && (
            <div className="flex justify-center my-2 animate-fadeIn">
              <SeloAxeStamp size="lg" stampKey={q.visualElement.stampKey} couleurs={q.visualElement.couleurs} />
            </div>
          )}

          {q.imageUrl && (
            <div className="flex justify-center my-2 animate-fadeIn w-full max-w-sm rounded-lg overflow-hidden border-4 border-cordel-wood/20 shadow-md">
              <img src={q.imageUrl} alt={t('pedagogy.student.illustrationDeLaQuestion')} className="w-full h-auto object-cover max-h-64" />
            </div>
          )}

          {q.audioUrl && q.audioUrl.startsWith('firestore:') ? (
            <FirestoreMediaRenderer url={q.audioUrl} />
          ) : q.audioUrl ? (
            <div className="flex justify-center my-2 animate-fadeIn w-full">
              <audio controls src={q.audioUrl} className="w-full max-w-sm rounded-full border-2 border-cordel-wood/20 shadow-sm" />
            </div>
          ) : null}

          <QuizOptionsGrid
            question={q}
            choices={choices}
            selectedChoice={selectedChoice}
            showFeedback={showFeedback}
            onSelectChoice={handleChoiceClick}
            columnsClass="grid grid-cols-1 md:grid-cols-2 gap-3 w-full"
          />

          {showFeedback && <QuizAnswerFeedbackBox question={q} selectedChoice={selectedChoice} />}
        </CordelCard>
      </div>
    );
  }

  if (step === 'RESULT') {
    return (
      <QuizResultSummaryCard
        score={score}
        total={questions.length}
        selectedChoice={selectedChoice}
        showFeedback={showFeedback}
        savingScore={savingScore}
        wrongAnswers={wrongAnswers}
        onExit={onExit}
        onRestartHome={() => setStep('HOME')}
      />
    );
  }

  return null;
}
