/**
 * Initialisation sécurisée des salons Porte-Voix par défaut (`Général`, `CA`, `Bureau`)
 * via la Cloud Function callable RBAC `manageCommsStudioVitrine`.
 */

import { saveForumChannel } from '../services/commsStudioVitrineService';

/** Construit la liste des 3 salons Porte-Voix par défaut pour une association. */
export function buildDefaultForumChannels(groupId) {
  return [
    { id: `${groupId}_general`, name: 'Général', readRoles: ['all'], writeRoles: ['all'], isTransparent: true },
    { id: `${groupId}_ca`, name: 'CA', readRoles: ['ca'], writeRoles: ['ca'], isTransparent: false },
    { id: `${groupId}_bureau`, name: 'Bureau', readRoles: ['bureau'], writeRoles: ['bureau'], isTransparent: false }
  ];
}

/** Crée les salons par défaut côté serveur pour les modérateurs/administrateurs hors sas. */
export async function seedDefaultForumChannels({ groupId, defaults }) {
  for (const ch of defaults) {
    try {
      await saveForumChannel({
        groupId,
        channelId: ch.id,
        channelData: {
          groupId,
          name: ch.name,
          readRoles: ch.readRoles,
          writeRoles: ch.writeRoles,
          isTransparent: ch.isTransparent
        }
      });
    } catch (e) {
      console.error(`Channel seeding failed for: ${ch.name}`, e);
    }
  }
}
