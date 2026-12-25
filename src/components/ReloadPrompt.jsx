import React, { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useTranslation } from './LanguageContext';
import CordelButton from './CordelButton';
import { isCaptureMode } from '../utils/captureModeUtils';

/**
 * ReloadPrompt component using virtual:pwa-register to detect SW updates
 * and prompt the user to force reload and récupérer the latest files.
 */
export default function ReloadPrompt() {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        return sessionStorage.getItem('pwa_update_dismissed') === 'true';
      } catch {
        return false;
      }
    }
    return false;
  });

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      if (r) {
        // Vérification périodique des mises à jour (toutes les heures)
        setInterval(() => {
          r.update();
        }, 60 * 60 * 1000);
      }
    },
    onRegisterError(error) {
      console.error('ReloadPrompt - Erreur enregistrement SW :', error);
    },
  });

  const [isUpdating, setIsUpdating] = useState(false);

  if (!needRefresh || dismissed || isCaptureMode()) return null;

  const handleClose = () => {
    setNeedRefresh(false);
    setDismissed(true);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('pwa_update_dismissed', 'true');
    }
  };

  const handleUpdate = () => {
    setIsUpdating(true);
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('pwa_update_dismissed');
    }
    try {
      updateServiceWorker(true);
    } catch (err) {
      console.error("ReloadPrompt - Erreur mise à jour service worker :", err);
    }
    
    // Sécurité : rechargement forcé si le contrôleur n'a pas déclenché de rechargement automatique
    setTimeout(() => {
      try {
        window.location.reload();
      } catch (reloadErr) {
        console.error("ReloadPrompt - Échec du rechargement :", reloadErr);
        setIsUpdating(false);
      }
    }, 2000);
  };

  return (
    <div 
      className="fixed bottom-4 right-4 z-[9999] max-w-sm w-[90%] sm:w-80 p-4 bg-[var(--cordel-bg)] text-[var(--cordel-text)] border-4 border-[var(--cordel-border)] rounded-[8px_12px_9px_11px] shadow-[4px_4px_0px_0px_var(--cordel-shadow-color)] flex flex-col gap-3 text-left font-sans animate-fade-in"
      role="alert"
      aria-live="assertive"
    >
      <div className="flex flex-col gap-1.5">
        <span className="font-extrabold text-sm text-cordel-wood uppercase tracking-wider">
          {t('pwa.newVersion')}
        </span>
        <span className="text-[10px] opacity-75 font-semibold leading-relaxed">
          {t('pwa.newVersionDesc') || 'Une mise à jour est disponible pour cette application. Cliquez pour charger les nouveautés.'}
        </span>
      </div>
      <div className="flex gap-2 justify-end items-center">
        <button
          type="button"
          onClick={handleClose}
          className="theme-btn px-3 py-1.5 text-xs font-bold rounded-[4px_6px_3px_5px] border border-[var(--cordel-border)]/20 shadow-[1px_1px_0px_0px_rgba(0,0,0,0.15)] hover:brightness-95 cursor-pointer bg-[var(--cordel-master-bg)] text-[var(--cordel-text)] transition-all"
        >
          {t('common.close')}
        </button>
        <CordelButton
          variant="ocre"
          useExtremeBorder={false}
          onClick={handleUpdate}
          disabled={isUpdating}
          className="text-xs font-black px-4 py-1.5 uppercase tracking-wider flex items-center gap-1.5"
        >
          {isUpdating ? (
            <>⏳ {t('pwa.updating') || 'Chargement...'}</>
          ) : (
            t('pwa.updateBtn') || 'Mettre à jour'
          )}
        </CordelButton>
      </div>
    </div>
  );
}
