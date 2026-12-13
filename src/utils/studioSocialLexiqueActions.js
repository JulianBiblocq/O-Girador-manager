/**
 * Actions de persistance des hashtags, termes de lexique et mentions du Studio Social
 * via la Cloud Function callable RBAC `manageCommsStudioVitrine` (périmètre `studio`).
 */

import { saveStudioSettings } from '../services/commsStudioVitrineService';

/** Persiste la liste des hashtags sociaux (et synchronise `studioLexiqueConfig.hashtags`). */
export function persistStudioSocialTags({ groupId, hashtags, mentions, equivalences }) {
  return saveStudioSettings({
    groupId,
    assocPatch: {
      studioSocialTags: hashtags,
      studioLexiqueConfig: {
        mentions: mentions || [],
        equivalences: equivalences || [],
        hashtags
      }
    }
  });
}

/** Persiste la liste des termes du lexique (`studioLexique`). */
export function persistStudioSocialLexique({ groupId, studioLexique }) {
  return saveStudioSettings({
    groupId,
    assocPatch: { studioLexique }
  });
}

/** Persiste la liste des mentions sociales (`studioMentions` + `studioLexiqueConfig.mentions`). */
export function persistStudioSocialMentions({ groupId, mentions, equivalences, hashtags }) {
  return saveStudioSettings({
    groupId,
    assocPatch: {
      studioMentions: mentions,
      studioLexiqueConfig: {
        mentions,
        equivalences: equivalences || [],
        hashtags: hashtags || []
      }
    }
  });
}
