/**
 * Hook métier agrégé des mutations CRUD (hashtags, lexique culturel, mentions)
 * du panneau d'administration Studio Social (`StudioSocial.jsx`).
 */

import {
  persistStudioSocialLexique,
  persistStudioSocialMentions
} from '../utils/studioSocialLexiqueActions';
import { useStudioSocialTagHandlers } from './useStudioSocialTagHandlers';

const extractLexiqueLabel = (item) =>
  typeof item === 'string' ? item : (item?.preferred || item?.recommande || item?.term || '');

const extractMentionKey = (item) =>
  typeof item === 'object' && item !== null ? (item.id || item.handle) : item;

/** Retourne les gestionnaires CRUD (hashtags, lexique, mentions) avec retours toast & confirmation Cordel. */
export function useStudioSocialLexiqueHandlers({
  groupId,
  availableSocialTags,
  studioLexique,
  setStudioLexique,
  studioMentions,
  setStudioMentions,
  studioEquivalences,
  confirm,
  showToast,
  t
}) {
  const tagHandlers = useStudioSocialTagHandlers({
    groupId,
    availableSocialTags,
    studioMentions,
    studioEquivalences,
    confirm,
    showToast,
    t
  });

  const handleAddLexiqueTerm = async (rawTerm) => {
    const term = String(rawTerm || '').trim().toLowerCase();
    if (!term || !groupId) return false;
    if (studioLexique.some((item) => extractLexiqueLabel(item).toLowerCase() === term)) {
      showToast(t('studio.communication.ceMotExisteDejaDans'), 'info');
      return false;
    }
    const updated = [...studioLexique, term];
    try {
      await persistStudioSocialLexique({ groupId, studioLexique: updated });
      setStudioLexique(updated);
      return true;
    } catch (err) {
      console.error('StudioSocial - Erreur ajout terme lexique :', err);
      showToast(t('studio.communication.studioSocial_erreurLorsDeLAjout'), 'error');
      return false;
    }
  };

  const handleDeleteLexiqueTerm = async (termToDelete) => {
    if (!groupId) return;
    const targetLabel = extractLexiqueLabel(termToDelete);
    const updated = studioLexique.filter((item) => extractLexiqueLabel(item) !== targetLabel);
    try {
      await persistStudioSocialLexique({ groupId, studioLexique: updated });
      setStudioLexique(updated);
    } catch (err) {
      console.error('StudioSocial - Erreur suppression terme lexique :', err);
    }
  };

  const handleAddMention = async (rawMention) => {
    let mention = String(rawMention || '').trim();
    if (!mention || !groupId) return false;
    if (!mention.startsWith('@')) mention = `@${mention}`;
    const exists = studioMentions.some(
      (m) => (typeof m === 'object' && m !== null ? m.handle : m)?.toLowerCase() === mention.toLowerCase()
    );
    if (exists) {
      showToast(t('studio.communication.cetteMentionExisteDeja'), 'info');
      return false;
    }
    const hasObjects = studioMentions.some((m) => typeof m === 'object' && m !== null);
    const entry = hasObjects ? { id: `m_${Date.now()}`, handle: mention, label: mention.replace(/^@/, '') } : mention;
    const updated = [...studioMentions, entry];
    try {
      await persistStudioSocialMentions({
        groupId,
        mentions: updated,
        equivalences: studioEquivalences,
        hashtags: availableSocialTags
      });
      setStudioMentions(updated);
      return true;
    } catch (err) {
      console.error('StudioSocial - Erreur ajout mention :', err);
      showToast(t('studio.communication.erreurLorsDeLAjout2'), 'error');
      return false;
    }
  };

  const handleDeleteMention = async (mentionToDelete) => {
    if (!groupId) return;
    const targetKey = extractMentionKey(mentionToDelete);
    const updated = studioMentions.filter((m) => extractMentionKey(m) !== targetKey);
    try {
      await persistStudioSocialMentions({
        groupId,
        mentions: updated,
        equivalences: studioEquivalences,
        hashtags: availableSocialTags
      });
      setStudioMentions(updated);
    } catch (err) {
      console.error('StudioSocial - Erreur suppression mention :', err);
    }
  };

  return {
    ...tagHandlers,
    handleAddLexiqueTerm,
    handleDeleteLexiqueTerm,
    handleAddMention,
    handleDeleteMention
  };
}
