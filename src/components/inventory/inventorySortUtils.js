import { getKitCompletionRatio } from './inventoryConstants';

/**
 * Filtre puis trie la liste d'instruments selon la recherche textuelle,
 * la catégorie active et la configuration de tri.
 *
 * @param {Object} params Paramètres de filtrage et tri
 * @returns {Array<Object>} Liste filtrée et triée
 */
export function filterAndSortInstruments({
  instruments = [],
  filter = 'all',
  searchQuery = '',
  sortConfig = { key: 'nom', direction: 'asc' },
  usersMap = {},
  logisticsKits = [],
  t = null
}) {
  const filtered = instruments.filter((inst) => {
    if (filter === 'association' && inst.proprietaire !== 'Association') return false;
    if (filter === 'personal' && inst.proprietaire === 'Association') return false;
    if (filter === 'repair' && inst.etat !== 'À réparer' && inst.etat !== 'Para consertar') return false;

    if (searchQuery && searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const nom = (inst.nom || '').toLowerCase();
      const type = (inst.type || '').toLowerCase();
      const prop = (inst.proprietaire !== 'Association' ? usersMap[inst.proprietaire] || '' : 'association').toLowerCase();
      const emprunteur = (inst.borrowedBy ? usersMap[inst.borrowedBy] || '' : '').toLowerCase();
      return nom.includes(q) || type.includes(q) || prop.includes(q) || emprunteur.includes(q);
    }
    return true;
  });

  if (!sortConfig?.key) return filtered;

  const localLabel = t ? t('inventory.locationLocal') : 'Local';
  const atMemberLabel = t ? t('inventory.locationChez') : '';

  return [...filtered].sort((a, b) => {
    let valA = '';
    let valB = '';

    switch (sortConfig.key) {
      case 'nom':
        valA = a.nom || '';
        valB = b.nom || '';
        break;
      case 'type':
        valA = a.type || '';
        valB = b.type || '';
        break;
      case 'proprietaire':
        valA = a.proprietaire !== 'Association' ? (usersMap[a.proprietaire] || '') : 'Association';
        valB = b.proprietaire !== 'Association' ? (usersMap[b.proprietaire] || '') : 'Association';
        break;
      case 'localisation':
        valA = a.localisationPhysique !== 'Local' ? (usersMap[a.localisationPhysique] || atMemberLabel) : localLabel;
        valB = b.localisationPhysique !== 'Local' ? (usersMap[b.localisationPhysique] || atMemberLabel) : localLabel;
        break;
      case 'etat':
        valA = a.etat || '';
        valB = b.etat || '';
        break;
      case 'status':
        valA = a.status || 'En stock';
        valB = b.status || 'En stock';
        break;
      case 'assignations':
        valA = (a.assignations || []).length;
        valB = (b.assignations || []).length;
        break;
      case 'kit':
        valA = getKitCompletionRatio(a, logisticsKits);
        valB = getKitCompletionRatio(b, logisticsKits);
        break;
      default:
        valA = a[sortConfig.key] || '';
        valB = b[sortConfig.key] || '';
    }

    if (typeof valA === 'number' && typeof valB === 'number') {
      return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
    }

    const comp = String(valA).localeCompare(String(valB), undefined, { numeric: true, sensitivity: 'base' });
    return sortConfig.direction === 'asc' ? comp : -comp;
  });
}
