/**
 * Sous-module Mode Démo pour les actions Lutherie (Projets, Pièces, Validation)
 * et les 3 Actions Adhérent de `manageLogisticsLutherie`.
 */

import { getDemoDoc, setDemoDoc, updateDemoDoc, deleteDemoDoc } from './demoManager.js';
import {
  normalizeLot6Token,
  canAccessLot6Lutherie,
  canValidateLot6WorkshopStep
} from '../utils/lot6PoleAccessUtils.js';
import { simulateDemoLutherieCatalog } from './demoLutherieCatalogSimulator.js';
import { mergeInstrumentLutherieSpecPatch } from '../utils/lutherieSpecUtils.js';

/** Construit une erreur conforme au contrat `HttpsError`. */
export function makeDemoError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

/** Génère un identifiant unique local en Mode Démo. */
export function makeDemoId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

/** Charge un document du magasin Démo et vérifie son `groupId`. */
export function requireDemoScopedDoc(collectionName, docId, expectedGroupId, isSysAdmin) {
  const cleanId = String(docId || '').trim();
  const existing = cleanId ? getDemoDoc(collectionName, cleanId) : null;
  if (!existing) throw makeDemoError('not-found', `Document introuvable (${collectionName}).`);
  const docGroup = String(existing.groupId || '').trim();
  if (!isSysAdmin && normalizeLot6Token(docGroup) !== normalizeLot6Token(expectedGroupId)) {
    throw makeDemoError('permission-denied', 'Accès refusé : autre association (Mode Démo).');
  }
  return { id: cleanId, data: existing, groupId: docGroup || expectedGroupId };
}

/** Exécute les 3 actions adhérent en Mode Démo. */
export function simulateDemoMemberMaterialAction({ action, payload, profile, callerUid, groupId, isSysAdmin }) {
  const nowIso = new Date().toISOString();
  if (action === 'declare_member_movement') {
    const inst = requireDemoScopedDoc('inventory', payload.instrumentId, groupId, isSysAdmin);
    const pendingMovement = {
      type: payload.movementType || 'return_to_local',
      fromUserId: callerUid,
      toUserId: payload.movementType === 'transfer' ? (payload.toUserId || null) : null,
      date: nowIso,
      note: String(payload.note || '').trim(),
      status: 'pending'
    };
    updateDemoDoc('inventory', inst.id, { pendingMovement });
    return { ok: true, demo: true, action, instrumentId: inst.id, pendingMovement };
  }
  if (action === 'report_member_damage') {
    const desc = String(payload.description || '').trim();
    const reporter = `${profile.prenom || ''} ${profile.nom || ''}`.trim() || 'Adhérent';
    let partId = null;
    let instrumentId = null;
    if (payload.targetType === 'part') {
      const part = requireDemoScopedDoc('inventory_parts', payload.partId, groupId, isSysAdmin);
      updateDemoDoc('inventory_parts', part.id, {
        status: 'À réparer', etat: 'À réparer',
        notes: `${part.data.notes ? `${part.data.notes}\n` : ''}[Casse signalée par ${reporter}] ${desc}`
      });
      partId = part.id;
    }
    if (payload.targetType === 'instrument' || payload.instrumentId) {
      const inst = requireDemoScopedDoc('inventory', payload.instrumentId, groupId, isSysAdmin);
      updateDemoDoc('inventory', inst.id, {
        etat: 'À réparer',
        notes: `${inst.data.notes ? `${inst.data.notes}\n` : ''}[Casse signalée par ${reporter}] ${desc}`
      });
      instrumentId = inst.id;
    }
    return { ok: true, demo: true, action, targetType: payload.targetType || 'instrument', partId, instrumentId };
  }
  const part = requireDemoScopedDoc('inventory_parts', payload.partId, groupId, isSysAdmin);
  updateDemoDoc('inventory_parts', part.id, { statutEtape: 'en_attente_controle', submittedBy: callerUid, submittedAt: nowIso });
  if (payload.projectId && payload.slotId) {
    const proj = requireDemoScopedDoc('inventory_projects', payload.projectId, groupId, isSysAdmin);
    const slots = proj.data.slotsWorkflow || {};
    updateDemoDoc('inventory_projects', proj.id, {
      slotsWorkflow: { ...slots, [payload.slotId]: { ...(slots[payload.slotId] || {}), statutEtape: 'en_attente_controle' } },
      updatedAt: nowIso
    });
  }
  return { ok: true, demo: true, action, partId: part.id, statutEtape: 'en_attente_controle' };
}

