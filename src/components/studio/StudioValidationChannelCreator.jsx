import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';
import { saveForumChannel } from '../../services/commsStudioVitrineService';

/**
 * Sous-formulaire inline de création rapide d'un salon Porte-Voix dédié à la validation
 * avec pré-sélection des badges valideurs et options de transparence (Bureau, CA, Tous).
 */
export default function StudioValidationChannelCreator({
  groupId,
  selectedReviewerTags = [],
  onCreated,
  onNotify
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(t('studioSocial.validationAutoChannelName'));
  const [allowBureau, setAllowBureau] = useState(true);
  const [allowCa, setAllowCa] = useState(true);
  const [allowAll, setAllowAll] = useState(false);
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    const cleanName = name.trim();
    if (!cleanName || !groupId || creating) return;
    setCreating(true);
    try {
      const readRoles = allowAll
        ? ['all']
        : Array.from(new Set([
            ...selectedReviewerTags,
            ...(allowBureau ? ['bureau'] : []),
            ...(allowCa ? ['ca'] : [])
          ]));
      const writeRoles = allowAll
        ? ['all']
        : Array.from(new Set([
            ...selectedReviewerTags,
            ...(allowBureau ? ['bureau'] : [])
          ]));

      const res = await saveForumChannel({
        groupId,
        channelData: {
          name: cleanName,
          readRoles: readRoles.length > 0 ? readRoles : ['all'],
          writeRoles: writeRoles.length > 0 ? writeRoles : ['all'],
          readOnlyForMembers: false
        }
      });
      if (res?.id && typeof onCreated === 'function') {
        onCreated(res.id, cleanName);
      }
      if (typeof onNotify === 'function') {
        onNotify(t('studioSocial.validationChannelCreatedToast', { name: cleanName }), 'success');
      }
    } catch (err) {
      console.error('StudioValidationChannelCreator - Erreur création salon :', err);
      if (typeof onNotify === 'function') {
        onNotify(t('studioSocial.validationChannelCreateError', { error: err?.message || err }), 'error');
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="p-3 rounded border border-cordel-master-dark/30 bg-white flex flex-col gap-2">
      <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
        {t('studioSocial.validationNewChannelNameLabel')}
      </label>
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t('studioSocial.validationAutoChannelName')}
        className="theme-input text-xs font-bold bg-cordel-bg-light"
      />

      <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-encre-noire">
        <span className="text-[10px] uppercase font-bold text-cordel-master-dark">
          {t('studioSocial.validationChannelTransparencyLabel')}
        </span>
        <label className="flex items-center gap-1 cursor-pointer">
          <input type="checkbox" checked={true} readOnly className="accent-[var(--color-cordel-vert)]" />
          <span>{t('studioSocial.validationChannelBadgesAlways')}</span>
        </label>
        <label className="flex items-center gap-1 cursor-pointer">
          <input type="checkbox" checked={allowBureau} onChange={(e) => setAllowBureau(e.target.checked)} />
          <span>{t('agendaUi.privacyGroupBureauShort')}</span>
        </label>
        <label className="flex items-center gap-1 cursor-pointer">
          <input type="checkbox" checked={allowCa} onChange={(e) => setAllowCa(e.target.checked)} />
          <span>{t('agendaUi.privacyGroupCaShort')}</span>
        </label>
        <label className="flex items-center gap-1 cursor-pointer">
          <input type="checkbox" checked={allowAll} onChange={(e) => setAllowAll(e.target.checked)} />
          <span>{t('studioSocial.validationChannelAllMembers')}</span>
        </label>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={creating || !name.trim()}
          onClick={handleCreate}
          className="px-3 py-1.5 text-[11px] font-black uppercase rounded border border-encre-noire bg-[var(--color-cordel-vert)] text-white cursor-pointer disabled:opacity-50"
        >
          {creating ? '...' : t('studioSocial.validationCreateChannelConfirmBtn')}
        </button>
      </div>
    </div>
  );
}
