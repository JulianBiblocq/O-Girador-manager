/**
 * Utilitaires purs de résolution anatomique et de statut pour le visualiseur
 * technique d'instruments (`InstrumentVisualizer.jsx`).
 *
 * Préserve intégralement les schémas spécialisés (Alfaia/Caixa, Agbê, Mineiro, Gonguê)
 * tout en garantissant un rendu générique multi-univers isolé par slot pour
 * Surdo, Repinique, Tamborim, Chocalho, Berimbau, Pandeiro, etc.
 */

/**
 * Normalise une chaîne (sans accents, en minuscules) pour la détection sémantique.
 *
 * @param {string} str Chaîne source
 * @returns {string} Chaîne normalisée
 */
export function normalizeVisualizerString(str) {
  if (!str) return '';
  return String(str).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Résout la famille de schéma visuel dédiée à partir du type de modèle.
 *
 * @param {string} modelType Type d'instrument du modèle
 * @returns {'alfaia_drum' | 'agbe' | 'mineiro' | 'gongue' | 'generic'} Famille visuelle
 */
export function resolveVisualizerFamily(modelType) {
  const mType = normalizeVisualizerString(modelType);
  if (mType.includes('alfaia') || mType.includes('caixa')) return 'alfaia_drum';
  if (mType.includes('agbe') || mType.includes('abe')) return 'agbe';
  if (mType.includes('mineiro')) return 'mineiro';
  if (mType.includes('gongue')) return 'gongue';
  return 'generic';
}

/**
 * Associe un libellé de pièce de nomenclature à sa tranche SVG spécialisée
 * (ou retourne `'generic'` pour les instruments hors gabarit spécialisé).
 *
 * @param {string} slotName Nom ou libellé de la pièce
 * @param {string} modelType Type de modèle d'instrument
 * @returns {string} Clé de tranche SVG
 */
export function getSliceKeyForSlot(slotName, modelType) {
  const norm = normalizeVisualizerString(slotName);
  const family = resolveVisualizerFamily(modelType);

  if (family === 'alfaia_drum') {
    if ((norm.includes('cerclage') || norm.includes('cercle') || norm.includes('aro')) && (norm.includes('haut') || norm.includes('frappe') || norm.includes('superi') || norm.includes('1'))) {
      return 'top_hoop';
    }
    if ((norm.includes('cerclage') || norm.includes('cercle') || norm.includes('aro')) && (norm.includes('bas') || norm.includes('resonance') || norm.includes('inferi') || norm.includes('2'))) {
      return 'bottom_hoop';
    }
    if ((norm.includes('peau') || norm.includes('pele')) && (norm.includes('haut') || norm.includes('frappe') || norm.includes('batedeira') || norm.includes('1'))) {
      return 'top_skin';
    }
    if ((norm.includes('peau') || norm.includes('pele')) && (norm.includes('bas') || norm.includes('resonance') || norm.includes('resposta') || norm.includes('2'))) {
      return 'bottom_skin';
    }
    if ((norm.includes('anneau') || norm.includes('anel')) && (norm.includes('haut') || norm.includes('frappe') || norm.includes('superi') || norm.includes('1'))) {
      return 'top_ring';
    }
    if ((norm.includes('anneau') || norm.includes('anel')) && (norm.includes('bas') || norm.includes('resonance') || norm.includes('inferi') || norm.includes('2'))) {
      return 'bottom_ring';
    }
    if (norm.includes('fut') || norm.includes('corps') || norm.includes('casco')) return 'shell';
    if (norm.includes('corde') || norm.includes('cordage') || norm.includes('corda')) return 'ropes';
  }

  if (family === 'agbe') {
    if (norm.includes('col') || norm.includes('embouchure') || norm.includes('boca')) return 'neck';
    if ((norm.includes('couronne') || norm.includes('coroa')) && (norm.includes('haut') || norm.includes('superior') || norm.includes('1'))) return 'top_crown';
    if ((norm.includes('couronne') || norm.includes('coroa')) && (norm.includes('bas') || norm.includes('fermeture') || norm.includes('inferior') || norm.includes('2'))) return 'bottom_crown';
    if (norm.includes('filet') || norm.includes('perle') || norm.includes('tissage') || norm.includes('rede') || norm.includes('conta')) return 'net';
    if (norm.includes('calebasse') || norm.includes('corps') || norm.includes('gourde') || norm.includes('cabaca')) return 'body';
  }

  if (family === 'mineiro') {
    if ((norm.includes('couvercle') || norm.includes('tampa')) && (norm.includes('gauche') || norm.includes('esquerd') || norm.includes('1'))) return 'left_lid';
    if ((norm.includes('couvercle') || norm.includes('tampa')) && (norm.includes('droit') || norm.includes('direit') || norm.includes('2'))) return 'right_lid';
    if (norm.includes('tube') || norm.includes('corps') || norm.includes('tubo') || norm.includes('cilindro')) return 'tube';
    if (norm.includes('graine') || norm.includes('bille') || norm.includes('semente')) return 'seeds';
  }

  if (family === 'gongue') {
    if (norm.includes('cone') || norm.includes('cloche') || norm.includes('campana')) return 'cone';
    if (norm.includes('anneau') || norm.includes('ceinture') || norm.includes('argola')) return 'belt_ring';
    if (norm.includes('tige') || norm.includes('poignee') || norm.includes('haste') || norm.includes('cabo')) return 'stem';
    if (norm.includes('fer plat') || norm.includes('genou') || norm.includes('chapa')) return 'knee_plate';
  }

  return 'generic';
}

/**
 * Construit le dictionnaire des états visuels par tranche (ou par slot unique
 * en mode générique multi-univers) avec libellés traduits.
 *
 * @param {Object} params
 * @param {Array} params.slots Emplacements du modèle
 * @param {string} params.modelType Type d'instrument du modèle
 * @param {Object} params.assignedMap Correspondance slotId -> inventoryPartId
 * @param {Array} params.inventoryParts Liste des pièces physiques
 * @param {Function} params.t Fonction de traduction active
 * @returns {Object} Dictionnaire indexé par clé de tranche ou `slotId`
 */
export function buildVisualizerSliceStates({
  slots = [],
  modelType = '',
  assignedMap = {},
  inventoryParts = [],
  t
}) {
  const family = resolveVisualizerFamily(modelType);
  const states = {};

  slots.forEach((slot, index) => {
    const rawKey = family === 'generic'
      ? (slot.slotId || `generic_${index}`)
      : getSliceKeyForSlot(slot.nom || slot.slotLabel, modelType);
    const sliceKey = rawKey === 'generic' ? (slot.slotId || `generic_${index}`) : rawKey;

    let status = 'unassigned';
    let progressLabel = t('lutherieUi.visualizerNotStarted');

    const invId = assignedMap[slot.slotId];
    if (invId) {
      const invPart = inventoryParts.find((p) => p.id === invId);
      if (invPart) {
        const currentStep = invPart.currentStepIndex || 0;
        const totalSteps = slot.chapitres?.length || 1;
        const statutEtape = invPart.statutEtape || 'en_cours';

        if (statutEtape === 'a_valider' || statutEtape === 'en_attente_controle') {
          status = 'to_control';
          progressLabel = t('lutherieUi.visualizerToReview', {
            current: currentStep + 1,
            total: totalSteps
          });
        } else if (statutEtape === 'terminee' || (statutEtape === 'valide' && currentStep >= totalSteps - 1) || totalSteps === 0) {
          status = 'finished';
          progressLabel = t('lutherieUi.statusFinished');
        } else {
          status = 'in_progress';
          progressLabel = t('lutherieUi.visualizerInProgress', {
            current: currentStep + 1,
            total: totalSteps
          });
        }
      }
    }

    states[sliceKey] = {
      slot,
      status,
      label: `${slot.nom || slot.slotLabel} - ${progressLabel}`
    };
  });

  return states;
}
