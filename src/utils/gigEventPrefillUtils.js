/**
 * Helpers purs de pré-remplissage et de liaison Agenda depuis un dossier Diffusion :
 * - Supprime le préfixe `[OPTION] - ` si la date est passée ou si le dossier est déjà confirmé
 * - Désactive les notifications Push et le provisionnement cloud sur une date passée
 * - Interdit toute rétrogradation d'un statut avancé vers `2_option` lors du rattachement.
 */

import { toIsoDateString } from './treasuryMathUtils.js';
import { isGigConfirmedStatus, normalizeGigStatus } from './diffusionUtils.js';
import { getTodayIsoDate, isPastIsoDate } from './gigPaymentDateUtils.js';
import { stripOptionPrefix, formatGigLogisticsHoraires } from '../services/gigAgendaSyncService.js';

/**
 * Construit les valeurs initiales d'événement Agenda à partir d'un dossier Diffusion.
 */
export function buildAgendaPrefillFromGig(
  gig = {},
  todayIso = getTodayIsoDate(),
  budgetLineLabel = 'Cachet de la prestation'
) {
  const gigDateIso = toIsoDateString(gig?.date);
  const isPast = isPastIsoDate(gigDateIso, todayIso);
  const isConfirmed = isGigConfirmedStatus(gig?.status);
  const isOption = !(isPast || isConfirmed);
  const cleanName = stripOptionPrefix(gig?.eventName || '');
  const budgetVal = parseFloat(gig?.amount) || 0;

  return {
    isPast,
    isConfirmed,
    isOption,
    formData: {
      titre: isOption ? `[OPTION] - ${cleanName}` : cleanName,
      type: 'prestation',
      date: gigDateIso || todayIso,
      lieu: gig?.location || '',
      horairesPassages: formatGigLogisticsHoraires(gig),
      montantRecette: budgetVal ? String(budgetVal) : '',
      budgetRecettes: budgetVal > 0 ? [{ id: '1', libelle: budgetLineLabel, montant: budgetVal }] : [],
      status: isOption ? 'a_confirmer' : 'confirme',
      isOption,
      isPublic: false,
      sendPushNotification: !isPast,
      activerRecolteMedias: !isPast
    }
  };
}

/**
 * Détermine le statut `gigs_pipeline` à enregistrer après la création ou liaison d'un événement Agenda.
 * Seul `1_demande` évolue vers `2_option` ; tous les autres statuts sont préservés tels quels.
 */
export function resolveGigStatusAfterAgendaLink(currentGigStatus) {
  const normalized = normalizeGigStatus(currentGigStatus);
  if (normalized === '1_demande') return '2_option';
  return currentGigStatus || '2_option';
}
