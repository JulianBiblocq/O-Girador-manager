import { getEtatLabel, getInstrumentTypeLabel } from './inventoryConstants';

/**
 * Exporte la liste d'instruments filtrée vers un fichier CSV UTF-8 BOM
 * avec entêtes et statuts traduits dans la langue active.
 *
 * @param {Array<Object>} items Instruments à exporter
 * @param {Object} usersMap Dictionnaire ID membre -> Nom complet
 * @param {Function} t Fonction de traduction active
 */
export function exportInventoryToCsv(items = [], usersMap = {}, t) {
  if (!Array.isArray(items) || items.length === 0) return;

  const headers = [
    t('logisticsUi.csvHeaderName'),
    t('logisticsUi.csvHeaderFamily'),
    t('logisticsUi.csvHeaderCondition'),
    t('logisticsUi.csvHeaderStatus'),
    t('logisticsUi.csvHeaderBorrower'),
    t('logisticsUi.csvHeaderLocation')
  ];

  const rows = items.map((inst) => {
    const nom = inst.nom || '';
    const type = getInstrumentTypeLabel(inst.type || '', t);
    const etat = getEtatLabel(inst.etat || '', t);

    let statusStr = t('logisticsUi.csvStatusLocal');
    if (inst.status === 'Emprunté') {
      statusStr = t('logisticsUi.csvStatusBorrowed');
    } else if (inst.status === 'En réparation') {
      statusStr = t('logisticsUi.csvStatusRepair');
    }

    const borrowerName = inst.borrowedBy
      ? (usersMap[inst.borrowedBy] || t('logisticsUi.csvUnknownBorrower'))
      : '';
    const localisation = inst.localisationPhysique === 'Local'
      ? t('inventory.locationLocal')
      : (usersMap[inst.localisationPhysique] || inst.localisationPhysique || t('inventory.locationLocal'));

    return [nom, type, etat, statusStr, borrowerName, localisation];
  });

  const csvContent = '\uFEFF' + [headers, ...rows]
    .map((row) => row.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(';'))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);

  const dateStr = new Date().toISOString().split('T')[0];
  link.setAttribute('download', `${t('logisticsUi.csvFilenamePrefix')}_${dateStr}.csv`);

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
