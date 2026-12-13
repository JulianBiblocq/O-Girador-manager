/**
 * Utilitaires purs d'affichage bilingue (FR | PT-BR), de résolution multi-univers
 * et de statistiques de tailles pour le Pôle Costumerie et le Vestiaire Membre.
 *
 * Invariance Firestore : ces helpers traduisent uniquement les libellés affichés
 * sans jamais altérer les valeurs techniques enregistrées en base (`'Tous'`,
 * `'Percussion'`, `'Danse'`, `'Neuf'`, `'Bon'`, `'local'`, `'rendu'`, etc.).
 */

import { hasAssociationDanceSection } from './associationSectionsHelper.js';

export const UNSPECIFIED_SIZE_KEY = '__unspecified__';

const PIECE_STATE_KEYS = {
  neuf: 'costumerie.neuf',
  bon: 'costumerie.bon',
  moyen: 'costumerie.moyen',
  'abîmé': 'costumerie.abime',
  abime: 'costumerie.abime'
};

const PIECE_STATUS_META = {
  local: { icon: '🏠', key: 'costumerie.auLocal' },
  emprunte: { icon: '🎒', key: 'costumerie.emprunte' },
  reparation: { icon: '🛠️', key: 'costumerie.enReparation' }
};

const EMPLACEMENT_KEYS = {
  tete: 'wardrobeUi.locationHead',
  torse: 'wardrobeUi.locationTorso',
  bras: 'wardrobeUi.locationArms',
  mains: 'wardrobeUi.locationHands',
  jambes: 'wardrobeUi.locationLegs',
  pieds: 'wardrobeUi.locationFeet',
  accessoire: 'wardrobeUi.locationAccessory',
  corps: 'wardrobeUi.locationBody'
};

const RETURN_STATUS_KEYS = {
  rendu: 'wardrobeUi.returnStatusReturned',
  lavage: 'wardrobeUi.returnStatusLaundry',
  retouche: 'wardrobeUi.returnStatusAlteration'
};

/**
 * Indique si une association a explicitement désactivé la section Danse.
 *
 * @param {Object|null} associationConfig Configuration de l'association
 * @returns {boolean} Vrai si la section Danse est désactivée
 */
export function isDanceSectionDisabled(associationConfig) {
  return !hasAssociationDanceSection(associationConfig);
}

/**
 * Résout les options du sélecteur de catégorie cible d'un modèle de costume.
 * Préserve les valeurs techniques Firestore (`'Danse'`, `'Percussion'`, `'Tous'`, `'Autre'`).
 * Si la section Danse est explicitement désactivée, masque `'Danse'` à la création
 * tout en le conservant si la tenue existante porte déjà `currentValue === 'Danse'`.
 *
 * @param {Object|null} associationConfig Configuration de l'association
 * @param {string} [currentValue] Catégorie actuelle du modèle édité
 * @param {Function} [t] Fonction de traduction active
 * @returns {Array<{ value: string, label: string }>} Options ordonnées
 */
export function resolveCostumeTargetOptions(associationConfig = null, currentValue = '', t) {
  const tr = (key, fallback) => (typeof t === 'function' ? t(key) || fallback : fallback);
  const hideDance = isDanceSectionDisabled(associationConfig) &&
    String(currentValue || '').trim().toLowerCase() !== 'danse';

  const options = [];
  if (!hideDance) {
    options.push({ value: 'Danse', label: tr('costumerie.danse', 'Danse') });
  }
  options.push(
    { value: 'Percussion', label: tr('costumerie.percussion', 'Percussion') },
    { value: 'Tous', label: tr('costumerie.tousLesPupitres', 'Tous les pupitres') },
    { value: 'Autre', label: tr('wardrobeUi.targetOther', 'Autre') }
  );
  return options;
}

/**
 * Retourne la catégorie cible par défaut lors de la création d'une nouvelle tenue.
 *
 * @param {Object|null} associationConfig Configuration de l'association
 * @returns {string} Valeur technique Firestore initiale
 */
export function getDefaultCostumeTargetCategory(associationConfig = null) {
  return isDanceSectionDisabled(associationConfig) ? 'Percussion' : 'Danse';
}

/**
 * Traduit la catégorie cible technique d'un costume pour l'affichage dans les badges.
 *
 * @param {string} value Valeur technique stockée (`'Danse'`, `'Percussion'`, `'Tous'`, `'Autre'`)
 * @param {Function} [t] Fonction de traduction active
 * @returns {string} Libellé localisé
 */
export function translateCostumeTargetCategory(value, t) {
  if (!value || typeof t !== 'function') return value || '';
  const lower = String(value).trim().toLowerCase();
  if (lower === 'danse') return t('costumerie.danse') || value;
  if (lower === 'percussion') return t('costumerie.percussion') || value;
  if (lower === 'tous') return t('costumerie.tousLesPupitres') || value;
  if (lower === 'autre') return t('wardrobeUi.targetOther') || value;
  return String(value);
}

