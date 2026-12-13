/**
 * Service Firestore et PDF dédié aux mutations de compte-rendu de réunion
 * (propagation aux créneaux de sondage, soumission relecture, remise en brouillon,
 * import de modèle d'ordre du jour et téléchargement du PDF officiel).
 */

import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { updateAgendaEvent } from './agendaEventService';
import { generateCompteRenduPDF } from '../utils/pdfGenerator';
import { triggerEventStatusAutomation } from '../utils/automationEngine';

/**
 * Propage une mise à jour sur tous les autres créneaux d'un même sondage de réunion (filtré par groupId).
 */
export async function propagateReunionPollUpdates(event, updates) {
  if (!event?.pollGroupId) return;
  const pollConstraints = [where('pollGroupId', '==', event.pollGroupId)];
  if (event.groupId) pollConstraints.push(where('groupId', '==', event.groupId));
  const pollSnap = await getDocs(query(collection(db, 'events'), ...pollConstraints));
  if (pollSnap.empty) return;

  const promises = [];
  pollSnap.forEach((docSnap) => {
    if (docSnap.id !== event.id) {
      promises.push(updateAgendaEvent({ eventId: docSnap.id, groupId: event.groupId || '', updates }));
    }
  });
  await Promise.all(promises);
}

/**
 * Soumet un brouillon de compte-rendu en phase `attente_relecture` et déclenche la notification.
 */
export async function submitReportForReviewDoc({
  event,
  points,
  autoValidateAfter7Days,
  validationMode,
  selectedValidationTags,
  resolvedValidators,
  groupId
}) {
  const nowIso = new Date().toISOString();
  const autoValidateAtIso = autoValidateAfter7Days
    ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    : null;

  await updateAgendaEvent({
    eventId: event.id,
    groupId: groupId || event.groupId || '',
    updates: {
      pointsOrdreDuJour: points,
      compteRenduStatus: 'attente_relecture',
      compteRenduApprovals: {},
      autoValidateAfter7Days: Boolean(autoValidateAfter7Days),
      compteRenduSubmittedAt: nowIso,
      compteRenduUpdatedAt: nowIso,
      compteRenduAutoValidateAt: autoValidateAtIso,
      compteRenduValidationMode: validationMode,
      compteRenduValidationTags: validationMode === 'present_by_tags' ? selectedValidationTags : [],
      compteRenduValidators: resolvedValidators
    }
  });

  if (groupId) {
    try {
      await triggerEventStatusAutomation(groupId, { ...event, id: event.id }, 'reportValidation');
    } catch (triggerErr) {
      console.error('Erreur déclenchement notification relecture :', triggerErr);
    }
  }
}

/**
 * Repasse un compte-rendu en brouillon en réinitialisant les votes d'approbation.
 */
export async function revertReportToDraftDoc(eventId, groupId = '') {
  await updateAgendaEvent({
    eventId,
    groupId,
    updates: {
      compteRenduStatus: 'brouillon',
      compteRenduApprovals: {},
      compteRenduAutoValidateAt: null
    }
  });
}

/**
 * Formate et importe un modèle d'ordre du jour sur la réunion (et ses créneaux de sondage).
 */
export async function persistImportedAgendaTemplate({ event, formattedPoints, reportStatus }) {
  await updateAgendaEvent({
    eventId: event.id,
    groupId: event.groupId || '',
    updates: {
      pointsOrdreDuJour: formattedPoints,
      compteRenduUpdatedAt: new Date().toISOString(),
      ...(reportStatus === '' ? { compteRenduStatus: 'brouillon' } : {})
    }
  });
  await propagateReunionPollUpdates(event, { pointsOrdreDuJour: formattedPoints });
}

/**
 * Génère et télécharge le PDF officiel d'un compte-rendu de réunion.
 */
export function downloadOfficialReportPdf({ event, localPoints, localAudience, presents, associationSettings }) {
  const presentsNames = presents.map((ins) => ins.userName || 'Membre anonyme');
  const isCA = (localAudience === 'ca' || event.audience === 'ca' || event.portee === 'ca');
  const enrichedEvent = {
    ...event,
    audience: isCA ? 'ca' : 'publique',
    invitesOuPublicCount: event.invitesOuPublicCount || 0
  };
  const pdfDoc = generateCompteRenduPDF(
    enrichedEvent,
    localPoints,
    presentsNames,
    associationSettings || event.associationSettings || 'O Girador'
  );
  const safeTitle = event.titre ? event.titre.replace(/[^a-zA-Z0-9]/g, '_') : 'Reunion';
  pdfDoc.save(`Compte_Rendu_${isCA ? 'CA_' : 'Public_'}${safeTitle}.pdf`);
}
