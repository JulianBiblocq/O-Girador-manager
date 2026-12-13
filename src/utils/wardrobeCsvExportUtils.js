/**
 * Utilitaires d'export CSV pour le Vestiaire et le Tableau des Mensurations
 * au format strict Excel France (UTF-8 avec BOM \uFEFF et séparateur point-virgule ';').
 */

/**
 * Échappe proprement une valeur de cellule CSV pour le séparateur point-virgule.
 *
 * @param {string|number} val Valeur brute de la cellule
 * @returns {string} Cellule échappée
 */
function escapeCsvCell(val) {
  const str = String(val ?? '').replace(/\r?\n/g, ' ').trim();
  if (str.includes(';') || str.includes('"')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Déclenche le téléchargement d'un fichier CSV encodé en UTF-8 avec BOM.
 *
 * @param {string[]} headers En-têtes des colonnes
 * @param {Array<Array<string|number>>} rows Lignes de données
 * @param {string} filenamePrefix Préfixe du nom de fichier
 */
function triggerCsvDownload(headers, rows, filenamePrefix) {
  const csvLines = [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((row) => row.map(escapeCsvCell).join(';'))
  ];
  const csvContent = '\uFEFF' + csvLines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filenamePrefix}_${dateStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

import {
  translateWardrobePieceState,
  translateWardrobePieceStatus
} from './wardrobeDisplayUtils.js';

/** Résout une clé de traduction avec repli sûr si `t` n'est pas fourni. */
function tr(t, key, fallback) {
  return typeof t === 'function' ? t(key) || fallback : fallback;
}

/**
 * Exporte le tableau des tailles et mensurations des membres filtrés en CSV.
 *
 * @param {Array<Object>} members Liste des membres filtrés
 * @param {Function} [t] Fonction de traduction active
 */
export function exportCostumeSizesToCsv(members = [], t) {
  const headers = [
    tr(t, 'wardrobeUi.csvHeaderLastName', 'Nom'),
    tr(t, 'wardrobeUi.csvHeaderFirstName', 'Prénom'),
    tr(t, 'wardrobeUi.csvHeaderSection', 'Pupitre'),
    tr(t, 'wardrobeUi.csvHeaderTshirtSize', 'Taille T-shirt'),
    tr(t, 'wardrobeUi.csvHeaderPantsSize', 'Taille Pantalon'),
    tr(t, 'wardrobeUi.csvHeaderMeasurements', 'Pointure / Mensurations déclarées')
  ];

  const unspecified = tr(t, 'wardrobeUi.notSpecifiedLabel', 'Non renseigné');
  const otherSection = tr(t, 'wardrobeUi.otherSection', 'Autre');
  const shoeLabel = tr(t, 'wardrobeUi.csvShoeSizePrefix', 'Pointure');
  const waistLabel = tr(t, 'wardrobeUi.csvWaistPrefix', 'Tour de taille');
  const heightLabel = tr(t, 'wardrobeUi.csvHeightPrefix', 'Stature');

  const rows = (members || []).map((u) => {
    const extraMeasures = [
      u.pointure ? `${shoeLabel}: ${u.pointure}` : '',
      u.mensurations ? String(u.mensurations) : '',
      u.tourDeTaille ? `${waistLabel}: ${u.tourDeTaille}` : '',
      u.stature ? `${heightLabel}: ${u.stature}` : ''
    ]
      .filter(Boolean)
      .join(' | ');

    return [
      u.nom || '',
      u.prenom || '',
      u.instrumentPrincipal || u.instrument || otherSection,
      u.tailleTshirt || unspecified,
      u.taillePantalon || unspecified,
      extraMeasures || '-'
    ];
  });

  triggerCsvDownload(headers, rows, tr(t, 'wardrobeUi.csvSizesFilenamePrefix', 'mensurations_vestiaire'));
}

/**
 * Exporte l'inventaire des pièces physiques et prêts du vestiaire en CSV.
 *
 * @param {Array<Object>} costumes Liste des pièces du vestiaire
 * @param {Function} [t] Fonction de traduction active
 */
export function exportWardrobeInventoryToCsv(costumes = [], t) {
  const headers = [
    tr(t, 'wardrobeUi.csvHeaderPieceType', 'Nom/Type de pièce'),
    tr(t, 'wardrobeUi.csvHeaderLocation', 'Emplacement'),
    tr(t, 'wardrobeUi.csvHeaderSize', 'Taille'),
    tr(t, 'wardrobeUi.csvHeaderCondition', 'État'),
    tr(t, 'wardrobeUi.csvHeaderStatus', 'Statut'),
    tr(t, 'wardrobeUi.csvHeaderBorrower', "Nom de l'emprunteur")
  ];

  const rows = (costumes || []).map((piece) => {
    const statutLabel = translateWardrobePieceStatus(piece.statut, t);
    const stateLabel = translateWardrobePieceState(piece.etat, t);

    return [
      piece.type || piece.name || '-',
      piece.emplacement || '-',
      piece.taille || '-',
      stateLabel,
      statutLabel,
      piece.statut === 'emprunte' ? piece.emprunteurNom || '-' : '-'
    ];
  });

  triggerCsvDownload(headers, rows, tr(t, 'wardrobeUi.csvInventoryFilenamePrefix', 'inventaire_vestiaire'));
}

