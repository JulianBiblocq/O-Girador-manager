/**
 * Constantes et helpers purs pour le régime d'attribution et la gestion
 * des dépôts de garantie / cautions des instruments d'inventaire.
 */

export const REGIME_ATTRIBUTION_OPTIONS = [
  { id: 'pret_gratuit', i18nKey: 'inventory.regimePretGratuit', descKey: 'inventory.regimePretGratuitDesc' },
  { id: 'cotisation', i18nKey: 'inventory.regimeCotisation', descKey: 'inventory.regimeCotisationDesc' },
  { id: 'personnel', i18nKey: 'inventory.regimePersonnel', descKey: 'inventory.regimePersonnelDesc' }
];

export const CAUTION_STATUS_OPTIONS = [
  { id: 'non_requise', i18nKey: 'inventory.cautionStatusNonRequise' },
  { id: 'en_attente', i18nKey: 'inventory.cautionStatusEnAttente' },
  { id: 'recue', i18nKey: 'inventory.cautionStatusRecue' },
  { id: 'restituee', i18nKey: 'inventory.cautionStatusRestituee' }
];

export const CAUTION_TYPES = [
  { id: 'cheque', i18nKey: 'inventory.cautionTypeCheque' },
  { id: 'especes', i18nKey: 'inventory.cautionTypeEspeces' },
  { id: 'virement', i18nKey: 'inventory.cautionTypeVirement' }
];

/**
 * Retourne le libellé traduit du régime de mise à disposition.
 *
 * @param {string} regime Identifiant technique persisté en base
 * @param {Function} [t] Fonction de traduction
 * @returns {string}
 */
export const getRegimeLabel = (regime, t) => {
  const opt = REGIME_ATTRIBUTION_OPTIONS.find((item) => item.id === regime) || REGIME_ATTRIBUTION_OPTIONS[0];
  return t ? t(opt.i18nKey) : opt.id;
};

/**
 * Retourne le libellé traduit d'un statut de caution.
 *
 * @param {string} status Identifiant technique du statut de caution
 * @param {Function} [t] Fonction de traduction
 * @returns {string}
 */
export const getCautionStatusLabel = (status, t) => {
  const opt = CAUTION_STATUS_OPTIONS.find((item) => item.id === status);
  if (!opt) return status || '';
  return t ? t(opt.i18nKey) : opt.id;
};

/**
 * Retourne le libellé traduit d'un moyen de garantie de caution.
 *
 * @param {string} type Identifiant technique du moyen de garantie
 * @param {Function} [t] Fonction de traduction
 * @returns {string}
 */
export const getCautionTypeLabel = (type, t) => {
  const opt = CAUTION_TYPES.find((item) => item.id === type);
  if (!opt) return type || '';
  return t ? t(opt.i18nKey) : opt.id;
};

/**
 * Normalise l'attribution et la caution d'un instrument avec rétrocompatibilité totale.
 *
 * @param {Object} inst Instrument issu de Firestore ou du formulaire
 * @returns {{ regimeMiseADisposition: string, cautionRequise: boolean, caution: Object }}
 */
export const normalizeInstrumentAttribution = (inst) => {
  if (!inst) {
    return {
      regimeMiseADisposition: 'pret_gratuit',
      cautionRequise: false,
      caution: {
        montant: 150,
        statut: 'non_requise',
        type: 'cheque',
        referencePiece: '',
        dateReception: null,
        encaisse: false
      }
    };
  }

  // Déduction du régime par défaut pour les instruments existants
  const isPersonal = inst.proprietaire && inst.proprietaire !== 'Association';
  const regime = inst.regimeMiseADisposition || (isPersonal ? 'personnel' : 'pret_gratuit');

  // Détection rétrocompatible de l'exigence de caution
  const rawCaution = inst.caution || {};
  let cautionRequise = false;
  if (inst.cautionRequise !== undefined) {
    cautionRequise = Boolean(inst.cautionRequise);
  } else if (rawCaution.statut && rawCaution.statut !== 'non_requise') {
    cautionRequise = true;
  }

  const cautionStatut = cautionRequise
    ? (rawCaution.statut && rawCaution.statut !== 'non_requise' ? rawCaution.statut : 'en_attente')
    : 'non_requise';

  const refPiece = rawCaution.referencePiece || rawCaution.reference || '';
  const typeGarantie = rawCaution.type || rawCaution.typeGarantie || 'cheque';

  return {
    regimeMiseADisposition: regime,
    cautionRequise,
    caution: {
      montant: rawCaution.montant !== undefined && rawCaution.montant !== null ? Number(rawCaution.montant) : 150,
      statut: cautionStatut,
      type: typeGarantie,
      referencePiece: refPiece,
      reference: refPiece,
      typeGarantie: typeGarantie,
      dateReception: rawCaution.dateReception || null,
      dateRestitution: rawCaution.dateRestitution || null,
      encaisse: Boolean(rawCaution.encaisse)
    }
  };
};
