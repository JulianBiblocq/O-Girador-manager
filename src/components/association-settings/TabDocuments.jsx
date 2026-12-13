import React from 'react';
import CordelCard from '../CordelCard';
import useConfirm from '../../hooks/useConfirm';
import { useTranslation } from '../LanguageContext';
import RgpdAndHealthDocumentsCard from './RgpdAndHealthDocumentsCard';
import VaralCategoryAddForm from './VaralCategoryAddForm';

export default function TabDocuments({
  formData,
  handleChange,
  droitImageFile,
  setDroitImageFile,
  aptitudeMedicaleFile,
  setAptitudeMedicaleFile,
  saving,
  t: propT
}) {
  const { t: contextT } = useTranslation();
  const t = propT || contextT;
  const { confirm } = useConfirm();
  const {
    demanderDroitImage = false,
    droitImageDocUrl = '',
    demanderAttestationSante = false,
    aptitudeMedicaleDocUrl = '',
    varalCategories = []
  } = formData;

  const handleAddCategory = (newCat) => {
    handleChange('varalCategories', [...varalCategories, newCat]);
  };

  const handleToggleCategoryActive = (id, newActiveState) => {
    const updated = varalCategories.map(c => 
      c.id === id ? { ...c, actif: newActiveState } : c
    );
    handleChange('varalCategories', updated);
  };

  const handleRemoveCategory = async (id) => {
    const msg = t?.('documents.varalSettingsRemoveConfirm') || "Êtes-vous sûr de vouloir supprimer cette corde ? Les documents liés ne seront pas supprimés mais n'auront plus de catégorie associée.";
    const isOk = await confirm({
      title: t('settings.communication.tabDocuments.supprimerLaCorde'),
      message: msg,
      confirmText: t('common.yesDelete') || "Oui, supprimer",
      cancelText: t('common.cancel') || "Annuler",
      variant: "danger"
    });
    if (isOk) {
      handleChange('varalCategories', varalCategories.filter(c => c.id !== id));
    }
  };

  return (
    <>
      <RgpdAndHealthDocumentsCard
        demanderDroitImage={demanderDroitImage}
        droitImageDocUrl={droitImageDocUrl}
        droitImageFile={droitImageFile}
        setDroitImageFile={setDroitImageFile}
        demanderAttestationSante={demanderAttestationSante}
        aptitudeMedicaleDocUrl={aptitudeMedicaleDocUrl}
        aptitudeMedicaleFile={aptitudeMedicaleFile}
        setAptitudeMedicaleFile={setAptitudeMedicaleFile}
        handleChange={handleChange}
        saving={saving}
        t={t}
      />

      <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5 mt-4">
        <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-3">
          🔗 {t('settings.communication.tabDocuments.categoriesDuVaralFils')}
        </h3>
      
        <VaralCategoryAddForm onAddCategory={handleAddCategory} saving={saving} t={t} />

        {/* Display list of configured categories */}
        <div className="flex flex-col gap-2 mt-3 text-left">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cordel-master-dark mb-1">
            {t('settings.communication.tabDocuments.cordesConfigurees')}
          </span>
          {varalCategories.length === 0 ? (
            <span className="text-[10px] italic opacity-60">
              {t('settings.communication.tabDocuments.aucuneCategorieConfiguree')}
            </span>
          ) : (
            <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-1">
              {varalCategories.map((cat) => (
                <div 
                  key={cat.id}
                  className="border border-encre-noire/15 p-2.5 rounded bg-white/40 dark:bg-black/10 flex justify-between items-center text-xs text-left"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-extrabold text-encre-noire">{cat.nom}</span>
                    <div className="flex flex-wrap gap-1.5 mt-1 text-[8px] font-black uppercase text-cordel-wood">
                      {cat.activerUploadPublic && (
                        <span className="px-1 bg-blue-100 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400 rounded-sm">
                          {t('settings.communication.tabDocuments.public')}
                        </span>
                      )}
                      {cat.activerOpaciteArchive && (
                        <span className="px-1 bg-purple-100 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400 rounded-sm">
                          {t('settings.communication.tabDocuments.opaciteArchive')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 cursor-pointer select-none">
                      <input 
                        type="checkbox"
                        checked={cat.actif !== false}
                        onChange={(e) => handleToggleCategoryActive(cat.id, e.target.checked)}
                        disabled={saving}
                        className="w-4 h-4 rounded cursor-pointer accent-[var(--color-cordel-vert,#2d6a4f)]"
                      />
                      <span className={`text-[10px] font-bold ${cat.actif !== false ? 'text-[var(--color-cordel-vert,#2d6a4f)] font-black' : 'text-cordel-master-dark/60 italic'}`}>
                        {/* Afficher cette corde */}
                        {cat.actif !== false ? t('settings.communication.tabDocuments.afficherCetteCorde') : t('settings.communication.tabDocuments.cordeMasquee')}
                      </span>
                    </label>
                    <button 
                      type="button"
                      onClick={() => handleRemoveCategory(cat.id)}
                      disabled={saving}
                      className="text-xs hover:text-red-500 font-bold px-2 py-1 cursor-pointer select-none disabled:opacity-40 disabled:cursor-not-allowed"
                      title={t('settings.communication.tabDocuments.supprimer')}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CordelCard>
    </>
  );
}
