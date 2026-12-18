/**
 * Utilitaires CSV du Pôle Diffusion :
 * - Neutralisation anti-injection de formules tableur (`=`, `+`, `-`, `@`, `\t`, `\r`) ;
 * - Export UTF-8 BOM (`;`) de la vue filtrée active ;
 * - Téléchargement du gabarit CSV d'import ;
 * - Ré-export du parseur RFC-4180 et du dédoublonnage depuis `diffusionCsvParser.js`.
 */

import {
  normalizeDiffusionContactType,
  deduplicateDiffusionContacts,
  parseDiffusionContactsCsv,
  buildMergedContactUpdate
} from './diffusionCsvParser.js';

export {
  normalizeDiffusionContactType,
  deduplicateDiffusionContacts,
  parseDiffusionContactsCsv,
  buildMergedContactUpdate
};

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/** Neutralise toute cellule susceptible d'être interprétée comme formule par un tableur. */
export function neutralizeCsvFormula(raw) {
  const str = String(raw ?? '');
  return FORMULA_PREFIX_RE.test(str) ? `'${str}` : str;
}

/** Échappe une cellule CSV RFC-4180 après neutralisation anti-injection de formules. */
export function escapeCsvCell(raw) {
  return `"${neutralizeCsvFormula(raw).replace(/"/g, '""')}"`;
}

function buildDiffusionCsvHeaders(t = (k, fb) => fb || k) {
  return [
    t('diffusion.crm.csvColStructure', 'Structure'),
    t('diffusion.crm.csvColContact', 'Contact'),
    t('diffusion.crm.csvColType', 'Type'),
    t('diffusion.crm.csvColEmail', 'Email'),
    t('diffusion.crm.csvColPhone', 'Téléphone'),
    t('diffusion.crm.csvColCity', 'Ville'),
    t('diffusion.crm.csvColLastContact', 'Dernier contact'),
    t('diffusion.crm.csvColNextFollowUp', 'Prochaine relance'),
    t('diffusion.crm.csvColNotes', 'Notes')
  ];
}

function triggerCsvDownload(csvContent, filename) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return csvContent;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return csvContent;
}

/** Exporte les contacts filtrés du Pôle Diffusion au format CSV UTF-8 BOM (`;`). */
export function exportDiffusionContactsCsv(contacts = [], groupName = '', t = (k, fb) => fb || k) {
  const headers = buildDiffusionCsvHeaders(t);
  const rows = (Array.isArray(contacts) ? contacts : []).map((c) => [
    c.nom_structure || '',
    c.nom_contact || '',
    c.type || 'Autre',
    c.email || '',
    c.telephone || '',
    c.ville || '',
    c.date_dernier_contact || '',
    c.date_prochaine_relance || '',
    c.notes || ''
  ].map(escapeCsvCell).join(';'));
  const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(';'), ...rows].join('\n')}`;
  const safeGroup = String(groupName || 'Diffusion')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_');
  const dateStr = new Date().toISOString().split('T')[0];
  return triggerCsvDownload(csvContent, `Contacts_Diffusion_${safeGroup}_${dateStr}.csv`);
}

/** Télécharge un gabarit CSV Diffusion pré-entêté avec 2 exemples (Mairie et Festival). */
export function downloadDiffusionCsvTemplate(t = (k, fb) => fb || k) {
  const headers = buildDiffusionCsvHeaders(t);
  const sampleRows = [
    [
      'Mairie de Beispiel',
      'Claire Martin',
      'Mairie',
      'culture@mairie-beispiel.fr',
      '05 61 00 00 01',
      'Toulouse',
      '2026-03-10',
      '2026-04-15',
      'Programmation Fête de la Musique'
    ],
    [
      'Festival Rythmes du Monde',
      'Lucas Silva',
      'Festival',
      'prog@rythmesdumonde.org',
      '06 12 34 56 78',
      'Bordeaux',
      '',
      '2026-05-01',
      'Déambulation 45 min souhaitée'
    ]
  ].map((row) => row.map(escapeCsvCell).join(';'));
  const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(';'), ...sampleRows].join('\n')}`;
  return triggerCsvDownload(csvContent, 'Modele_Contacts_Diffusion.csv');
}
