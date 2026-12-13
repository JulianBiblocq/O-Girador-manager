/**
 * Utilitaires purs d'extraction, de nettoyage et de câblage des événements Web Speech API.
 * Gère la détection de langue FR/PT-BR, l'espacement entre phrases consécutives
 * et la déduplication des préfixes finaux émis par Chrome Android.
 */

export const FATAL_SPEECH_ERRORS = new Set(['not-allowed', 'service-not-allowed', 'audio-capture']);

/** Détermine la langue BCP-47 de reconnaissance vocale (français ou portugais brésilien). */
export function normalizeSpeechLang(propLang, locale) {
  if (propLang && typeof propLang === 'string') return propLang;
  return String(locale || '').toLowerCase().startsWith('pt') ? 'pt-BR' : 'fr-FR';
}

/** Retourne le constructeur Web Speech API disponible sur la fenêtre courante. */
export function getSpeechRecognitionCtor(win = typeof window !== 'undefined' ? window : null) {
  return win ? (win.SpeechRecognition || win.webkitSpeechRecognition || null) : null;
}

/** Indique si la dictée vocale native est prise en charge par le navigateur. */
export function isSpeechRecognitionSupported(win = typeof window !== 'undefined' ? window : null) {
  return Boolean(getSpeechRecognitionCtor(win));
}

/** Concatène proprement un segment dicté à un texte existant avec espacement régulier. */
export function appendSpokenSegment(previousText, spokenText) {
  const cleanSpoken = String(spokenText || '').trim();
  if (!cleanSpoken) return previousText || '';
  const trimmedPrev = String(previousText || '').trimEnd();
  return trimmedPrev ? `${trimmedPrev} ${cleanSpoken}` : cleanSpoken;
}

/** Initialise l'état interne mutable du contrôleur de dictée continue. */
export function createSpeechWatchdogState(lang) {
  return {
    wantsListening: false,
    listening: false,
    silenceDeadline: 0,
    silenceTimer: null,
    restartTimer: null,
    recognition: null,
    lastProcessedIndex: -1,
    lastEmitted: '',
    sessionToken: 0,
    lang,
    visibilityBound: false
  };
}

/** Attache ou détache l'écouteur `visibilitychange` sans doublon. */
export function setVisibilityListener(state, doc, handler, attach) {
  if (attach && !state.visibilityBound && doc?.addEventListener) {
    doc.addEventListener('visibilitychange', handler);
    state.visibilityBound = true;
  } else if (!attach && state.visibilityBound && doc?.removeEventListener) {
    doc.removeEventListener('visibilitychange', handler);
    state.visibilityBound = false;
  }
}

/** Efface les minuteurs de silence et de relance d'un état watchdog. */
export function clearSpeechWatchdogTimers(state, clearTimer) {
  if (state.silenceTimer !== null) clearTimer(state.silenceTimer);
  if (state.restartTimer !== null) clearTimer(state.restartTimer);
  state.silenceTimer = null;
  state.restartTimer = null;
}

/** Stoppe ou annule une instance Web Speech API sans propager d'exception navigateur. */
export function safeTerminateRecognition(rec, abort = false) {
  if (!rec) return;
  try {
    if (abort && typeof rec.abort === 'function') rec.abort();
    else if (typeof rec.stop === 'function') rec.stop();
  } catch {
    // Ignorer si l'instance Web Speech est déjà arrêtée
  }
}

/** Extrait les nouveaux segments finaux (`isFinal === true`) et détecte l'activité vocale. */
export function extractNewFinalSegments(results, resultIndex = 0, lastProcessedIndex = -1, lastEmitted = '') {
  const len = results?.length || 0;
  let hasSpeechActivity = false;
  let nextLastProcessedIndex = lastProcessedIndex;
  let nextLastEmitted = lastEmitted || '';
  const finalParts = [];
  const startIdx = Math.max(0, Number(resultIndex) || 0);

  for (let i = startIdx; i < len; i += 1) {
    const seg = results[i];
    const txt = String(seg?.[0]?.transcript || '').trim();
    if (txt.length > 0) hasSpeechActivity = true;
    if (i <= lastProcessedIndex || !seg?.isFinal) continue;
    nextLastProcessedIndex = i;
    if (!txt) continue;

    let clean = txt;
    const prevLower = nextLastEmitted.toLowerCase();
    const curLower = clean.toLowerCase();
    if (prevLower && curLower === prevLower) continue;
    if (prevLower.length >= 4 && curLower.startsWith(`${prevLower} `)) {
      clean = clean.slice(nextLastEmitted.length).trim();
    }
    if (clean) {
      finalParts.push(clean);
      nextLastEmitted = txt;
    }
  }

  return { hasSpeechActivity, finalText: finalParts.join(' ').trim(), nextLastProcessedIndex, nextLastEmitted };
}

/** Configure et relie les callbacks d'une instance `SpeechRecognition` continue. */
export function bindContinuousRecognition(rec, ctx) {
  rec.lang = ctx.state.lang;
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  ctx.state.lastProcessedIndex = -1;
  ctx.state.lastEmitted = '';

  rec.onstart = () => {
    if (ctx.isCurrentToken()) ctx.setListening(true);
  };

  rec.onresult = (event) => {
    if (!ctx.isCurrentToken()) return;
    const parsed = extractNewFinalSegments(event?.results, event?.resultIndex, ctx.state.lastProcessedIndex, ctx.state.lastEmitted);
    if (parsed.hasSpeechActivity) ctx.onActivity();
    if (parsed.nextLastProcessedIndex > ctx.state.lastProcessedIndex) ctx.state.lastProcessedIndex = parsed.nextLastProcessedIndex;
    if (parsed.finalText) {
      ctx.state.lastEmitted = parsed.nextLastEmitted;
      ctx.onTranscript?.(parsed.finalText);
    }
  };

  rec.onerror = (event) => {
    if (!ctx.isSameSession()) return;
    const code = event?.error || 'unknown';
    if (code === 'no-speech' || code === 'aborted') return;
    ctx.onError?.(code, event);
    if (FATAL_SPEECH_ERRORS.has(code) || code) ctx.stop(code);
  };

  rec.onend = () => {
    if (!ctx.isSameSession()) return;
    ctx.state.recognition = null;
    ctx.onInstanceEnd();
  };
}
