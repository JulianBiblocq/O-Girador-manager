/**
 * Utilitaires purs pour la rédaction de comptes-rendus de réunion :
 * - Résolution du collège de validateurs (tous présents, par badges, nominatif)
 * - Contrôleur Web Speech API continu avec watchdog silence 15 s & visibilitychange
 * - Formatage de date FR/PT-BR
 */

import { getEffectiveMemberTags, getCanonicalTagKey, isMemberCaOrBureau } from './memberUtils.js';
import {
  SILENCE_TIMEOUT_MS,
  isSpeechRecognitionSupported,
  createContinuousSpeechController
} from './speechSilenceWatchdog.js';

/**
 * Résout la liste des validateurs désignés avant la soumission d'un compte-rendu.
 */
export function resolveReportValidators({
  validationMode,
  presents = [],
  selectedValidationTags = [],
  selectedCustomUserIds = [],
  members = [],
  fallbackName = 'Membre'
}) {
  if (validationMode === 'present_by_tags') {
    if (selectedValidationTags.length === 0) return [];
    return presents
      .filter((p) => {
        const memberProfile = members.find((m) => (m.id || m.uid) === p.userId) || { uid: p.userId, displayName: p.userName };
        const effTags = getEffectiveMemberTags(memberProfile);
        const allMemberTags = [...effTags, ...(Array.isArray(memberProfile.tags) ? memberProfile.tags : [])];

        return selectedValidationTags.some((selTag) => {
          const selCanonical = getCanonicalTagKey(selTag);
          if ((selCanonical === 'ca' || selCanonical === 'bureau') && isMemberCaOrBureau(memberProfile)) {
            return true;
          }
          return allMemberTags.some((tag) => {
            const tCanonical = getCanonicalTagKey(tag);
            const tRaw = typeof tag === 'object' ? (tag.nomM || tag.label || tag.nom || tag.id || '') : String(tag);
            const selRaw = typeof selTag === 'object' ? (selTag.nomM || selTag.label || selTag.nom || selTag.id || '') : String(selTag);
            return (tCanonical && tCanonical === selCanonical) || tRaw.toLowerCase().trim() === selRaw.toLowerCase().trim();
          });
        });
      })
      .map((p) => ({ uid: p.userId, displayName: p.userName || fallbackName }));
  }

  if (validationMode === 'custom_users') {
    return presents
      .filter((p) => selectedCustomUserIds.includes(p.userId))
      .map((p) => ({ uid: p.userId, displayName: p.userName || fallbackName }));
  }

  return presents.map((p) => ({ uid: p.userId, displayName: p.userName || fallbackName }));
}

/**
 * Résout le collège effectif des validateurs lors de la phase de relecture
 * (avec rétrocompatibilité si `compteRenduValidators` est absent).
 */
export function resolveEffectiveReportValidators(eventValidators, presents = [], fallbackName = 'Membre') {
  if (Array.isArray(eventValidators) && eventValidators.length > 0) {
    return eventValidators.map((v) => {
      if (typeof v === 'object' && v.uid) {
        return { uid: v.uid, displayName: v.displayName || v.userName || fallbackName };
      }
      const found = presents.find((p) => p.userId === v);
      return { uid: v, displayName: found ? found.userName : fallbackName };
    });
  }
  return presents.map((p) => ({ uid: p.userId, displayName: p.userName || fallbackName }));
}

/**
 * Instancie une session continue Web Speech API pour dicter les notes d'un point d'ordre du jour,
 * dotée du coupe-circuit de silence à 15 s, auto-relance transparente et coupure `visibilitychange`.
 */
export function startSpeechRecognitionSession({
  lang = 'fr-FR',
  onStart,
  onError,
  onEnd,
  onFinalTranscript,
  silenceTimeoutMs = SILENCE_TIMEOUT_MS
}) {
  if (!isSpeechRecognitionSupported()) {
    return { supported: false, recognition: null };
  }

  let started = false;
  const controller = createContinuousSpeechController({
    lang,
    silenceTimeoutMs,
    onTranscript: (finalTranscript) => {
      if (finalTranscript) onFinalTranscript?.(finalTranscript);
    },
    onListeningChange: (active) => {
      if (active && !started) {
        started = true;
        onStart?.();
      } else if (!active && started) {
        started = false;
        onEnd?.();
      }
    },
    onError: (code, rawEvent) => onError?.(rawEvent || { error: code })
  });

  const ok = controller.start(lang);
  return { supported: ok, recognition: ok ? controller : null };
}

/**
 * Formate une date ISO en JJ/MM/AAAA.
 */
export function formatReportDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${d.getFullYear()}`;
}