/** Exécute les actions Lutherie (Projets, Pièces, Validation et Catalogue) en Mode Démo. */
export function simulateDemoLutherieAction({ action, payload, profile, assoc, callerUid, groupId, isSysAdmin }) {
  const nowIso = new Date().toISOString();
  const baseAccess = {
    profileData: profile,
    permissionsMatrice: assoc?.permissionsMatrice || null,
    tagsDisponibles: assoc?.tagsDisponibles || assoc?.tags || [],
    targetGroupId: groupId,
    serverMode: true
  };
  const assertLutherie = (tabId) => {
    if (!canAccessLot6Lutherie({ ...baseAccess, tabId })) {
      throw makeDemoError('permission-denied', 'Droits Lutherie insuffisants (Mode Démo).');
    }
  };

  if (action === 'validate_workshop_step') {
    if (!canValidateLot6WorkshopStep(baseAccess)) {
      throw makeDemoError('permission-denied', 'Permission canValidateWorkshopSteps requise (Mode Démo).');
    }
    if (payload.partId) {
      requireDemoScopedDoc('inventory_parts', payload.partId, groupId, isSysAdmin);
      if (payload.partUpdates) updateDemoDoc('inventory_parts', payload.partId, payload.partUpdates);
    }
    if (payload.projectId) {
      requireDemoScopedDoc('inventory_projects', payload.projectId, groupId, isSysAdmin);
      if (payload.projectUpdates) updateDemoDoc('inventory_projects', payload.projectId, { ...payload.projectUpdates, updatedAt: nowIso });
    }
    return { ok: true, demo: true, action, partId: payload.partId || null, projectId: payload.projectId || null };
  }

  if (['create_project', 'update_project', 'delete_project', 'baptize_project_instrument'].includes(action)) {
    assertLutherie('inventory-projects');
    if (action === 'create_project') {
      const id = makeDemoId('demo_proj');
      setDemoDoc('inventory_projects', id, { id, ...(payload.projectData || {}), groupId, statut: 'En cours', createdAt: nowIso, updatedAt: nowIso });
      return { ok: true, demo: true, action, id };
    }
    const proj = requireDemoScopedDoc('inventory_projects', payload.projectId, groupId, isSysAdmin);
    if (action === 'delete_project') {
      deleteDemoDoc('inventory_projects', proj.id);
      return { ok: true, demo: true, action, deletedId: proj.id };
    }
    if (action === 'update_project') {
      updateDemoDoc('inventory_projects', proj.id, { ...(payload.updates || {}), updatedAt: nowIso });
      return { ok: true, demo: true, action, id: proj.id };
    }
    const instId = makeDemoId('demo_inst');
    const partIds = Array.isArray(payload.assignedPartsIds) ? payload.assignedPartsIds : [];
    setDemoDoc('inventory', instId, { id: instId, ...mergeInstrumentLutherieSpecPatch(null, payload.instrumentData), groupId, nomenclature: partIds, createdAt: nowIso });
    partIds.forEach((pid) => {
      requireDemoScopedDoc('inventory_parts', pid, groupId, isSysAdmin);
      updateDemoDoc('inventory_parts', pid, { status: 'Assemble', instrumentAssocie_id: instId });
    });
    updateDemoDoc('inventory_projects', proj.id, { status: 'termine', statut: 'Terminé', statutProjet: 'termine', updatedAt: nowIso });
    return { ok: true, demo: true, action, instrumentId: instId, projectId: proj.id };
  }

  if (['save_part', 'batch_create_parts', 'split_part', 'delete_part', 'update_part_workflow', 'repair_replace_part'].includes(action)) {
    assertLutherie('inventory-parts');
    if (action === 'save_part') {
      if (payload.partId) {
        requireDemoScopedDoc('inventory_parts', payload.partId, groupId, isSysAdmin);
        updateDemoDoc('inventory_parts', payload.partId, { ...(payload.partData || {}), groupId });
        return { ok: true, demo: true, action, id: payload.partId };
      }
      const id = makeDemoId('demo_part');
      setDemoDoc('inventory_parts', id, { id, ...(payload.partData || {}), groupId });
      return { ok: true, demo: true, action, id };
    }
    if (action === 'batch_create_parts') {
      const createdIds = (payload.parts || []).map((item) => {
        const id = makeDemoId('demo_part');
        setDemoDoc('inventory_parts', id, { id, ...item, groupId });
        return id;
      });
      return { ok: true, demo: true, action, createdIds };
    }
    if (action === 'repair_replace_part') {
      const oldP = requireDemoScopedDoc('inventory_parts', payload.oldPartId, groupId, isSysAdmin);
      const newP = requireDemoScopedDoc('inventory_parts', payload.replacementPartId, groupId, isSysAdmin);
      const inst = requireDemoScopedDoc('inventory', payload.instrumentId, groupId, isSysAdmin);
      updateDemoDoc('inventory_parts', oldP.id, { status: 'Au rebut', etat: 'À réparer', instrumentAssocie_id: null });
      updateDemoDoc('inventory_parts', newP.id, { status: 'Assemblé', instrumentAssocie_id: inst.id });
      updateDemoDoc('inventory', inst.id, { nomenclature: (inst.data.nomenclature || []).filter((i) => i !== oldP.id).concat(newP.id) });
      return { ok: true, demo: true, action, instrumentId: inst.id };
    }
    const part = requireDemoScopedDoc('inventory_parts', payload.partId, groupId, isSysAdmin);
    if (action === 'delete_part') {
      deleteDemoDoc('inventory_parts', part.id);
      return { ok: true, demo: true, action, deletedId: part.id };
    }
    if (action === 'split_part') {
      const qty = Math.max(2, parseInt(payload.quantite || part.data.quantite, 10) || 2);
      const base = payload.cleanBase || part.data.nom || 'Pièce';
      const start = Math.max(1, parseInt(payload.startNumber, 10) || 1);
      updateDemoDoc('inventory_parts', part.id, { nom: `${base} #${start}`, quantite: 1 });
      for (let i = 1; i < qty; i++) {
        const id = makeDemoId('demo_part');
        setDemoDoc('inventory_parts', id, { ...part.data, id, groupId, nom: `${base} #${start + i}`, quantite: 1 });
      }
      return { ok: true, demo: true, action, id: part.id, count: qty };
    }
    updateDemoDoc('inventory_parts', part.id, payload.updates || {});
    return { ok: true, demo: true, action, id: part.id };
  }

  return simulateDemoLutherieCatalog({
    action, payload, assoc, callerUid, groupId, isSysAdmin, assertLutherie,
    requireScoped: requireDemoScopedDoc, makeDemoError, makeDemoId
  });
}
