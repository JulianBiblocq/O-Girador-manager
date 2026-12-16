import React from 'react';
import CordelButton from '../CordelButton';
import { openAdminSetupGuide } from '../../config/setup-guide';

/**
 * En-tête compact du pôle Configuration donnant accès au Guide de mise en route en 1 clic
 * (strictement masqué en mode Vitrine `public-theme-only`).
 */
export function AssociationSettingsGuideHeader({ mode, t }) {
  if (mode === 'public-theme-only') return null;

  return (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={() => openAdminSetupGuide('carte')}
        className="px-3 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-[5px_8px_6px_7px] border-2 border-encre-noire bg-cordel-bg-light hover:bg-cordel-bg text-cordel-wood shadow-[2px_2px_0px_0px_var(--color-encre-noire)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer transition-all flex items-center gap-1.5"
      >
        <span>📖</span>
        <span>{t('setupGuide.configHeaderBtn')}</span>
      </button>
    </div>
  );
}

/**
 * Barre d'enregistrement fixe en bas d'écran et notification de confirmation Cordel
 * pour les onglets de Configuration et de la Vitrine.
 */
export function AssociationSettingsSaveChrome({
  showSaveBar = true,
  saving = false,
  onSave,
  toastMessage = '',
  t
}) {
  return (
    <>
      {showSaveBar && (
        <>
          <div className="h-24" />
          <div className="fixed bottom-0 left-0 lg:left-60 right-0 z-50 bg-[var(--cordel-bg)] py-3.5 border-t-2 border-encre-noire shadow-[0_-4px_10px_rgba(0,0,0,0.05)] flex justify-center">
            <div className="w-full max-w-none px-4 sm:px-6 lg:px-8">
              <CordelButton
                variant="ocre"
                useExtremeBorder={true}
                onClick={onSave}
                disabled={saving}
                className="w-full py-3 font-bold uppercase tracking-widest text-xs"
              >
                {saving
                  ? (t('vitrine.admin.savingSettings') || t('common.saving') || 'Enregistrement...')
                  : (t('vitrine.admin.saveSettings') || 'Enregistrer la configuration')}
              </CordelButton>
            </div>
          </div>
        </>
      )}

      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[100] bg-[var(--color-cordel-vert)] text-white font-black text-xs px-6 py-3 rounded-lg shadow-[3px_3px_0px_0px_var(--color-encre-noire)] border-2 border-encre-noire flex items-center gap-2.5 select-none animate-fade-in">
          <span className="text-base">✅</span>
          <span>{toastMessage}</span>
        </div>
      )}
    </>
  );
}
