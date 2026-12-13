/**
 * Helper pur et orchestrateur de mise à jour du workflow de slot d'un chantier Lutherie
 * (propagation vers la phase suivante + routage vers `validateWorkshopStep`,
 * `submitMemberWorkshopStep` ou `updateProject`).
 */

import {
  submitMemberWorkshopStep,
  validateWorkshopStep
} from '../services/logisticsLutherieService.js';

/** Calcule le nouvel état `slotsWorkflow` et `piecesAssignees` après une action sur un slot. */
export function computeNextProjectSlotState({ currentProject, slotId, workflowUpdates, isSlotFinished, models = [], selectedWorkflowSlot = null }) {
  const currentSlotsWf = currentProject.slotsWorkflow || {};
  const newSlotsWf = {
    ...currentSlotsWf,
    [slotId]: { ...(currentSlotsWf[slotId] || {}), ...workflowUpdates }
  };
  const updatedAssignees = [...(currentProject.piecesAssignees || [])];
  const assignedMap = updatedAssignees.reduce((acc, curr) => {
    acc[curr.modelPartId] = curr.inventoryPartId;
    return acc;
  }, {});
  const assignedInvPartId = assignedMap[slotId] || (selectedWorkflowSlot?.slot?.slotId === slotId ? selectedWorkflowSlot?.invPart?.id : null);

  if (isSlotFinished && assignedMap[slotId]) {
    const model = models.find((m) => m.id === currentProject.modelId);
    const allSlots = (model?.parts || []).flatMap((p) => {
      const qty = parseInt(p.quantiteRequise, 10) || 1;
      return Array.from({ length: qty }, (_, i) => ({
        ...p,
        slotId: qty > 1 ? `${p.id}_${i}` : p.id
      }));
    });
    const currentIdx = allSlots.findIndex((s) => s.slotId === slotId);
    if (currentIdx >= 0 && currentIdx < allSlots.length - 1) {
      const nextSlot = allSlots[currentIdx + 1];
      if (!updatedAssignees.find((a) => a.modelPartId === nextSlot.slotId)) {
        updatedAssignees.push({ modelPartId: nextSlot.slotId, inventoryPartId: assignedMap[slotId] });
      }
      if (!newSlotsWf[nextSlot.slotId]) {
        newSlotsWf[nextSlot.slotId] = { currentStepIndex: 0, statutEtape: 'en_cours', historiqueControles: [] };
      }
    }
  }

  return { newSlotsWf, updatedAssignees, assignedInvPartId };
}

/** Persiste la mise à jour d'un slot via la route serveur appropriée (validation, soumission ou édition). */
export async function persistProjectSlotWorkflow({
  groupId,
  currentProject,
  slotId,
  workflowUpdates,
  newSlotsWf,
  updatedAssignees,
  assignedInvPartId,
  updatePartWorkflow,
  updateProject
}) {
  const cleanPartUpdates = Object.entries(workflowUpdates || {}).reduce((acc, [k, v]) => {
    if (v !== undefined) acc[k] = v;
    return acc;
  }, {});
  const keys = Object.keys(cleanPartUpdates);
  const isSubmitOnly = keys.length > 0 &&
    keys.every((k) => k === 'statutEtape' || k === 'note') &&
    cleanPartUpdates.statutEtape === 'en_attente_controle';
  const isValidationDecision = Boolean(
    cleanPartUpdates.historiqueControles ||
    cleanPartUpdates.currentStepIndex !== undefined ||
    cleanPartUpdates.notesAtelier !== undefined
  );

  if (isValidationDecision) {
    await validateWorkshopStep({
      groupId,
      partId: assignedInvPartId || null,
      projectId: currentProject.id,
      partUpdates: assignedInvPartId && keys.length > 0 ? cleanPartUpdates : null,
      projectUpdates: { slotsWorkflow: newSlotsWf, piecesAssignees: updatedAssignees }
    });
    return;
  }
  if (isSubmitOnly && assignedInvPartId) {
    await submitMemberWorkshopStep({
      groupId,
      partId: assignedInvPartId,
      projectId: currentProject.id,
      slotId,
      note: cleanPartUpdates.note || ''
    });
    return;
  }
  if (assignedInvPartId && updatePartWorkflow && keys.length > 0) {
    await updatePartWorkflow(assignedInvPartId, cleanPartUpdates);
  }
  await updateProject(currentProject.id, { slotsWorkflow: newSlotsWf, piecesAssignees: updatedAssignees });
}
