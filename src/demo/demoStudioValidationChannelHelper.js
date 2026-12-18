/**
 * Utilitaires Mode Démo de résolution et ouverture du salon Porte-Voix dédié
 * pour la validation pair-à-pair du Studio Social.
 */

import {
  setDemoDoc,
  updateDemoDoc,
  addDemoDoc,
  getDemoCollection
} from './demoManager.js';
import { foldValidationTag } from '../utils/studioValidationPolicyUtils.js';

const LOCKED_STATUTORY_NAMES = ['bureau', 'ca', 'c.a', 'c.a.', 'conseil', "conseil d'administration"];

/** Fusionne `reviewerTags` dans `readRoles` et `writeRoles` d'un salon restreint Démo. */
export function mergeDemoChannelRoles(channel, reviewerTags) {
  if (!channel || !Array.isArray(reviewerTags) || reviewerTags.length === 0) return;
  const readRoles = Array.isArray(channel.readRoles) ? channel.readRoles : ['all'];
  const writeRoles = Array.isArray(channel.writeRoles) ? channel.writeRoles : ['all'];
  const updates = {};
  if (!readRoles.map(foldValidationTag).includes('all') && !readRoles.map(foldValidationTag).includes('membre')) {
    updates.readRoles = Array.from(new Set([...readRoles, ...reviewerTags]));
  }
  if (!writeRoles.map(foldValidationTag).includes('all') && !writeRoles.map(foldValidationTag).includes('membre')) {
    updates.writeRoles = Array.from(new Set([...writeRoles, ...reviewerTags]));
  }
  if (Object.keys(updates).length > 0) updateDemoDoc('forum_channels', channel.id, updates);
}

/** Résout le salon cible de validation ou crée `Validation Publications` en Mode Démo. */
export function resolveDemoValidationChannel(groupId, config) {
  const channels = getDemoCollection('forum_channels').filter(
    (c) => foldValidationTag(c.groupId) === foldValidationTag(groupId)
  );
  const reviewerTags = config.reviewerTags || [];
  const isLocked = (c) => {
    const r = (c.readRoles || []).map(foldValidationTag);
    return !r.includes('all') && !r.includes('membre') && LOCKED_STATUTORY_NAMES.includes(foldValidationTag(c.name));
  };

  if (config.channelId) {
    const found = channels.find((c) => c.id === config.channelId);
    if (found && !isLocked(found)) {
      mergeDemoChannelRoles(found, reviewerTags);
      return { channelId: found.id, channelName: found.name || 'Validation Publications' };
    }
  }
  const byName = channels.find((c) => foldValidationTag(c.name).includes('validation') && !isLocked(c));
  if (byName) {
    mergeDemoChannelRoles(byName, reviewerTags);
    return { channelId: byName.id, channelName: byName.name };
  }

  const nowIso = new Date().toISOString();
  const id = addDemoDoc('forum_channels', {
    groupId,
    name: 'Validation Publications',
    parentId: null,
    readRoles: Array.from(new Set([...reviewerTags, 'bureau', 'ca'])),
    writeRoles: Array.from(new Set([...reviewerTags, 'bureau'])),
    readOnlyForMembers: false,
    createdAt: nowIso,
    updatedAt: nowIso
  });
  setDemoDoc('associations', groupId, { studioValidationConfig: { ...config, channelId: id } }, { merge: true });
  return { channelId: id, channelName: 'Validation Publications' };
}
