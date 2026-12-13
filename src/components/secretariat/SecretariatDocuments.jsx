import React, { useState } from 'react';
import { useAssociationSettings } from '../../hooks/useAssociationSettings';
import TabDocuments from '../association-settings/TabDocuments';
import SecretariatExternalLinksCard from './SecretariatExternalLinksCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';

/**
 * Composant de gestion des Ressources & Liens de l'association pour le Secrétariat :
 * 1. Chartes associatives, consentements RGPD (droit à l'image) et aptitudes médicales.
 * 2. Liens de stockage et partages externes (photos d'événements, espace partagé du forum).
 */
export default function SecretariatDocuments({ groupId, onBack, initialSubTab = 'chartes', canWrite = false }) {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState(initialSubTab);

  const {
    formData,
    handleChange,
    droitImageFile,
    setDroitImageFile,
    aptitudeMedicaleFile,
    setAptitudeMedicaleFile,
    saving,
    loading,
    toastMessage,
    handleSave
  } = useAssociationSettings(groupId, Boolean(canWrite), onBack, t);

  const isLocked = saving || !canWrite;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-4">
        <div className="animate-spin text-4xl select-none">⏳</div>
        <p className="font-semibold text-xs uppercase tracking-widest text-cordel-master-dark opacity-60">
          {t('lot2.secretariatUi.loadingResources')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 text-left select-none w-full max-w-none">
      {/* En-tête avec fil d'Ariane et bouton retour */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-dashed border-cordel-master-dark/30">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold text-cordel-master-dark uppercase tracking-wider mb-1">
            <span>{t('secretariat.breadcrumbSecretariat')}</span>
            <span>›</span>
            <span className="text-[var(--color-cordel-vert)] dark:text-emerald-400">
              {t('secretariat.breadcrumbResourcesLinks')}
            </span>
          </div>
          <h2 className="text-xl font-black text-cordel-wood uppercase flex items-center gap-2">
            <span>📁</span> {t('secretariat.resourcesSharedTitle')}
          </h2>
          <p className="text-xs text-cordel-master-dark/75 mt-0.5">
            {t('secretariat.resourcesSharedDesc')}
          </p>
        </div>

        {onBack && (
          <CordelButton type="button" onClick={onBack} className="text-xs font-bold">
            ⬅️ {t('secretariat.btnBack')}
          </CordelButton>
        )}
      </div>

      {/* Sélecteur de sous-onglets */}
      <div data-tour="sec-resources-tabs" className="flex gap-2 border-b border-dashed border-cordel-master-dark/20 pb-2 mb-1 select-none">
        <button
          type="button"
          onClick={() => setSubTab('chartes')}
          className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border-2 transition-all cursor-pointer ${
            subTab === 'chartes'
              ? 'bg-[var(--color-cordel-vert)] text-white border-encre-noire shadow-none translate-x-[0.5px] translate-y-[0.5px]'
              : 'bg-cordel-bg text-encre-noire border-encre-noire/30 hover:border-encre-noire shadow-[1.5px_1.5px_0px_0px_var(--theme-shadow,rgba(0,0,0,0.85))]'
          }`}
        >
          📋 {t('secretariat.tabChartersHealth')}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('liens')}
          className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border-2 transition-all cursor-pointer ${
            subTab === 'liens'
              ? 'bg-[var(--color-cordel-vert)] text-white border-encre-noire shadow-none translate-x-[0.5px] translate-y-[0.5px]'
              : 'bg-cordel-bg text-encre-noire border-encre-noire/30 hover:border-encre-noire shadow-[1.5px_1.5px_0px_0px_var(--theme-shadow,rgba(0,0,0,0.85))]'
          }`}
        >
          🔗 {t('secretariat.tabSharedStorageLinks')}
        </button>
      </div>

      {/* Contenu principal */}
      <div data-tour="sec-resources-content" className="flex flex-col gap-4">
        {subTab === 'chartes' ? (
          <TabDocuments
            formData={formData}
            handleChange={canWrite ? handleChange : () => {}}
            droitImageFile={droitImageFile}
            setDroitImageFile={setDroitImageFile}
            aptitudeMedicaleFile={aptitudeMedicaleFile}
            setAptitudeMedicaleFile={setAptitudeMedicaleFile}
            saving={isLocked}
            t={t}
          />
        ) : (
          <SecretariatExternalLinksCard
            formData={formData}
            handleChange={canWrite ? handleChange : () => {}}
            disabled={isLocked}
          />
        )}

        {canWrite && (
          <div data-tour="sec-resources-save" className="flex justify-end pt-3 border-t border-dashed border-cordel-master-dark/20">
            <CordelButton
              type="button"
              variant="vert"
              useExtremeBorder={true}
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2.5 uppercase font-black tracking-wider text-xs shadow-[2px_2px_0px_0px_var(--theme-shadow,rgba(0,0,0,0.85))]"
            >
              {saving ? t('lot2.secretariatUi.savingBtn') : `💾 ${t('lot2.secretariatUi.saveChangesBtn')}`}
            </CordelButton>
          </div>
        )}
      </div>

      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[100] bg-emerald-900 text-white font-black text-xs px-6 py-3 rounded-lg shadow-[3px_3px_0px_0px_var(--theme-shadow,rgba(0,0,0,0.85))] border-2 border-encre-noire flex items-center gap-2.5 select-none animate-fade-in">
          <span className="text-base">✅</span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
