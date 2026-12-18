/**
 * Gestionnaires CRUD des hashtags du Studio Social (ajout, édition, suppression avec garde `#OGirador`).
 */

import { persistStudioSocialTags } from '../utils/studioSocialLexiqueActions';

const extractTagString = (item) =>
  typeof item === 'string' ? item : (item?.tag || item?.label || '');

const normalizeHashTag = (raw) => {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  return clean.startsWith('#') ? clean : `#${clean}`;
};

/** Retourne les gestionnaires CRUD des hashtags sociaux de l'association. */
export function useStudioSocialTagHandlers({
  groupId,
  availableSocialTags,
  studioMentions,
  studioEquivalences,
  confirm,
  showToast,
  t
}) {
  const saveTagsList = async (hashtags, errKey) => {
    try {
      await persistStudioSocialTags({
        groupId,
        hashtags,
        mentions: studioMentions,
        equivalences: studioEquivalences
      });
      return true;
    } catch (err) {
      console.error('StudioSocial - Erreur tags sociaux :', err);
      showToast(t(errKey), 'error');
      return false;
    }
  };

  const handleAddSocialTag = async (rawTag) => {
    const tag = normalizeHashTag(rawTag);
    if (!tag) return false;
    if (tag.toLowerCase() === '#ogirador') {
      showToast(t('studio.communication.leTagOgiradorEstFixe'), 'info');
      return false;
    }
    if (availableSocialTags.includes(tag)) {
      showToast(t('studio.communication.ceTagExisteDeja'), 'info');
      return false;
    }
    return saveTagsList([...availableSocialTags, tag], 'studio.communication.erreurLorsDeLAjout');
  };

  const handleUpdateSocialTag = async (idx, rawValue) => {
    const tag = normalizeHashTag(rawValue);
    if (!tag) return false;
    if (tag.toLowerCase() === '#ogirador') {
      showToast(t('studio.communication.studioSocial_leTagOgiradorEstFixe'), 'info');
      return false;
    }
    const duplicate = availableSocialTags.some(
      (item, i) => i !== idx && extractTagString(item).toLowerCase() === tag.toLowerCase()
    );
    if (duplicate) {
      showToast(t('studio.communication.ceTagExisteDeja'), 'info');
      return false;
    }
    const updatedTags = [...availableSocialTags];
    updatedTags[idx] = tag;
    return saveTagsList(updatedTags, 'studio.communication.erreurLorsDeLaModification');
  };

  const handleDeleteSocialTag = async (tagToDelete) => {
    const tagStr = extractTagString(tagToDelete);
    if (tagStr.toLowerCase() === '#ogirador') {
      showToast(t('studio.communication.leTagOgiradorEstFixe2'), 'info');
      return;
    }
    const ok = await confirm({
      title: t('studioVaralUi.deleteTagTitle'),
      message: t('studioVaralUi.deleteTagConfirmMsg', { tag: tagStr }),
      confirmText: t('studioVaralUi.confirmYesDelete'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!ok) return;
    const updatedTags = availableSocialTags.filter((item) => extractTagString(item) !== tagStr);
    await saveTagsList(updatedTags, 'studio.communication.erreurLorsDeLaSuppression');
  };

  return { handleAddSocialTag, handleUpdateSocialTag, handleDeleteSocialTag };
}
