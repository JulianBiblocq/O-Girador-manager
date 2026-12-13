import React from 'react';
import CordelCard from '../CordelCard';
import { useTranslation } from '../LanguageContext';

/**
 * Carte des liens externes et espaces de stockage partagés (Dropbox, Framaspace, Drive).
 * Extrait de `SecretariatDocuments.jsx` (protocole anti-monolithe).
 */
export default function SecretariatExternalLinksCard({ formData, handleChange, disabled = false }) {
  const { t } = useTranslation();

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
      <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-3">
        🎛️ {t('lot2.secretariatUi.externalLinksTitle')}
      </h3>
      <div className="flex flex-col gap-4 text-left">
        <div className="flex flex-col gap-1">
          <label htmlFor="secLienRecoltePhotos" className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark flex items-center gap-1.5">
            📷 {t('lot2.secretariatUi.photoCollectLabel')}
          </label>
          <input
            id="secLienRecoltePhotos"
            type="url"
            value={formData.lienRecoltePhotosExternes || formData.lienGoogleFormRecoltePhotos || ''}
            onChange={(e) => {
              handleChange('lienRecoltePhotosExternes', e.target.value);
              handleChange('lienGoogleFormRecoltePhotos', e.target.value);
            }}
            disabled={disabled}
            placeholder={t('lot2.secretariatUi.photoCollectPlaceholder')}
            className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full disabled:opacity-60"
          />
          <p className="text-[9px] text-cordel-master-dark/70 font-semibold mt-0.5">
            {t('lot2.secretariatUi.photoCollectHint')}
          </p>
        </div>

        <div className="flex flex-col gap-1 text-left pt-3 border-t border-dashed border-cordel-master-dark/15">
          <label htmlFor="secLienDepotForum" className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark flex items-center gap-1.5">
            🖼️ {t('lot2.secretariatUi.forumStorageLabel')}
          </label>
          <input
            id="secLienDepotForum"
            type="url"
            value={formData.lienDepotForum || ''}
            onChange={(e) => handleChange('lienDepotForum', e.target.value)}
            disabled={disabled}
            placeholder={t('lot2.secretariatUi.forumStoragePlaceholder')}
            className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full disabled:opacity-60"
          />
          <p className="text-[9px] text-cordel-master-dark/70 font-semibold mt-0.5">
            {t('lot2.secretariatUi.forumStorageHint')}
          </p>
        </div>

        {formData.lienDepotForum && (
          <div className="flex flex-col gap-1 text-left animate-fade-in pl-4 border-l-2 border-[var(--color-cordel-ocre)]">
            <label htmlFor="secConsignesDepotForum" className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark flex items-center gap-1.5">
              📝 {t('lot2.secretariatUi.forumGuideLabel')}
            </label>
            <textarea
              id="secConsignesDepotForum"
              value={formData.consignesDepotForum || ''}
              onChange={(e) => handleChange('consignesDepotForum', e.target.value)}
              disabled={disabled}
              placeholder={t('lot2.secretariatUi.forumGuidePlaceholder')}
              className="theme-input text-xs font-bold p-2 bg-cordel-bg-light w-full min-h-[65px] disabled:opacity-60"
            />
            <p className="text-[9px] text-cordel-master-dark/70 font-semibold mt-0.5">
              {t('lot2.secretariatUi.forumGuideHint')}
            </p>
          </div>
        )}
      </div>
    </CordelCard>
  );
}
