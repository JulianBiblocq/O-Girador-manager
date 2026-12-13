import React, { useState } from 'react';
import CordelButton from '../CordelButton';

/**
 * Formulaire d'ajout d'une corde personnalisée du Varal.
 * Extrait de `TabDocuments.jsx` (protocole anti-monolithe).
 */
export default function VaralCategoryAddForm({ onAddCategory, saving, t }) {
  const [newCatName, setNewCatName] = useState('');
  const [newCatUpload, setNewCatUpload] = useState(false);
  const [newCatUploadUrl, setNewCatUploadUrl] = useState('');
  const [newCatArchive, setNewCatArchive] = useState(false);

  const handleSubmit = () => {
    if (!newCatName.trim() || saving) return;
    onAddCategory({
      id: `cat_${Date.now()}`,
      nom: newCatName.trim(),
      actif: true,
      activerUploadPublic: newCatUpload,
      lienUploadPublic: newCatUpload ? newCatUploadUrl.trim() : '',
      activerOpaciteArchive: newCatArchive
    });
    setNewCatName('');
    setNewCatUpload(false);
    setNewCatUploadUrl('');
    setNewCatArchive(false);
  };

  return (
    <div className="flex flex-col gap-3 pb-3 border-b border-dashed border-cordel-master-dark/15 text-xs text-left">
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
            {t('settings.communication.tabDocuments.nomDeLaCategorieEx')}
          </label>
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            disabled={saving}
            placeholder={t('documents.varalSettingsNamePlaceholder')}
            className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full disabled:opacity-60"
          />
        </div>

        <div className="flex flex-col gap-1 mt-1">
          <label className="flex items-center gap-2 font-bold text-[10px] cursor-pointer">
            <input
              type="checkbox"
              checked={newCatUpload}
              onChange={(e) => setNewCatUpload(e.target.checked)}
              disabled={saving}
              className="scale-95 cursor-pointer"
            />
            <span>{t('settings.communication.tabDocuments.activerLUploadPublicLien')}</span>
          </label>
          {newCatUpload && (
            <input
              type="url"
              value={newCatUploadUrl}
              onChange={(e) => setNewCatUploadUrl(e.target.value)}
              disabled={saving}
              placeholder={t('documents.varalSettingsUploadUrlLabel')}
              className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full mt-1.5 disabled:opacity-60"
            />
          )}
        </div>

        <div className="flex flex-col gap-1 mt-1">
          <label className="flex items-center gap-2 font-bold text-[10px] cursor-pointer">
            <input
              type="checkbox"
              checked={newCatArchive}
              onChange={(e) => setNewCatArchive(e.target.checked)}
              disabled={saving}
              className="scale-95 cursor-pointer"
            />
            <span>{t('settings.communication.tabDocuments.archiverVisuellementOpaciteReduiteSi')}</span>
          </label>
        </div>
      </div>

      <div className="flex justify-end mt-1">
        <CordelButton
          type="button"
          variant="ocre"
          useExtremeBorder={true}
          onClick={handleSubmit}
          disabled={saving || !newCatName.trim() || (newCatUpload && !newCatUploadUrl.trim())}
          className="py-1.5 text-[10px] px-3 uppercase tracking-widest font-black shrink-0"
        >
          {t('settings.communication.tabDocuments.ajouter')}
        </CordelButton>
      </div>
    </div>
  );
}
