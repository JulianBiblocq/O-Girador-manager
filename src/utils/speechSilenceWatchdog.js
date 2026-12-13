/**
 * Moteur pur de dictée vocale continue avec coupe-circuit de silence à 15 secondes (15 000 ms),
 * auto-relance transparente avant échéance et coupure immédiate sur passage en arrière-plan.
 */

import {
  getSpeechRecognitionCtor,
  createSpeechWatchdogState,
  setVisibilityListener,
  clearSpeechWatchdogTimers,
  safeTerminateRecognition,
  bindContinuousRecognition
} from './speechTranscriptHelper.js';

export * from './speechTranscriptHelper.js';

export const SILENCE_TIMEOUT_MS = 15000;
export const AUTO_RESTART_DELAY_MS = 150;

/** Fabrique un contrôleur de dictée continue injectable (horloge, minuteurs et document testables). */
export function createContinuousSpeechController(options = {}) {
  const getCtor = options.getCtor || (() => getSpeechRecognitionCtor());
  const silenceTimeoutMs = options.silenceTimeoutMs ?? SILENCE_TIMEOUT_MS;
  const restartDelayMs = options.restartDelayMs ?? AUTO_RESTART_DELAY_MS;
  const now = options.now || (() => Date.now());
  const setTimer = options.setTimer || ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = options.clearTimer || ((id) => clearTimeout(id));
  const doc = options.doc !== undefined ? options.doc : (typeof document !== 'undefined' ? document : null);
  const onError = options.onError;
  const state = createSpeechWatchdogState(options.lang || 'fr-FR');

  const setListening = (next) => {
    if (state.listening === next) return;
    state.listening = next;
    options.onListeningChange?.(next);
  };

  const handleVisibility = () => {
    if (doc?.visibilityState === 'hidden' && state.wantsListening) stop('visibility-hidden');
  };

  const armSilenceTimer = () => {
    if (state.silenceTimer !== null) clearTimer(state.silenceTimer);
    state.silenceTimer = null;
    if (!state.wantsListening) return;
    const remaining = state.silenceDeadline - now();
    if (remaining <= 0) return stop('silence-timeout');
    state.silenceTimer = setTimer(() => {
      state.silenceTimer = null;
      if (!state.wantsListening) return;
      if (now() >= state.silenceDeadline) stop('silence-timeout');
      else armSilenceTimer();
    }, remaining);
    return undefined;
  };

  function stop(reason = 'manual', abort = false) {
    state.sessionToken += 1;
    state.wantsListening = false;
    clearSpeechWatchdogTimers(state, clearTimer);
    setVisibilityListener(state, doc, handleVisibility, false);
    const rec = state.recognition;
    state.recognition = null;
    safeTerminateRecognition(rec, abort);
    setListening(false);
    return reason;
  }

  const spawnInstance = (token) => {
    if (!state.wantsListening || token !== state.sessionToken) return;
    if (now() >= state.silenceDeadline) return stop('silence-timeout');
    const Ctor = getCtor();
    if (!Ctor) {
      onError?.('unsupported');
      return stop('unsupported');
    }
    try {
      const rec = new Ctor();
      bindContinuousRecognition(rec, {
        state,
        onTranscript: options.onTranscript,
        onError,
        setListening,
        stop,
        isSameSession: () => token === state.sessionToken,
        isCurrentToken: () => token === state.sessionToken && state.wantsListening,
        onActivity: () => {
          state.silenceDeadline = now() + silenceTimeoutMs;
          armSilenceTimer();
        },
        onInstanceEnd: () => {
          if (!state.wantsListening) return setListening(false);
          if (now() >= state.silenceDeadline) return stop('silence-timeout');
          if (state.restartTimer !== null) clearTimer(state.restartTimer);
          state.restartTimer = setTimer(() => {
            state.restartTimer = null;
            if (state.wantsListening && token === state.sessionToken) spawnInstance(token);
          }, restartDelayMs);
          return undefined;
        }
      });
      state.recognition = rec;
      rec.start();
    } catch (err) {
      onError?.('start-failed', err);
      stop('start-failed');
    }
    return undefined;
  };

  const start = (overrideLang) => {
    if (overrideLang) state.lang = overrideLang;
    if (!getCtor()) {
      onError?.('unsupported');
      return false;
    }
    state.sessionToken += 1;
    state.wantsListening = true;
    state.silenceDeadline = now() + silenceTimeoutMs;
    setVisibilityListener(state, doc, handleVisibility, true);
    armSilenceTimer();
    setListening(true);
    spawnInstance(state.sessionToken);
    return true;
  };

  return {
    start,
    stop: () => stop('manual', false),
    abort: () => stop('abort', true),
    setLang: (nextLang) => { if (nextLang) state.lang = nextLang; },
    isListening: () => state.listening,
    wantsListening: () => state.wantsListening,
    getSilenceDeadline: () => state.silenceDeadline
  };
}
