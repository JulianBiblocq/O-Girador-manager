/**
 * Filtrage multi-critères de l'annuaire des membres du Secrétariat.
 * Extrait de `AdminExport.jsx` (protocole anti-monolithe).
 */

import { isMemberArchived } from './memberUtils.js';
import { formatPratiques } from './instrumentUtils.js';

/**
 * Filtre les membres selon le statut d'archivage, la joignabilité Push,
 * le rôle et la recherche textuelle multi-champs.
 */
export function filterDirectoryMembers(members, {
  statusFilter = 'active',
  pushFilter = 'all',
  roleFilter = 'all',
  searchQuery = ''
} = {}) {
  const query = (searchQuery || '').toLowerCase().trim();

  return (Array.isArray(members) ? members : []).filter((member) => {
    const isArchived = isMemberArchived(member);
    if (statusFilter === 'active' && isArchived) return false;
    if (statusFilter === 'archived' && !isArchived) return false;

    const isPushReachable = Array.isArray(member.fcmTokens) && member.fcmTokens.length > 0;
    if (pushFilter === 'reachable' && !isPushReachable) return false;
    if (pushFilter === 'unreachable' && isPushReachable) return false;

    if (roleFilter !== 'all') {
      const memberRole = (member.role || 'membre').toLowerCase();
      if (roleFilter === 'bureau' || roleFilter === 'ca') {
        const hasTag = (member.tags || []).some((tag) => {
          const raw = (tag?.nom || tag?.id || tag || '').toLowerCase().trim();
          return roleFilter === 'ca'
            ? ['ca', 'c.a', 'c.a.', "conseil d'administration"].includes(raw)
            : raw.includes('bureau');
        });
        if (memberRole !== roleFilter && !hasTag) return false;
      } else if (memberRole !== roleFilter) {
        return false;
      }
    }

    if (!query) return true;
    const fullName = `${member.prenom || ''} ${member.nom || ''}`.toLowerCase();
    const email = (member.email || '').toLowerCase();
    const phone = (member.telephone || '').toLowerCase();
    const instruments = formatPratiques(member).toLowerCase();
    return fullName.includes(query) || email.includes(query) || phone.includes(query) || instruments.includes(query);
  });
}
