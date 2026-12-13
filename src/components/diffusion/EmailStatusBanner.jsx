import React from 'react';
import { doc, updateDoc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import { useTranslation } from '../LanguageContext';

/**
 * Consigne une entrée horodatée dans l'historique d'échanges (`exchangeHistory`) d'un dossier Diffusion.
 * Sans identifiant de dossier (relance issue du carnet CRM), aucune écriture n'est effectuée.
 */
export async function recordGigExchangeHistory(gigId, { type, description }) {
  if (!gigId || !description) return;
  try {
    await updateDoc(doc(db, 'gigs_pipeline', gigId), {
      exchangeHistory: arrayUnion({
        type: type || 'email',
        date: new Date().toISOString(),
        description
      }),
      lastContactDate: new Date().toISOString().split('T')[0],
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    console.warn('recordGigExchangeHistory - Historique non mis à jour :', err);
  }
}

/**
 * Bandeau réutilisable de retour non bloquant : statut d'envoi d'e-mail (`statusMessage`)
 * ou retour utilisateur du hook `useFeedbackBanner` (`feedback`), avec détails bruts optionnels.
 */
export default function EmailStatusBanner({ statusMessage = null, feedback = null, showErrorDetails = false, onToggleDetails }) {
  const { t } = useTranslation();
  const message = statusMessage || (feedback && { type: feedback.type, text: feedback.message });
  if (!message) return null;
  const isSuccess = message.type === 'success';
  const isInfo = message.type === 'info';

  return (
    <div
      className={`p-3 rounded border text-xs font-bold flex flex-col gap-1 ${
        isSuccess
          ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
          : isInfo
            ? 'bg-amber-50 border-amber-400 text-amber-900'
            : 'bg-red-50 border-red-400 text-red-900'
      }`}
      role={isSuccess || isInfo ? 'status' : 'alert'}
    >
      <div className="flex items-center justify-between">
        {message.title && <span className="font-extrabold">{message.title}</span>}
        {message.rawError && onToggleDetails && (
          <button type="button" onClick={onToggleDetails} className="text-[9px] underline cursor-pointer text-red-800 font-bold">
            {showErrorDetails ? t('diffusion.common.hideDetails') : t('diffusion.common.showDetails')}
          </button>
        )}
      </div>
      <p className="text-[11px] font-normal leading-relaxed">{message.text || message.message}</p>
      {message.rawError && showErrorDetails && (
        <pre className="p-2 mt-1 bg-stone-900 text-green-400 font-mono text-[10px] rounded overflow-x-auto max-h-36 whitespace-pre-wrap">
          {message.rawError}
        </pre>
      )}
    </div>
  );
}
