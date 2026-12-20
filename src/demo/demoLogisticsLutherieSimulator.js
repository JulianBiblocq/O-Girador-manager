/**
 * Simulateur local (Mode Démo) de la callable `manageLogisticsLutherie`.
 * Applique exactement la politique RBAC du Lot 6.1-A (`lot6PoleAccessUtils.js`),
 * le blocage du sas, l'isolation `groupId`, la séparation `logistique` vs `lutherie`
 * et l'encaissement idempotent `mark_order_paid` sans aucun appel réseau.
 */

import {
  getDemoCollection,
  getDemoDoc,
  setDemoDoc,
  updateDemoDoc,
  deleteDemoDoc,
  getDemoAuthUser,
  getDemoProfileData
} from './demoManager.js';
import {
  normalizeLot6Token,
  isActiveLot6Profile,
  isAllowedLutherieDomaineClient,
  canAccessLot6Logistics,
  canAccessLot6TreasuryPayment
} from '../utils/lot6PoleAccessUtils.js';
import { mergeInstrumentLutherieSpecPatch } from '../utils/lutherieSpecUtils.js';
import {
  makeDemoError,
  makeDemoId,
  requireDemoScopedDoc,
  simulateDemoMemberMaterialAction,
  simulateDemoLutherieAction
} from './demoLutherieSimulatorHelper.js';

const MEMBER_ACTIONS = new Set([
  'declare_member_movement',
  'report_member_damage',
  'submit_member_workshop_step'
]);

const LOGISTICS_ACTIONS = new Set([
  'save_instrument',
  'update_instrument_fields',
  'delete_instrument',
  'update_logistics_kits',
  'add_collective_kit',
  'update_collective_kit',
  'delete_collective_kit',
  'create_campaign',
  'update_campaign',
  'close_campaign',
  'delete_campaign',
  'update_campaign_request',
  'batch_validate_campaign_requests',
  'delete_campaign_request',
  'confirm_order_restock',
  'notify_order_payment',
  'mark_order_paid'
]);

/** Applique les variations de consommables Lutherie en Mode Démo avec garde `domaine`. */
function applyDemoSupplyDeltas(deltas, groupId, isSysAdmin) {
  if (!Array.isArray(deltas)) return;
  for (const entry of deltas) {
    const sup = getDemoDoc('inventory_supplies', entry?.supplyId);
    if (!sup) continue;
    if (!isSysAdmin && normalizeLot6Token(sup.groupId) !== normalizeLot6Token(groupId)) {
      throw makeDemoError('permission-denied', 'Fourniture rattachée à une autre association.');
    }
    if (!isAllowedLutherieDomaineClient(sup.domaine)) {
      throw makeDemoError('permission-denied', 'Cloisonnement domaine : fourniture hors Lutherie.');
    }
    updateDemoDoc('inventory_supplies', sup.id, { quantiteStock: Number(sup.quantiteStock || 0) + Number(entry.delta || 0) });
  }
}

