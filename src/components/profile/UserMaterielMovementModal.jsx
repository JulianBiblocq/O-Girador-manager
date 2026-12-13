import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { XiloClose } from '../XiloIcons';

/**
 * Modale de déclaration de mouvement (restitution au local ou transfert à un autre membre)
 * depuis l'espace adhérent « Mon Matériel ».
 */
export default function UserMaterielMovementModal({
  instrument,
  movementType,
  setMovementType,
  movementToUser,
  setMovementToUser,
  movementNote,
  setMovementNote,
  usersList = [],
  loadingUsers = false,
  submitting = false,
  onSubmit,
  onClose,
  t
}) {
  if (!instrument) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
        <CordelCard variant="default" useExtremeBorder={true} className="p-5 flex flex-col gap-4 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="absolute top-3 right-3 text-cordel-master-dark hover:text-cordel-wood cursor-pointer"
          >
            <XiloClose size={14} />
          </button>

          <h3 className="text-sm font-extrabold text-cordel-wood uppercase tracking-wider flex items-center gap-2 border-b border-dashed border-cordel-wood/20 pb-2">
            {t('logistics.declareMovementTitle')}
          </h3>

          <div className="text-xs font-bold text-encre-noire">
            {t('logistics.instrumentLabel')} {instrument.nom}
          </div>

          {instrument.kit && (
            <div className="bg-cordel-ocre/10 border border-cordel-ocre/30 rounded p-2 text-[10px] text-cordel-wood leading-relaxed">
              <span className="font-black">{t('logistics.warningLabel')}</span> {t('logistics.transferFullKitWarning')}{' '}
              <span className="font-bold">{instrument.kit}</span>.
            </div>
          )}

          <form onSubmit={onSubmit} className="flex flex-col gap-3 mt-2">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-cordel-master-dark">
                {t('logistics.movementTypeField')}
              </label>
              <select
                value={movementType}
                onChange={(e) => setMovementType(e.target.value)}
                className="theme-input text-xs font-bold py-1.5"
                disabled={submitting}
              >
                <option value="return_to_local">{t('logistics.returnedInstrumentToLocal')}</option>
                <option value="transfer">{t('logistics.transferredToAnotherMember')}</option>
              </select>
            </div>

            {movementType === 'transfer' && (
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-cordel-master-dark">
                  {t('logistics.targetMemberField')}
                </label>
                <select
                  value={movementToUser}
                  onChange={(e) => setMovementToUser(e.target.value)}
                  className="theme-input text-xs font-bold py-1.5"
                  required
                  disabled={submitting || loadingUsers}
                >
                  <option value="">{t('logistics.chooseMemberPrompt')}</option>
                  {usersList.map((u) => (
                    <option key={u.id} value={u.id}>{u.prenom} {u.nom}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-cordel-master-dark">
                {t('logistics.observationsOptionalField')}
              </label>
              <textarea
                value={movementNote}
                onChange={(e) => setMovementNote(e.target.value)}
                placeholder={t('logistics.observationsPlaceholder')}
                className="theme-input text-xs font-bold py-1.5 resize-none h-16"
                disabled={submitting}
              />
            </div>

            <div className="flex justify-end gap-2 mt-2 pt-3 border-t border-dashed border-cordel-master-dark/15">
              <CordelButton
                type="button"
                variant="default"
                onClick={onClose}
                disabled={submitting}
                className="text-xs px-3 py-1.5"
              >
                {t('logistics.btnCancel')}
              </CordelButton>
              <CordelButton
                type="submit"
                variant="ocre"
                disabled={submitting || (movementType === 'transfer' && !movementToUser)}
                className="text-xs px-4 py-1.5 font-bold"
              >
                {submitting ? t('materielUi.sending') : t('materielUi.btnSendDeclaration')}
              </CordelButton>
            </div>
          </form>
        </CordelCard>
      </div>
    </div>
  );
}
