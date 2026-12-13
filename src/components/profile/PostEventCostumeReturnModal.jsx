import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import CostumeReturnStatusOptions from './CostumeReturnStatusOptions';
import { cleanReturnEventUrlParam, submitCostumeReturnDeclaration } from '../../utils/costumeReturnUtils';
import { translateCostumeReturnStatus } from '../../utils/wardrobeDisplayUtils';

/**
 * Modale Cordel permettant aux participants d'un événement de déclarer
 * le statut de retour de leur costume (Rendu au bac, Lavage à domicile ou Retouche nécessaire).
 */
export default function PostEventCostumeReturnModal({
  event,
  userId,
  userEmail,
  groupId = '',
  profileData = null,
  onClose,
  onSuccess
}) {
  const { t, locale } = useTranslation();
  const inscriptions = Array.isArray(event?.inscriptions) ? event.inscriptions : [];
  const currentInscription = inscriptions.find((ins) => {
    if (ins.userId && userId && ins.userId === userId) return true;
    if (ins.email && userEmail && ins.email.toLowerCase() === userEmail.toLowerCase()) return true;
    if (ins.userEmail && userEmail && ins.userEmail.toLowerCase() === userEmail.toLowerCase()) return true;
    return false;
  });

  const existingStatus = currentInscription?.costumeStatus || null;
  const existingNote = currentInscription?.costumeRetoucheNote || '';

  const [selectedStatus, setSelectedStatus] = useState(existingStatus || 'rendu');
  const [retoucheNote, setRetoucheNote] = useState(existingNote);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setSaving(true);
    try {
      const result = await submitCostumeReturnDeclaration({
        event,
        userId,
        userEmail,
        groupId,
        profileData,
        selectedStatus,
        retoucheNote,
        t
      });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      setSuccessMessage(t('wardrobeUi.returnDeclarationSuccess'));
      cleanReturnEventUrlParam();
      if (onSuccess) onSuccess(selectedStatus);
      setTimeout(() => onClose(), 1400);
    } catch (err) {
      console.error("PostEventCostumeReturnModal - Erreur enregistrement :", err);
      setErrorMessage(t('wardrobeUi.returnDeclarationError'));
    } finally {
      setSaving(false);
    }
  };

  const handleModalClose = () => {
    cleanReturnEventUrlParam();
    onClose();
  };

  const eventName = event?.titre || event?.nom || t('wardrobeUi.defaultEventFallback');
  const rawEventDate = event?.dateFin || event?.date || '';
  const dateLocale = locale?.startsWith('pt') ? 'pt-BR' : 'fr-FR';
  const formattedEventDate = rawEventDate
    ? (() => {
        const parsed = new Date(rawEventDate);
        return Number.isNaN(parsed.getTime())
          ? rawEventDate.split('T')[0]
          : parsed.toLocaleDateString(dateLocale);
      })()
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/70 backdrop-blur-xs animate-fadeIn"
      onClick={handleModalClose}
    >
      <div className="w-full max-w-lg select-none" onClick={(e) => e.stopPropagation()}>
        <CordelCard variant="default" useExtremeBorder={true} className="flex flex-col gap-4 max-h-[92vh] overflow-y-auto mt-2 sm:mt-0">
          {/* En-tête Cordel */}
          <div className="flex justify-between items-start gap-3 border-b-2 border-dashed border-cordel-master-dark/25 pb-3">
            <div className="flex-1 min-w-0 pr-2">
              <div className="flex items-center gap-2">
                <span className="text-xl">🎭</span>
                <h3 className="text-base font-heading font-black tracking-wider text-cordel-wood uppercase break-words">
                  {t('costumerie.retourDesCostumes')}
                </h3>
              </div>
              <p className="text-[11px] font-bold text-cordel-master-dark mt-0.5">
                {eventName} {formattedEventDate && `— ${formattedEventDate}`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleModalClose}
              disabled={saving}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -mt-2 rounded-lg text-cordel-master-dark hover:text-cordel-wood hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer shrink-0 select-none touch-manipulation disabled:opacity-50"
              title={t('costumerie.fermer')}
              aria-label={t('common.close')}
            >
              <span className="text-xl font-black leading-none pointer-events-none">✕</span>
            </button>
          </div>

          {/* Rappel d'instruction amicale */}
          <div className="bg-cordel-bg-light/70 border border-dashed border-cordel-master-dark/20 rounded-[6px_10px_8px_12px] p-2.5 text-[11px] font-medium text-encre-noire leading-relaxed">
            {t('costumerie.merciPourTaParticipationA')}
          </div>

          {/* Statut déjà renseigné si existant */}
          {existingStatus && (
            <div className="flex items-center gap-2 p-2 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded text-[11px] font-bold">
              <span>ℹ️</span>
              <span>
                {t('costumerie.statutActuelEnregistre')}{' '}
                <strong className="uppercase">{translateCostumeReturnStatus(existingStatus, t)}</strong>
                {t('costumerie.tuPeuxLeModifierCi')}
              </span>
            </div>
          )}

          {/* Formulaire de choix */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <CostumeReturnStatusOptions
              selectedStatus={selectedStatus}
              onSelectStatus={setSelectedStatus}
              retoucheNote={retoucheNote}
              onChangeRetoucheNote={setRetoucheNote}
              saving={saving}
              t={t}
            />

            {errorMessage && (
              <div className="text-[11px] font-bold text-red-700 bg-red-100/90 border border-red-400 p-2 rounded">
                ⚠️ {errorMessage}
              </div>
            )}
            {successMessage && (
              <div className="text-[11px] font-bold text-emerald-800 bg-emerald-100/90 border border-emerald-400 p-2 rounded">
                ✅ {successMessage}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-dashed border-cordel-master-dark/20 mt-2">
              <CordelButton
                type="button"
                variant="default"
                onClick={handleModalClose}
                disabled={saving}
                className="px-3 py-2 text-xs font-bold uppercase"
              >
                {t('costumerie.fermer')}
              </CordelButton>

              <CordelButton
                type="submit"
                variant={selectedStatus === 'retouche' ? 'danger' : 'vert'}
                disabled={saving}
                className="px-4 py-2 text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
              >
                {saving ? t('common.saving') : t('wardrobeUi.submitReturnDeclarationBtn')}
              </CordelButton>
            </div>
          </form>
        </CordelCard>
      </div>
    </div>
  );
}
