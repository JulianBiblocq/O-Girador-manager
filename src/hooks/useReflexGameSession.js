import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { db } from '../firebase';
import {
  calculatePauseTimes, extractPupitrePattern, generateDistractors, buildQuizOptions,
  hasPresetPercussionTracks, hasExplicitPupitreTrack, getAvailablePresetPupitres
} from '../utils/reflexGameUtils';
import { PUPITRE_DEFINITIONS, resolveInitialReflexPupitre, pickEffectiveReflexPupitre } from '../utils/reflexTrackGuard';
import { persistReflexSessionScore } from '../utils/reflexSessionStorage';

export { PUPITRE_DEFINITIONS };

/** Hook de session du Défi Réflexe « Temps 1 » (<= 135 lignes). */
export function useReflexGameSession({
  isOpen, piece, presetData, profileData, groupId,
  currentComfort = null, onComfortPromoted = null, onScoreSaved = null, isPreviewMode = false, t = null
}) {
  const audioRef = useRef(null);
  const animFrameRef = useRef(null);
  const pausedSignalsRef = useRef(new Set());
  const hadErrorOnSignalRef = useRef(false);
  const isPausedForQuizRef = useRef(false);

  const effectivePreset = presetData || piece?.preset?.parsedData || piece?.preset || null;
  const hasRealPresetTracks = useMemo(() => hasPresetPercussionTracks(effectivePreset), [effectivePreset]);
  const availablePupitreDefs = useMemo(() => getAvailablePresetPupitres(effectivePreset, PUPITRE_DEFINITIONS), [effectivePreset]);
  const [selectedPupitre, setSelectedPupitre] = useState(() => resolveInitialReflexPupitre(profileData, availablePupitreDefs));
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentSignal, setCurrentSignal] = useState(null);
  const [isPausedForQuiz, setIsPausedForQuiz] = useState(false);
  const [isSignalActive, setIsSignalActive] = useState(false);
  const [quizOptions, setQuizOptions] = useState([]);
  const [selectedOptionId, setSelectedOptionId] = useState(null);
  const [validationState, setValidationState] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [feedbackType, setFeedbackType] = useState(null);
  const [score, setScore] = useState(0);
  const [gameFinished, setGameFinished] = useState(false);

  const effectivePupitre = pickEffectiveReflexPupitre(selectedPupitre, availablePupitreDefs);
  const hasSelectedPupitreTrack = useMemo(() => hasExplicitPupitreTrack(effectivePreset, effectivePupitre), [effectivePreset, effectivePupitre]);
  const pausePoints = useMemo(() => (piece ? calculatePauseTimes(piece, effectivePreset, effectivePupitre) : []), [piece, effectivePreset, effectivePupitre]);
  const interactiveSignals = useMemo(() => pausePoints.filter((p) => p.isInteractive), [pausePoints]);
  const audioUrl = piece?.activeAudioUrl || piece?.audioUrl || piece?.preset?.audioUrl || effectivePreset?.audioUrl;

  const resetGame = useCallback(() => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; }
    pausedSignalsRef.current.clear(); hadErrorOnSignalRef.current = false; isPausedForQuizRef.current = false;
    setCurrentTime(0); setIsPlaying(false); setCurrentSignal(null); setIsPausedForQuiz(false);
    setIsSignalActive(false); setQuizOptions([]); setSelectedOptionId(null); setValidationState(null);
    setFeedback(null); setFeedbackType(null); setScore(0); setGameFinished(false);
  }, []);

  useEffect(() => {
    if (!isOpen && audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; }
  }, [isOpen]);

  const checkTimeSync = useCallback((time) => {
    if (isPausedForQuizRef.current) return;
    const activeSig = pausePoints.find((p) => time >= p.announcementStartTime && time < p.pauseTime + 0.3);
    setCurrentSignal(activeSig || null);
    setIsSignalActive(Boolean(activeSig && time < activeSig.pauseTime));
    for (const p of pausePoints) {
      if (time >= p.pauseTime - 0.05 && time <= p.pauseTime + 0.35 && !pausedSignalsRef.current.has(p.signalId)) {
        pausedSignalsRef.current.add(p.signalId);
        const correctPat = p.isInteractive ? extractPupitrePattern(effectivePreset, effectivePupitre, p.targetMeasureIndex, { allowFallback: false }) : null;
        if (p.isInteractive && correctPat) {
          if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = p.pauseTime; }
          setIsPlaying(false); setIsPausedForQuiz(true); isPausedForQuizRef.current = true;
          hadErrorOnSignalRef.current = false; setCurrentSignal(p);
          const distractors = generateDistractors(correctPat, effectivePreset, effectivePupitre, [], p.override, p.targetMeasureIndex);
          setQuizOptions(buildQuizOptions(correctPat, distractors));
          setSelectedOptionId(null); setValidationState(null); setFeedback(null); setFeedbackType(null);
          break;
        }
        setFeedback(`👁️ ${t ? t('pedagogy.reflex.visualCueFeedback', { name: p.name }) : `Repère visuel : ${p.name}`}`);
        setFeedbackType('success');
        setTimeout(() => { setFeedback(null); setFeedbackType(null); }, 2800);
      }
    }
  }, [pausePoints, effectivePreset, effectivePupitre, t]);

  useEffect(() => {
    if (!isPlaying) { if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current); return; }
    const tick = () => {
      if (audioRef.current) { setCurrentTime(audioRef.current.currentTime); checkTimeSync(audioRef.current.currentTime); }
      animFrameRef.current = requestAnimationFrame(tick);
    };
    animFrameRef.current = requestAnimationFrame(tick);
    return () => { if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current); };
  }, [isPlaying, checkTimeSync]);

  const handleSelectOption = (option) => {
    if (validationState === 'success') return;
    setSelectedOptionId(option.id);
    if (option.isCorrect) {
      setValidationState('success');
      setFeedback(`✅ ${t ? t('pedagogy.reflex.correctFeedback') : 'Bravo ! Convention validée. Reprise sur le temps 1...'}`);
      setFeedbackType('success');
      if (!hadErrorOnSignalRef.current) setScore((prev) => prev + 1);
      setTimeout(() => {
        setIsPausedForQuiz(false); isPausedForQuizRef.current = false; setQuizOptions([]); setSelectedOptionId(null); setValidationState(null); setFeedback(null); setFeedbackType(null);
        if (audioRef.current) audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }, 700);
    } else {
      hadErrorOnSignalRef.current = true; setValidationState('error');
      setFeedback(`⚠️ ${t ? t('pedagogy.reflex.wrongFeedback') : "Ce n'est pas la bonne phrase ! Réessaie..."}`);
      setFeedbackType('error');
      setTimeout(() => setValidationState(null), 1100);
    }
  };

  const handleAudioEnded = async () => {
    setIsPlaying(false); setGameFinished(true);
    if (isPreviewMode) return;
    try {
      await persistReflexSessionScore({
        db, userId: profileData?.uid || profileData?.id, groupId: groupId || profileData?.groupId || '',
        piece, pupitre: effectivePupitre, score, totalCount: interactiveSignals.length,
        currentComfort, onComfortPromoted, onScoreSaved
      });
    } catch (err) { console.warn('[ReflexGame] Erreur sauvegarde :', err); }
  };

  const togglePlayPause = () => {
    if (!audioRef.current || interactiveSignals.length === 0 || !hasSelectedPupitreTrack) return;
    if (isPlaying) { audioRef.current.pause(); setIsPlaying(false); } else audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  return {
    audioRef, audioUrl, selectedPupitre: effectivePupitre, setSelectedPupitre, availablePupitreDefs,
    hasRealPresetTracks, hasSelectedPupitreTrack, isPlaying, currentTime, duration, setDuration,
    pausePoints, interactiveSignals, currentSignal, isPausedForQuiz, isSignalActive, quizOptions,
    selectedOptionId, validationState, feedback, feedbackType, score, gameFinished,
    resetGame, handleSelectOption, handleAudioEnded, togglePlayPause
  };
}
