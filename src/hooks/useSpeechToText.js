import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from './useTranslation';
import {
  SILENCE_TIMEOUT_MS,
  normalizeSpeechLang,
  isSpeechRecognitionSupported,
  createContinuousSpeechController
} from '../utils/speechSilenceWatchdog.js';

/**
 * Hook de dictée vocale continue (Web Speech API) avec coupe-circuit de silence à 15 secondes,
 * auto-relance transparente avant expiration et coupure sur changement d'onglet ou de contexte.
 */
export function useSpeechToText({
  onTranscript,
  lang: propLang,
  resetKey = null,
  silenceTimeoutMs = SILENCE_TIMEOUT_MS
} = {}) {
  const { locale, t } = useTranslation() || {};
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(() => isSpeechRecognitionSupported());
  const [errorMessage, setErrorMessage] = useState(null);

  const onTranscriptRef = useRef(onTranscript);
  const controllerRef = useRef(null);
  const effectiveLang = normalizeSpeechLang(propLang, locale);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    setIsSupported(isSpeechRecognitionSupported());
  }, []);

  const translateSpeechError = useCallback(
    (code) => {
      if (code === 'unsupported') {
        return t?.('voiceDictation.unsupported') || "La reconnaissance vocale n'est pas disponible sur ce navigateur.";
      }
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        return t?.('voiceDictation.micDenied') || "Accès microphone refusé. Veuillez l'autoriser dans votre navigateur.";
      }
      if (code === 'audio-capture') {
        return t?.('voiceDictation.micUnavailable') || "Aucun microphone détecté sur cet appareil.";
      }
      if (code === 'start-failed') {
        return t?.('voiceDictation.startFailed') || "Impossible d'activer le microphone.";
      }
      return t?.('voiceDictation.genericError', { code }) || `Erreur de dictée vocale (${code})`;
    },
    [t]
  );

  const ensureController = useCallback(() => {
    if (!controllerRef.current) {
      controllerRef.current = createContinuousSpeechController({
        lang: effectiveLang,
        silenceTimeoutMs,
        onTranscript: (text) => onTranscriptRef.current?.(text),
        onListeningChange: (active) => setIsListening(active),
        onError: (code) => {
          console.warn('SpeechToText - Erreur :', code);
          setErrorMessage(translateSpeechError(code));
        }
      });
    } else {
      controllerRef.current.setLang(effectiveLang);
    }
    return controllerRef.current;
  }, [effectiveLang, silenceTimeoutMs, translateSpeechError]);

  const stopListening = useCallback(() => {
    controllerRef.current?.stop();
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    setErrorMessage(null);
    const controller = ensureController();
    if (controller.wantsListening()) {
      controller.stop();
      return;
    }
    controller.start(effectiveLang);
  }, [effectiveLang, ensureController]);

  const toggleListening = useCallback(() => {
    const controller = ensureController();
    if (controller.wantsListening() || isListening) {
      controller.stop();
    } else {
      setErrorMessage(null);
      controller.start(effectiveLang);
    }
  }, [effectiveLang, ensureController, isListening]);

  // Coupe-circuit immédiat lors d'un changement de conversation, destinataire ou salon
  const prevResetKeyRef = useRef(resetKey);
  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey;
      controllerRef.current?.stop();
      setIsListening(false);
    }
  }, [resetKey]);

  // Nettoyage complet au démontage réel du composant hôte
  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, []);

  return {
    isListening,
    isSupported,
    errorMessage,
    clearError: () => setErrorMessage(null),
    startListening,
    stopListening,
    toggleListening
  };
}