/** Exécute les actions Logistique et Commandes groupées dans le magasin Démo. */
function simulateDemoLogisticsAndOrders({ action, payload, profile, assoc, groupId, isSysAdmin }) {
  const nowIso = new Date().toISOString();
  const baseAccess = {
    profileData: profile,
    permissionsMatrice: assoc?.permissionsMatrice || null,
    tagsDisponibles: assoc?.tagsDisponibles || assoc?.tags || [],
    targetGroupId: groupId,
    serverMode: true
  };
  const assertLog = (tabId) => {
    if (!canAccessLot6Logistics({ ...baseAccess, tabId })) {
      throw makeDemoError('permission-denied', 'Droits Logistique insuffisants (Mode Démo).');
    }
  };

  if (action === 'save_instrument') {
    assertLog('inventory');
    if (payload.instrumentId) {
      const existing = requireDemoScopedDoc('inventory', payload.instrumentId, groupId, isSysAdmin);
      updateDemoDoc('inventory', existing.id, { ...mergeInstrumentLutherieSpecPatch(existing.data, payload.instrumentData), groupId: existing.groupId });
      applyDemoSupplyDeltas(payload.supplyDeltas, existing.groupId, isSysAdmin);
      return { ok: true, demo: true, action, id: existing.id };
    }
    const id = makeDemoId('demo_inst');
    setDemoDoc('inventory', id, { id, ...mergeInstrumentLutherieSpecPatch(null, payload.instrumentData), groupId });
    applyDemoSupplyDeltas(payload.supplyDeltas, groupId, isSysAdmin);
    return { ok: true, demo: true, action, id };
  }
  if (action === 'update_instrument_fields') {
    assertLog('inventory');
    const inst = requireDemoScopedDoc('inventory', payload.instrumentId, groupId, isSysAdmin);
    const patch = mergeInstrumentLutherieSpecPatch(inst.data, payload.updates);
    if (payload.movementLogEntry) {
      patch.historiqueMouvements = [...(inst.data.historiqueMouvements || []), payload.movementLogEntry];
    }
    if (payload.toggleAssignationUserId) {
      const curr = Array.isArray(inst.data.assignations) ? inst.data.assignations : [];
      patch.assignations = curr.includes(payload.toggleAssignationUserId)
        ? curr.filter((u) => u !== payload.toggleAssignationUserId)
        : [...curr, payload.toggleAssignationUserId];
    }
    updateDemoDoc('inventory', inst.id, patch);
    return { ok: true, demo: true, action, id: inst.id };
  }
  if (action === 'delete_instrument') {
    assertLog('inventory');
    const inst = requireDemoScopedDoc('inventory', payload.instrumentId, groupId, isSysAdmin);
    deleteDemoDoc('inventory', inst.id);
    applyDemoSupplyDeltas(payload.supplyDeltas, inst.groupId, isSysAdmin);
    return { ok: true, demo: true, action, deletedId: inst.id };
  }
  if (action === 'update_logistics_kits') {
    if (!canAccessLot6Logistics({ ...baseAccess, tabId: 'logistics-kits' }) && !canAccessLot6Logistics({ ...baseAccess, tabId: 'inventory' })) {
      throw makeDemoError('permission-denied', 'Droits Logistique insuffisants (Mode Démo).');
    }
    updateDemoDoc('associations', groupId, { logisticsKits: payload.logisticsKits || [] });
    return { ok: true, demo: true, action, groupId };
  }
  if (action === 'add_collective_kit') {
    assertLog('logistics-kits');
    const id = makeDemoId('demo_kit');
    setDemoDoc('collective_kits', id, { id, ...(payload.kitData || {}), groupId: normalizeLot6Token(groupId), createdAt: nowIso, derniereVerification: nowIso });
    return { ok: true, demo: true, action, id };
  }
  if (action === 'update_collective_kit' || action === 'delete_collective_kit') {
    assertLog('logistics-kits');
    const kit = requireDemoScopedDoc('collective_kits', payload.kitId, groupId, isSysAdmin);
    if (action === 'delete_collective_kit') {
      deleteDemoDoc('collective_kits', kit.id);
      return { ok: true, demo: true, action, deletedId: kit.id };
    }
    updateDemoDoc('collective_kits', kit.id, { ...(payload.updates || {}), updatedAt: nowIso });
    return { ok: true, demo: true, action, id: kit.id };
  }
  if (action === 'mark_order_paid') {
    const req = requireDemoScopedDoc('campaignRequests', payload.requestId, groupId, isSysAdmin);
    const okOrders = canAccessLot6Logistics({ ...baseAccess, tabId: 'orders' });
    const okTreasury = canAccessLot6TreasuryPayment(baseAccess);
    if (!okOrders && !okTreasury) throw makeDemoError('permission-denied', 'Droits Commandes/Trésorerie requis.');
    const txId = `order_req_${String(req.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    const existingTx = getDemoDoc('transactions', txId);
    const amountEur = Math.round(Number(payload.amountEur ?? req.data.montantFacture ?? 0) * 100) / 100;
    if (req.data.statutPaiement === 'paye' || req.data.paidTransactionId || existingTx) {
      return { ok: true, demo: true, action, alreadyPaid: true, transactionId: txId, amountEur, nowIso };
    }
    updateDemoDoc('campaignRequests', req.id, { montantFacture: amountEur, statutPaiement: 'paye', datePaiement: nowIso, paidTransactionId: txId });
    setDemoDoc('transactions', txId, {
      id: txId, groupId: req.groupId, date: nowIso, type: 'recette', categorie: 'Commandes groupées',
      libelle: `Règlement commande ${req.data.article || payload.article || 'Matériel'} - ${req.data.userName || payload.userName || 'Membre'}`,
      montant: amountEur, requestId: req.id, campaignId: req.data.campaignId || null, source: 'campaign_order', createdAt: nowIso
    });
    return { ok: true, demo: true, action, alreadyPaid: false, transactionId: txId, amountEur, nowIso };
  }

  assertLog('orders');
  if (action === 'create_campaign') {
    const id = makeDemoId('demo_camp');
    setDemoDoc('campaigns', id, { id, ...(payload.campaignData || {}), groupId, status: 'open', dateCreation: nowIso });
    return { ok: true, demo: true, action, id };
  }
  if (action === 'update_campaign' || action === 'close_campaign' || action === 'delete_campaign') {
    const camp = requireDemoScopedDoc('campaigns', payload.campaignId, groupId, isSysAdmin);
    if (action === 'delete_campaign') {
      (getDemoCollection('campaignRequests') || []).filter((r) => r.campaignId === camp.id).forEach((r) => deleteDemoDoc('campaignRequests', r.id));
      deleteDemoDoc('campaigns', camp.id);
      return { ok: true, demo: true, action, deletedId: camp.id };
    }
    updateDemoDoc('campaigns', camp.id, action === 'close_campaign' ? { status: 'closed' } : (payload.updates || {}));
    return { ok: true, demo: true, action, id: camp.id };
  }
  if (action === 'batch_validate_campaign_requests') {
    (payload.requestIds || []).forEach((rid) => {
      const req = requireDemoScopedDoc('campaignRequests', rid, groupId, isSysAdmin);
      updateDemoDoc('campaignRequests', req.id, { status: 'validated' });
    });
    return { ok: true, demo: true, action, count: (payload.requestIds || []).length };
  }
  const req = requireDemoScopedDoc('campaignRequests', payload.requestId, groupId, isSysAdmin);
  if (action === 'delete_campaign_request') {
    deleteDemoDoc('campaignRequests', req.id);
    return { ok: true, demo: true, action, deletedId: req.id };
  }
  if (action === 'confirm_order_restock') {
    applyDemoSupplyDeltas([{ supplyId: payload.supplyId, delta: Number(payload.amount) || 1 }], req.groupId, isSysAdmin);
    updateDemoDoc('campaignRequests', req.id, { status: 'recu' });
    return { ok: true, demo: true, action, id: req.id };
  }
  if (action === 'notify_order_payment') {
    updateDemoDoc('campaignRequests', req.id, { montantFacture: Number(payload.montantFacture), statutPaiement: 'en_attente', notifiedAt: payload.notifiedAt || nowIso });
    return { ok: true, demo: true, action, id: req.id };
  }
  updateDemoDoc('campaignRequests', req.id, payload.updates || {});
  return { ok: true, demo: true, action, id: req.id };
}

/** Point d'entrée Mode Démo de `manageLogisticsLutherie` (branché dans `functionsDemoAdapter.js`). */
export function simulateDemoLogisticsLutherie(payload = {}) {
  const action = String(payload?.action || '').trim();
  const demoUser = getDemoAuthUser();
  const profile = (demoUser?.uid && getDemoDoc('users', demoUser.uid)) || getDemoProfileData();
  const callerUid = String(demoUser?.uid || profile?.uid || '').trim();
  const isSysAdmin = profile?.isSystemAdmin === true;
  if (!isSysAdmin && !isActiveLot6Profile(profile)) {
    throw makeDemoError('permission-denied', 'Compte inactif ou en attente dans le sas (Mode Démo).');
  }
  const groupId = String(payload?.groupId || profile?.groupId || '').trim();
  if (!isSysAdmin && (!groupId || normalizeLot6Token(groupId) !== normalizeLot6Token(profile?.groupId))) {
    throw makeDemoError('permission-denied', 'Accès refusé : association cible non autorisée (Mode Démo).');
  }
  const assoc = groupId ? (getDemoDoc('associations', groupId) || {}) : {};
  const ctx = { action, payload, profile, assoc, callerUid, groupId, isSysAdmin };

  if (MEMBER_ACTIONS.has(action)) return simulateDemoMemberMaterialAction(ctx);
  if (LOGISTICS_ACTIONS.has(action)) return simulateDemoLogisticsAndOrders(ctx);
  return simulateDemoLutherieAction(ctx);
}
