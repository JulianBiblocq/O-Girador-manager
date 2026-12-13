/**
 * Utilitaire d'export CSV bilingue FR | PT-BR des affectations et vœux du Casting Mestria.
 * Extrait de `MestreOrientationCasting.jsx` pour garantir le Mode Cliquet strict (<= 145 lignes utiles).
 */
import { resolveMemberArtisticProfile } from '../../utils/memberArtisticProfileUtils.js';

/**
 * Construit le contenu CSV UTF-8 (avec BOM) des affectations de la troupe.
 *
 * @param {Object} params
 * @param {Array<Object>} params.members - Membres à exporter
 * @param {boolean} params.hasDanceSection - Activation de la section Danse sur l'association
 * @param {Function} params.isPercussionistMember - Prédicat percussionniste
 * @param {Function} params.isDanseMember - Prédicat danseur
 * @param {Function} params.resolvePupitreForInstrument - Résolveur canonique de pupitre
 * @param {Function} params.t - Fonction de traduction FR | PT-BR
 * @returns {string} Chaîne CSV complète prête au téléchargement
 */
export function buildCastingExportCsv({
  members = [],
  hasDanceSection = true,
  isPercussionistMember,
  isDanseMember,
  resolvePupitreForInstrument,
  t
}) {
  const headers = [
    t('mestriaUi.csvFirstName'),
    t('mestriaUi.csvLastName'),
    t('mestriaUi.csvNickname'),
    t('mestriaUi.csvDisciplines'),
    t('mestriaUi.csvDanceLevel'),
    t('mestriaUi.csvSeniority'),
    t('mestriaUi.csvCurrentInstrument'),
    t('mestriaUi.csvAssignmentStatus'),
    t('mestriaUi.csvReorientationWish'),
    t('mestriaUi.csvWish1'),
    t('mestriaUi.csvWish2'),
    t('mestriaUi.csvWish3'),
    t('mestriaUi.csvBackupOldInstrument')
  ];

  const rows = members.map((m) => {
    const prenom = (m.prenom || '').replace(/"/g, '""');
    const nom = (m.nom || '').replace(/"/g, '""');
    const surnom = (m.surnom || '').replace(/"/g, '""');

    const isPerc = isPercussionistMember(m);
    const isDanse = isDanseMember(m);
    const disciplinesList = [];
    if (isPerc) disciplinesList.push(t('mestriaUi.csvDisciplinePercussion'));
    if (isDanse) disciplinesList.push(t('mestriaUi.csvDisciplineDance'));
    const disciplinesStr = disciplinesList.join(' + ');

    const niveauDanseStr = (m.niveauDanse && m.niveauDanse !== 'aucun')
      ? m.niveauDanse
      : (isDanse ? t('mestriaUi.csvNotSpecified') : t('mestriaUi.csvNone'));

    const ancienneteStr = m.estAncienMembre ? t('mestriaUi.csvReturning') : t('mestriaUi.csvNewMember');

    const artistic = resolveMemberArtisticProfile(m, { hasDanceSection });
    const resolvedCsvInst = artistic.isPureDancer
      ? '—'
      : (resolvePupitreForInstrument(artistic.validatedPercussion) || t('mestriaUi.csvPending'));
    const currentInst = resolvedCsvInst.replace(/"/g, '""');
    const statutAffectation = artistic.isPureDancer
      ? t('mestriaUi.csvDisciplineDance')
      : (artistic.hasValidatedPercussion ? t('mestriaUi.csvValidated') : t('mestriaUi.csvPending'));

    const souhaiteChangerStr = m.souhaiteChangerInstrument ? t('common.yes') : t('common.no');

    const cleanVoeux = Array.isArray(m.voeuxInstruments) && m.voeuxInstruments.length > 0
      ? m.voeuxInstruments
      : [m.voeuPrincipal, m.voeuSecondaire, m.voeuTertiaire].filter(Boolean);

    const voeu1 = (cleanVoeux[0] || '').replace(/"/g, '""');
    const voeu2 = (cleanVoeux[1] || '').replace(/"/g, '""');
    const voeu3 = (cleanVoeux[2] || '').replace(/"/g, '""');

    const renfortStr = (m.volontaireAncienInstrument || m.accordRenfortAncienInstrument)
      ? t('common.yes')
      : t('common.no');

    return [
      `"${prenom}"`,
      `"${nom}"`,
      `"${surnom}"`,
      `"${disciplinesStr}"`,
      `"${niveauDanseStr}"`,
      `"${ancienneteStr}"`,
      `"${currentInst}"`,
      `"${statutAffectation}"`,
      `"${souhaiteChangerStr}"`,
      `"${voeu1}"`,
      `"${voeu2}"`,
      `"${voeu3}"`,
      `"${renfortStr}"`
    ].join(';');
  });

  return '\uFEFF' + [headers.join(';'), ...rows].join('\n');
}

/**
 * Déclenche le téléchargement du fichier CSV des affectations de la troupe dans le navigateur.
 *
 * @param {string} csvContent - Contenu CSV UTF-8
 * @param {string} universeId - Identifiant de l'univers musical
 */
export function triggerCastingCsvDownload(csvContent, universeId = '') {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const dateStr = new Date().toISOString().slice(0, 10);
  link.setAttribute('download', `affectations_${universeId || 'troupe'}_${dateStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
