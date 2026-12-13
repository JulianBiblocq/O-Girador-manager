import { useEffect, useRef } from 'react';
import { useSpeechToText } from '../../hooks/useSpeechToText';
import { useTranslation } from '../LanguageContext';

/**
 * Bouton réutilisable de dictée vocale continue (Speech-to-Text) au style Cordel.
 * Supporte un contrôleur partagé (`speech`) pour persister quand un menu flottant se ferme,
 * ou un fonctionnement autonome avec `stopSignal` / `resetKey` / `disabled`.
 */
export default function VoiceDictationButton({
  onTranscript,
  speech = null,
  stopSignal = 0,
  resetKey = null,
  className = '',
  size = 'md',
  disabled = false,
  title = ''
}) {
  const { t } = useTranslation() || {};
  const internalSpeech = useSpeechToText({
    onTranscript: speech ? undefined : onTranscript,
    resetKey: speech ? null : resetKey
  });

  const activeSpeech = speech || internalSpeech;
  const {
    isListening,
    isSupported,
    errorMessage,
    clearError,
    stopListening,
    toggleListening
  } = activeSpeech;

  // Coupe-circuit immédiat sur signal parent (envoi / fermeture) ou désactivation du champ
  const prevSignalRef = useRef(stopSignal);
  useEffect(() => {
    if (!speech && prevSignalRef.current !== stopSignal) {
      prevSignalRef.current = stopSignal;
      stopListening();
    }
  }, [speech, stopSignal, stopListening]);

  useEffect(() => {
    if (!speech && disabled && isListening) {
      stopListening();
    }
  }, [speech, disabled, isListening, stopListening]);

  // Effacement automatique du message d'erreur après 4 secondes
  useEffect(() => {
    if (!errorMessage) return undefined;
    const timer = setTimeout(() => clearError(), 4000);
    return () => clearTimeout(timer);
  }, [errorMessage, clearError]);

  if (!isSupported) return null;

  const isSmall = size === 'sm';
  const defaultTitle = title || t?.('voiceDictation.startTitle') || 'Dicter le texte à la voix';
  const listeningTitle = t?.('voiceDictation.listeningStopTitle') || 'Dictée continue en cours... Cliquez pour stopper';

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={toggleListening}
        disabled={disabled && !isListening}
        className={`${
          isSmall ? 'w-7 h-7 text-xs' : 'w-9 h-[38px] text-sm'
        } flex items-center justify-center rounded border-2 transition-all cursor-pointer shrink-0 select-none ${
          isListening
            ? 'bg-[var(--color-cordel-rouge,#8b2a1a)] text-white border-encre-noire animate-pulse shadow-md ring-2 ring-red-400'
            : 'bg-cordel-bg hover:bg-white text-encre-noire border-encre-noire/40'
        } ${disabled && !isListening ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
        title={isListening ? listeningTitle : defaultTitle}
        aria-label={isListening ? (t?.('voiceDictation.stopAria') || 'Arrêter la dictée vocale') : (t?.('voiceDictation.startAria') || 'Démarrer la dictée vocale')}
        aria-pressed={isListening}
      >
        {isListening ? (
          <span className="relative flex items-center justify-center">
            <span className="animate-ping absolute inline-flex h-3 w-3 rounded-full bg-white opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
          </span>
        ) : (
          <span>🎙️</span>
        )}
      </button>

      {errorMessage && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 px-2 py-1 bg-stone-900 text-white text-[10px] font-bold rounded shadow-lg whitespace-nowrap border border-white/20 animate-fade-in">
          ⚠️ {errorMessage}
        </div>
      )}
    </div>
  );
}