/**
 * Traduit l'état physique d'une pièce d'inventaire (`'Neuf'`, `'Bon'`, `'Moyen'`, `'Abîmé'`).
 *
 * @param {string} etat État technique stocké en base
 * @param {Function} [t] Fonction de traduction active
 * @returns {string} Libellé localisé
 */
export function translateWardrobePieceState(etat, t) {
  if (!etat) return '-';
  const key = PIECE_STATE_KEYS[String(etat).trim().toLowerCase()];
  if (key && typeof t === 'function') return t(key) || String(etat);
  return String(etat);
}

/**
 * Traduit le statut d'emprunt d'une pièce d'inventaire (`'local'`, `'emprunte'`, `'reparation'`).
 *
 * @param {string} statut Statut technique stocké en base
 * @param {Function} [t] Fonction de traduction active
 * @param {{ withIcon?: boolean }} [options] Option d'affichage avec icône
 * @returns {string} Libellé localisé
 */
export function translateWardrobePieceStatus(statut, t, { withIcon = false } = {}) {
  if (!statut) return '-';
  const meta = PIECE_STATUS_META[String(statut).trim().toLowerCase()];
  if (!meta) return String(statut);
  const label = typeof t === 'function' ? t(meta.key) || statut : statut;
  return withIcon ? `${meta.icon} ${label}` : label;
}

/**
 * Traduit l'emplacement corporel d'une pièce du mannequin (`tete`, `torse`, `jambes`, ...).
 *
 * @param {string} emplacement Clé technique d'emplacement
 * @param {Function} [t] Fonction de traduction active
 * @returns {string} Libellé localisé
 */
export function translateCostumeEmplacement(emplacement, t) {
  const normalized = String(emplacement || 'corps').trim().toLowerCase();
  const key = EMPLACEMENT_KEYS[normalized];
  if (key && typeof t === 'function') return t(key) || normalized;
  return String(emplacement || '');
}

/**
 * Traduit un statut de déclaration de retour de costume (`rendu`, `lavage`, `retouche`).
 *
 * @param {string} status Statut technique enregistré sur l'inscription
 * @param {Function} [t] Fonction de traduction active
 * @returns {string} Libellé localisé
 */
export function translateCostumeReturnStatus(status, t) {
  if (!status) return '';
  const key = RETURN_STATUS_KEYS[String(status).trim().toLowerCase()];
  if (key && typeof t === 'function') return t(key) || String(status);
  return String(status);
}

/**
 * Construit les onglets de filtre de `MonVestiaire` en masquant la section Danse
 * si elle est explicitement désactivée et qu'aucun costume existant ne la cible.
 *
 * @param {Object|null} associationConfig Configuration de l'association
 * @param {Array<Object>} costumes Liste des costumes du groupe
 * @param {Function} t Fonction de traduction active
 * @returns {Array<{ id: string, label: string }>} Onglets de filtre
 */
export function resolveCostumeFilterTabs(associationConfig, costumes = [], t) {
  const hasDanceCostume = (costumes || []).some(
    (c) => String(c?.targetCategory || '').trim().toLowerCase() === 'danse'
  );
  const tabs = [
    { id: 'tous', label: `${t('costumerie.tousLesCostumes')}${costumes.length})` }
  ];
  if (!isDanceSectionDisabled(associationConfig) || hasDanceCostume) {
    tabs.push({ id: 'Danse', label: t('costumerie.danse') });
  }
  tabs.push({ id: 'Percussion', label: t('costumerie.percussion') });
  return tabs;
}

/**
 * Calcule les comptages synthétiques de tailles de hauts et de bas des membres actifs.
 *
 * @param {Array<Object>} members Membres actifs de l'association
 * @returns {{ tshirtsCounts: Object, pantsCounts: Object }} Synthèses par taille
 */
export function computeMemberSizeStats(members = []) {
  const tshirtsCounts = { S: 0, M: 0, L: 0, XL: 0, XXL: 0, [UNSPECIFIED_SIZE_KEY]: 0 };
  const pantsCounts = { XS: 0, S: 0, M: 0, L: 0, XL: 0, XXL: 0, [UNSPECIFIED_SIZE_KEY]: 0 };

  (members || []).forEach((member) => {
    const tshirt = member.tailleTshirt;
    if (tshirt && tshirtsCounts[tshirt] !== undefined) {
      tshirtsCounts[tshirt] += 1;
    } else {
      tshirtsCounts[UNSPECIFIED_SIZE_KEY] += 1;
    }

    const pant = member.taillePantalon;
    if (pant && pantsCounts[pant] !== undefined) {
      pantsCounts[pant] += 1;
    } else {
      pantsCounts[UNSPECIFIED_SIZE_KEY] += 1;
    }
  });

  return { tshirtsCounts, pantsCounts };
}
