import React, { useState, useRef } from 'react';
import useConfirm from '../../../hooks/useConfirm';
import useModalEscape from '../../../hooks/useModalEscape';
import { useCommissionEditForm } from '../../../hooks/useCommissionEditForm';
import { useTranslation } from '../../LanguageContext';
import CommissionBasicInfoFields from './CommissionBasicInfoFields';
import CommissionJalonsSection from './CommissionJalonsSection';
import CommissionBudgetSection from './CommissionBudgetSection';
import CommissionBenevolesSection from './CommissionBenevolesSection';
import CommissionMaterielSection from './CommissionMaterielSection';
import CommissionVaralAction from './CommissionVaralAction';
import { MODULES_COMMISSION_DISPONIBLES, getCommissionModuleLabel } from './commissionUtils';

/**
 * Modale d'édition modulaire d'une commission (Bloc 1 & 2).
 * État verrouillé par identifiant scalaire (initializedKeyRef) + brouillon local anti-perte.
 */
export default function CommissionEditModal({
  commission = null, commissionKey = null, event = null, groupId = null, allUsers = [],
  usersMap = {}, canArbitrate = false, isOpen, onClose, onSave, onDelete
}) {
  const { t } = useTranslation();
  const isEditing = Boolean(commission?.id);
  const backdropMouseDownRef = useRef(false);

  const {
    formData, setFormData, clearDraft, isDraftRestored, discardRestoredDraft
  } = useCommissionEditForm({ commission, eventId: event?.id || null, commissionKey });

  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const confirm = useConfirm();

  useModalEscape(isOpen, onClose, isSaving);

  if (!isOpen) return null;

  const toggleModule = (modId) => {
    setFormData((prev) => {
      const active = prev.modulesActifs.includes(modId);
      return {
        ...prev,
        modulesActifs: active ? prev.modulesActifs.filter((m) => m !== modId) : [...prev.modulesActifs, modId]
      };
    });
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: t('eventCommissionsUi.editModalDeleteTitle'),
      message: t('eventCommissionsUi.editModalDeleteMsg'),
      confirmLabel: t('eventCommissionsUi.editModalDeleteBtn'),
      cancelLabel: t('eventCommissionsUi.editModalCancelBtn'),
      variant: 'danger'
    });
    if (!ok) return;

    try {
      setIsSaving(true);
      if (onDelete) await onDelete(commission.id);
      clearDraft();
      onClose();
    } catch (err) {
      console.error('Erreur suppression commission:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.titre.trim()) return;

    try {
      setIsSaving(true);
      await onSave(formData);
      clearDraft();
      setToastMessage(t('eventCommissionsUi.editModalSaveSuccess'));
      setTimeout(() => {
        setToastMessage('');
        onClose();
      }, 700);
    } catch (err) {
      console.error('Erreur enregistrement commission:', err);
      setToastMessage(t('eventCommissionsUi.editModalSaveError'));
    } finally {
      setIsSaving(false);
    }
  };

  const effectiveGroupId = groupId || event?.groupId || null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-3 bg-black/60 backdrop-blur-xs select-none overflow-y-auto"
      onMouseDown={(e) => { backdropMouseDownRef.current = (e.target === e.currentTarget); }}
      onClick={(e) => {
        if (!e.target || !e.target.isConnected) return;
        if (backdropMouseDownRef.current && e.target === e.currentTarget) onClose();
        backdropMouseDownRef.current = false;
      }}
    >
      <div
        className="w-full max-w-2xl bg-cordel-bg-light border-0 sm:border-2 border-encre-noire rounded-none sm:rounded-[8px_12px_7px_10px] shadow-none sm:shadow-[4px_4px_0px_0px_#181716] flex flex-col h-full sm:h-auto max-h-[100dvh] sm:max-h-[90dvh] overflow-hidden my-auto select-text"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête */}
        <div className="shrink-0 px-4 py-3 border-b-2 border-encre-noire bg-cordel-bg flex items-center justify-between select-none">
          <div className="flex items-center gap-2">
            <span className="text-xl">{formData.icone}</span>
            <h3 className="text-sm font-black uppercase text-encre-noire">
              {isEditing
                ? t('eventCommissionsUi.editModalEditHeader', { title: formData.titre })
                : t('eventCommissionsUi.editModalCreateHeader')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-500 hover:text-black font-black text-sm shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 flex flex-col gap-4 text-xs select-text">
            {isDraftRestored && (
              <div className="px-3 py-1.5 rounded bg-amber-50 border border-[var(--color-cordel-ocre)] text-amber-950 text-[11px] font-bold flex items-center justify-between gap-2">
                <span>💾 {t('eventCommissionsUi.editModalDraftRestored')}</span>
                <button type="button" onClick={discardRestoredDraft} className="underline text-[10px] font-black uppercase cursor-pointer">
                  {t('eventCommissionsUi.editModalDiscardDraft')}
                </button>
              </div>
            )}

            {toastMessage && (
              <div className="p-2 rounded bg-cordel-bg border border-encre-noire font-black text-center text-xs">{toastMessage}</div>
            )}

            <CommissionBasicInfoFields formData={formData} setFormData={setFormData} allUsers={allUsers} />

            {/* Tiroirs d'activation des modules */}
            <div className="flex flex-col gap-1.5 pt-2 border-t border-encre-noire/10">
              <label className="font-bold uppercase text-[10px] text-stone-600">
                {t('eventCommissionsUi.editModalModulesLabel')}
              </label>
              <div className="flex flex-wrap gap-2">
                {MODULES_COMMISSION_DISPONIBLES.filter((m) => m.id !== 'fiches').map((m) => {
                  const isActive = formData.modulesActifs.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleModule(m.id)}
                      className={`px-2.5 py-1 rounded font-bold border flex items-center gap-1.5 ${
                        isActive ? 'bg-[var(--color-cordel-vert)] text-white border-encre-noire shadow-xs' : 'bg-stone-100 text-stone-600 border-stone-300'
                      }`}
                    >
                      <span>{m.icone}</span>
                      <span>{getCommissionModuleLabel(m, t)}</span>
                      <span>{isActive ? '✓' : '+'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {formData.modulesActifs.includes('jalons') && (
              <CommissionJalonsSection
                jalons={formData.jalons}
                onChangeJalons={(next) => setFormData((prev) => ({ ...prev, jalons: next }))}
                usersMap={usersMap}
              />
            )}
            {formData.modulesActifs.includes('budget') && (
              <CommissionBudgetSection
                budget={formData.budget}
                onChangeBudget={(next) => setFormData((prev) => ({ ...prev, budget: next }))}
                canArbitrate={canArbitrate}
                groupId={effectiveGroupId}
              />
            )}
            {formData.modulesActifs.includes('benevoles') && (
              <CommissionBenevolesSection
                commission={commission}
                event={event}
                creneaux={formData.creneauxBenevoles}
                onChangeCreneaux={(next) => setFormData((prev) => ({ ...prev, creneauxBenevoles: next }))}
                usersMap={usersMap}
              />
            )}
            {formData.modulesActifs.includes('materiel') && (
              <CommissionMaterielSection
                besoins={formData.besoinsMateriel}
                onChangeBesoins={(next) => setFormData((prev) => ({ ...prev, besoinsMateriel: next }))}
              />
            )}

            {isEditing && event && (
              <div className="pt-1">
                <CommissionVaralAction event={event} commission={commission} usersMap={usersMap} groupId={effectiveGroupId} variant="full" />
              </div>
            )}
          </div>

          <div className="shrink-0 p-3 sm:p-4 border-t-2 border-dashed border-encre-noire/20 bg-[var(--theme-bg)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 pb-[max(env(safe-area-inset-bottom),1rem)]">
            <div className="w-full sm:w-auto">
              {isEditing && onDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isSaving}
                  className="w-full sm:w-auto px-2.5 py-1.5 rounded font-black text-xs text-[var(--color-cordel-rouge)] hover:bg-rose-50 border border-transparent hover:border-[var(--color-cordel-rouge)]/30 transition-colors cursor-pointer text-center"
                >
                  🗑️ {t('eventCommissionsUi.editModalDeleteAction')}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 justify-end w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-initial px-3 py-1.5 rounded border border-stone-300 font-bold bg-white text-stone-700 hover:bg-stone-50 cursor-pointer text-center"
              >
                {t('eventCommissionsUi.editModalCancelBtn')}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving || !formData.titre.trim()}
                className="flex-1 sm:flex-initial px-4 py-1.5 font-black rounded border border-encre-noire bg-[var(--color-cordel-vert)] text-white hover:opacity-90 disabled:opacity-40 shadow-xs cursor-pointer text-center"
              >
                {isSaving ? t('eventCommissionsUi.editModalSaving') : t('eventCommissionsUi.editModalSaveAction')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
