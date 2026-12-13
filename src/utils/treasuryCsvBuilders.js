import { getCurrencySymbol, toCents, fromCents } from './treasuryMathUtils.js';

/**
 * Sérialise une matrice de lignes au format CSV compatible Excel (BOM UTF-8 + séparateur `;`).
 *
 * @param {Array<Array<unknown>>} matrix - Tableau des lignes (en-tête + données)
 * @returns {string} Contenu CSV complet avec BOM UTF-8
 */
export function serializeCsvMatrix(matrix) {
  return '\uFEFF' + matrix
    .map((row) => row.map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(';'))
    .join('\n');
}

/**
 * Construit le contenu CSV du suivi des cotisations et cautions matériel.
 *
 * @param {Object} params - Données filtrées et contexte d'affichage
 * @returns {string} Contenu CSV prêt à télécharger
 */
export function buildCotisationsCsvContent({
  members = [],
  optionsCotisation = [],
  baseAdhesionAmount = 0,
  cautionsByMember = {},
  associationSettings,
  t
}) {
  const symbol = getCurrencySymbol(associationSettings);
  const headers = [
    t('widgetTreasury.tableMemberName'),
    t('widgetTreasury.tableBaseAdhesion'),
    t('widgetTreasury.tableOptions'),
    `${t('widgetTreasury.tableTotalDue')} (${symbol})`,
    t('widgetTreasury.tablePaymentStatus'),
    t('treasury.cotCsvLoanedEquipment'),
    t('treasury.cotCsvCautionRequired', { symbol }),
    t('treasury.cotCsvCautionStatus'),
    t('treasury.cotCsvGuaranteeRef')
  ];

  const rows = members.map((member) => {
    const fullName = `${member.prenom || ''} ${member.nom || ''}`.trim();
    const hasBase = member.adhesionBase !== false;
    const baseMembership = hasBase ? t('common.yes') : t('common.no');

    const chosenOptionsList = (member.selectedOptions || [])
      .map((optId) => optionsCotisation.find((o) => o.id === optId)?.nom || null)
      .filter(Boolean)
      .join(', ');

    const baseCents = hasBase ? toCents(baseAdhesionAmount) : 0;
    const optionsCents = (member.selectedOptions || []).reduce((sum, optId) => {
      const opt = optionsCotisation.find((o) => o.id === optId);
      return sum + (opt ? toCents(opt.montant ?? opt.amount) : 0);
    }, 0);
    const totalDue = fromCents(baseCents + optionsCents).toFixed(2);

    let paymentStatusStr = t('widgetTreasury.unpaid');
    if (member.paymentStatus === 'paid' || member.cotisation?.statut === 'a_jour') {
      paymentStatusStr = t('widgetTreasury.upToDate');
    } else if (member.paymentStatus === 'en_cours' || member.cotisation?.statut === 'en_cours') {
      paymentStatusStr = t('treasury.cotCsvStatusInProgress3x');
    } else if (member.paymentStatus === 'partial') {
      paymentStatusStr = t('widgetTreasury.partial');
    } else if (member.paymentStatus === 'exempted' || member.isCotisationExoneree === true) {
      paymentStatusStr = t('widgetTreasury.exempted');
    }

    const caution = cautionsByMember?.[member.id] || { statutGlobal: 'na', totalCaution: 0, instruments: [] };
    const equipmentList = caution.instruments.map((i) => i.nom).join(', ') || t('treasury.cotCsvNone');
    const cautionAmount = fromCents(toCents(caution.totalCaution)).toFixed(2);
    let cautionStatusLabel = 'N/A';
    if (caution.statutGlobal === 'recue') cautionStatusLabel = t('treasury.cotCsvCautionReceived');
    else if (caution.statutGlobal === 'en_attente') cautionStatusLabel = t('treasury.cotCsvCautionPending');

    const guaranteeRefs = caution.instruments
      .map((i) => {
        const typeLabel = i.type || i.typeGarantie || t('treasury.cotCautionDefaultType');
        const ref = i.referencePiece || i.reference;
        return `${typeLabel}${ref ? ` (${ref})` : ''}`;
      })
      .join(', ');

    return [
      fullName,
      baseMembership,
      chosenOptionsList,
      totalDue,
      paymentStatusStr,
      equipmentList,
      cautionAmount,
      cautionStatusLabel,
      guaranteeRefs
    ];
  });

  return serializeCsvMatrix([headers, ...rows]);
}

/**
 * Construit le contenu CSV bilingue des remboursements kilométriques par conducteur.
 *
 * @param {Object} params - Liste des conducteurs, réglages associatifs et traducteur
 * @returns {string} Contenu CSV complet
 */
export function buildKilometricCsvContent({ memberList = [], associationSettings, t }) {
  const symbol = getCurrencySymbol(associationSettings);
  const headers = [
    t('treasury.kmCsvDriver'),
    t('treasury.kmCsvTripsCount'),
    t('treasury.kmCsvTotalKm'),
    t('treasury.kmCsvAmountDue', { symbol })
  ];

  const rows = memberList.map((m) => [
    m.nom,
    m.trips.filter((trip) => trip.isEligible).length,
    m.totalKm,
    m.totalRefund.toFixed(2)
  ]);

  return serializeCsvMatrix([headers, ...rows]);
}
