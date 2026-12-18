import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';
import CordelButton from '../CordelButton';
import StudioAdminChipSection from './StudioAdminChipSection';

/**
 * Panneau d'administration rapide du Studio Social (hashtags, lexique et mentions).
 * Extrait de `StudioSocial.jsx` (protocole anti-monolithe).
 */
export default function StudioSocialAdminConfigPanel({
  availableSocialTags = [], studioLexique = [], studioMentions = [],
  onAddSocialTag, onUpdateSocialTag, onDeleteSocialTag,
  onAddLexiqueTerm, onDeleteLexiqueTerm, onAddMention, onDeleteMention, onNavigateToLexique
}) {
  const { t } = useTranslation();
  const [newSocialTag, setNewSocialTag] = useState('');
  const [editingTagIdx, setEditingTagIdx] = useState(null);
  const [editingTagValue, setEditingTagValue] = useState('');

  const submitTag = async (e) => {
    e.preventDefault();
    const ok = await onAddSocialTag(newSocialTag);
    if (ok) setNewSocialTag('');
  };

  const startTagEdit = (idx, tagStr) => {
    setEditingTagIdx(idx);
    setEditingTagValue(tagStr);
  };

  const cancelTagEdit = () => {
    setEditingTagIdx(null);
    setEditingTagValue('');
  };

  const submitTagEdit = async (idx) => {
    const ok = await onUpdateSocialTag(idx, editingTagValue);
    if (ok) cancelTagEdit();
  };

  const lexiqueItems = studioLexique
    .map((term, idx) => {
      const isObj = typeof term === 'object' && term !== null;
      const label = isObj ? (term.preferred || term.recommande || term.term || '') : String(term || '');
      return label ? { key: isObj ? (term.id || label || idx) : `${label}-${idx}`, label, raw: term } : null;
    })
    .filter(Boolean);

  const mentionItems = studioMentions
    .map((mention, idx) => {
      const isObj = typeof mention === 'object' && mention !== null;
      const handle = isObj ? (mention.handle || '') : String(mention || '');
      const label = isObj && mention.label ? mention.label : handle;
      if (!handle && !label) return null;
      const subLabel = isObj && mention.label && mention.handle && mention.label !== mention.handle ? handle : '';
      return { key: isObj ? (mention.id || handle || idx) : `${handle}-${idx}`, label, subLabel, raw: mention };
    })
    .filter(Boolean);

  return (
    <div className="mt-2 pt-3.5 border-t border-dashed border-cordel-master-dark/15 flex flex-col gap-3">
      {onNavigateToLexique && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-amber-50/80 border border-amber-800/30 rounded text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-base">⚙️</span>
            <span className="font-bold text-amber-950">{t('studio.communication.gestionCompleteDuLexiqueMentions')}</span>
          </div>
          <CordelButton variant="ocre" size="small" onClick={onNavigateToLexique} className="text-[10px] font-black uppercase tracking-wider py-1 px-2.5">
            {t('studio.communication.ouvrirLOngletLexique')}
          </CordelButton>
        </div>
      )}

      {/* 1. Gestion des hashtags par défaut */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[10px] uppercase font-bold tracking-wider text-cordel-wood">
          {t('studio.communication.hashtagsParDefautDeL')}
        </span>
        <div className="flex gap-1.5 flex-wrap items-center">
          {availableSocialTags.map((tag, idx) => {
            const isEditing = editingTagIdx === idx;
            const tagStr = typeof tag === 'string' ? tag : (tag?.tag || tag?.label || String(tag));
            return (
              <div key={idx} className="flex items-center gap-1 bg-cordel-bg-light border border-encre-noire/35 px-2 py-0.5 rounded text-[11px]">
                {isEditing ? (
                  <div className="flex items-center gap-1 select-none">
                    <input type="text" value={editingTagValue} onChange={(e) => setEditingTagValue(e.target.value)} className="border border-encre-noire px-1 py-0.5 rounded text-[10px] w-24 bg-white" />
                    <button type="button" onClick={() => submitTagEdit(idx)} className="text-[var(--color-cordel-vert,#2d6a4f)] font-extrabold" title={t('studio.communication.enregistrer')}>✓</button>
                    <button type="button" onClick={cancelTagEdit} className="text-neutral-500 font-bold" title={t('studio.communication.annuler')}>✕</button>
                  </div>
                ) : (
                  <>
                    <span className="font-bold text-encre-noire">{tagStr}</span>
                    <button type="button" onClick={() => startTagEdit(idx, tagStr)} className="text-cordel-wood font-semibold ml-1 cursor-pointer" title={t('studio.communication.modifier')}>✏️</button>
                    <button type="button" onClick={() => onDeleteSocialTag(tagStr)} className="text-[var(--color-cordel-rouge,#8b2a1a)] font-bold ml-0.5 cursor-pointer" title={t('studio.communication.supprimer')}>✕</button>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <form onSubmit={submitTag} className="flex gap-2 mt-1 items-center">
          <input type="text" placeholder={t('studio.communication.nouveauTagExMusique')} value={newSocialTag} onChange={(e) => setNewSocialTag(e.target.value)} className="theme-input text-xs py-1 px-2 flex-1" />
          <button type="submit" disabled={!newSocialTag.trim()} className="text-[10px] font-black uppercase tracking-wider bg-cordel-secondary text-white px-3 py-1.5 rounded-[4px] border border-encre-noire cursor-pointer hover:brightness-95 disabled:opacity-50">
            {t('studio.communication.ajouterTag')}
          </button>
        </form>
      </div>

      {/* 2. Gestion du lexique rapide */}
      <StudioAdminChipSection
        title={t('studio.communication.lexiqueDInsertionRapidePersonnalisable')}
        titleClass="text-amber-900"
        chipClass="bg-amber-50 border-amber-900/30"
        textClass="text-amber-950"
        items={lexiqueItems}
        placeholder={t('studio.communication.nouveauMotExMaracatu')}
        buttonLabel={t('studio.communication.ajouterMot')}
        buttonClass="bg-amber-800"
        onAdd={onAddLexiqueTerm}
        onDelete={onDeleteLexiqueTerm}
        deleteTitle={t('studio.communication.supprimer')}
      />

      {/* 3. Gestion des mentions sociales */}
      <StudioAdminChipSection
        title={t('studio.communication.mentionsDeComptesPersonnalisablesAdmin')}
        titleClass="text-blue-900"
        chipClass="bg-blue-50 border-blue-900/30"
        textClass="text-blue-950"
        items={mentionItems}
        placeholder={t('studio.communication.nouvelleMentionExNom_partenaire')}
        buttonLabel={t('studio.communication.ajouterMention')}
        buttonClass="bg-blue-900"
        onAdd={onAddMention}
        onDelete={onDeleteMention}
        deleteTitle={t('studio.communication.supprimer')}
      />
    </div>
  );
}
