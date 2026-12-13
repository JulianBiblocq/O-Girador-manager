/**
 * Formules d'adhésion par défaut partagées entre la vitrine publique (`PublicRecruitmentSection`)
 * et son éditeur d'administration (`FormulesManager`), adaptées à l'interrupteur Section Danse.
 */

/**
 * Retourne les formules par défaut de la vitrine publique (masque Danse si section inactive).
 *
 * @param {boolean} [hasDanceSection=true] Indique si la section Danse est active
 * @returns {Array<Object>}
 */
export function getDefaultPublicFormules(hasDanceSection = true) {
  const formules = [
    {
      id: 'percussion',
      titre: 'Formule Percussion',
      icone: '🥁',
      description: 'Ateliers hebdomadaires de percussion collective (apprentissage des rythmes et de la technique).',
      tarif: 'Adhésion annuelle',
      avantages: [
        'Prêt des instruments inclus',
        'Accès aux répétitions & prestations',
        'Apprentissage des rythmes et de la technique'
      ]
    }
  ];

  if (hasDanceSection) {
    formules.push({
      id: 'danse',
      titre: 'Formule Danse & Chant',
      icone: '💃',
      description: 'Ateliers de danse traditionnelle brésilienne, expression scénique et chant polyphonique.',
      tarif: 'Adhésion annuelle',
      avantages: [
        'Développement corporel & chorégraphies',
        'Accès aux costumes et sorties scéniques',
        'Ouvert à tous niveaux'
      ]
    });
  }

  formules.push({
    id: 'complete',
    titre: 'Formule Complète',
    icone: '✨',
    description: hasDanceSection
      ? "Accès illimité à l'ensemble des ateliers de percussion, de danse, de chant et aux stages."
      : "Accès illimité à l'ensemble des ateliers de percussion, de chant et aux stages.",
    tarif: 'Tarif préférentiel',
    avantages: [
      'Accès à tous les ateliers de la semaine',
      'Participation prioritaire aux stages',
      'Immersion totale dans la culture du groupe'
    ]
  });

  return formules;
}

/**
 * Retourne les formules par défaut traduites pour l'éditeur d'administration (`FormulesManager`).
 *
 * @param {Function} t Fonction de traduction active
 * @param {boolean} [hasDanceSection=true] Indique si la section Danse est active
 * @returns {Array<Object>}
 */
export function buildDefaultAdminFormules(t, hasDanceSection = true) {
  const list = [
    {
      id: 'percussion',
      titre: t('vitrine.admin.recruitment.formulesManager.formulePercussion'),
      icone: '🥁',
      description: t('vitrine.admin.recruitment.formulesManager.ateliersHebdomadairesDePercussionMaracatu'),
      tarif: t('vitrine.admin.recruitment.formulesManager.adhesionAnnuelle'),
      avantages: [
        t('vitrine.admin.recruitment.formulesManager.pretDesInstrumentsInclus'),
        t('vitrine.admin.recruitment.formulesManager.accesAuxRepetitionsPrestations'),
        t('vitrine.admin.recruitment.formulesManager.apprentissageDesRythmesEtDe')
      ]
    }
  ];

  if (hasDanceSection) {
    list.push({
      id: 'danse',
      titre: t('vitrine.admin.recruitment.formulesManager.formuleDanseChant'),
      icone: '💃',
      description: t('vitrine.admin.recruitment.formulesManager.ateliersDeDanseTraditionnelleBresilienne'),
      tarif: t('vitrine.admin.recruitment.formulesManager.adhesionAnnuelle'),
      avantages: [
        t('vitrine.admin.recruitment.formulesManager.developpementCorporelChoregraphies'),
        t('vitrine.admin.recruitment.formulesManager.accesAuxCostumesEtSorties'),
        t('vitrine.admin.recruitment.formulesManager.ouvertATousNiveaux')
      ]
    });
  }

  list.push({
    id: 'complete',
    titre: t('vitrine.admin.recruitment.formulesManager.formuleComplete'),
    icone: '✨',
    description: t('vitrine.admin.recruitment.formulesManager.accesIllimiteALEnsemble'),
    tarif: t('vitrine.admin.recruitment.formulesManager.tarifPreferentiel'),
    avantages: [
      t('vitrine.admin.recruitment.formulesManager.accesATousLesAteliers'),
      t('vitrine.admin.recruitment.formulesManager.participationPrioritaireAuxStages'),
      t('vitrine.admin.recruitment.formulesManager.immersionTotaleDansLaCulture')
    ]
  });

  return list;
}
