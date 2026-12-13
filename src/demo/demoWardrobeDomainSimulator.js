/**
 * Simulateur local (Mode Démo) de la callable `manageWardrobeDomain`.
 * Applique exactement la politique RBAC du Lot 6.1-B (`wardrobePoleAccessUtils.js`),
 * le blocage du sas, l'isolation `groupId`, le cloisonnement `domaine` (`costumerie`/`artisanat`)
 * et la mise à jour stricte de `piecesConfectionneesCount` sans aucun appel réseau.
 */

import {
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
  canAccessLot6Costumerie,
  isAllowedWardrobeDomaineClient
} from '../utils/wardrobePoleAccessUtils.js';
import {
  makeDemoError,
  makeDemoId,
  requireDemoScopedDoc
} from './demoLutherieSimulatorHelper.js';

const DEMO_CRUD_SPECS = {
  save_wardrobe_piece: { op: 'save', col: 'wardrobeInventory', tabId: 'wardrobe-pieces', prefix: 'demo_wp', dataKey: 'pieceData', idKey: 'pieceId' },
  delete_wardrobe_piece: { op: 'delete', col: 'wardrobeInventory', tabId: 'wardrobe-pieces', idKey: 'pieceId' },
  create_couture_project: { op: 'create', col: 'coutureProjects', tabId: 'wardrobe-projects', prefix: 'demo_cp', dataKey: 'projectData' },
  update_couture_project: { op: 'update', col: 'coutureProjects', tabId: 'wardrobe-projects', idKey: 'projectId', dataKey: 'updates' },
  delete_couture_project: { op: 'delete', col: 'coutureProjects', tabId: 'wardrobe-projects', idKey: 'projectId' },
  create_costume_model: { op: 'create', col: 'costumes', tabId: 'wardrobe-models', prefix: 'demo_cm', dataKey: 'costumeData' },
  update_costume_model: { op: 'update', col: 'costumes', tabId: 'wardrobe-models', idKey: 'costumeId', dataKey: 'updates' },
  delete_costume_model: { op: 'delete', col: 'costumes', tabId: 'wardrobe-models', idKey: 'costumeId' },
  create_workshop: { op: 'create', col: 'workshops', tabId: null, prefix: 'demo_ws', dataKey: 'workshopData' },
  update_workshop: { op: 'update', col: 'workshops', tabId: null, idKey: 'workshopId', dataKey: 'updates' },
  delete_workshop: { op: 'delete', col: 'workshops', tabId: null, idKey: 'workshopId' }
};

/** Vérifie le domaine Costumerie/Artisanat en Mode Démo. */
function assertDemoWardrobeDomaine(rawDomaine) {
  if (!isAllowedWardrobeDomaineClient(rawDomaine)) {
    throw makeDemoError('permission-denied', 'Cloisonnement domaine : document hors Costumerie/Artisanat (Mode Démo).');
  }
}

/** Exécute `record_crafted_costume_piece` en Mode Démo sur `piecesConfectionneesCount` uniquement. */
function simulateRecordCraftedPiece({ payload, baseAccess, callerUid, groupId, isSysAdmin }) {
  const targetUid = String(payload?.targetUserId || payload?.userId || callerUid).trim();
  const target = targetUid ? getDemoDoc('users', targetUid) : null;
  if (!target) throw makeDemoError('not-found', 'Profil membre introuvable (Mode Démo).');
  if (!isSysAdmin && normalizeLot6Token(target.groupId) !== normalizeLot6Token(groupId)) {
    throw makeDemoError('permission-denied', 'Accès refusé : membre d\'une autre association (Mode Démo).');
  }
  if (targetUid !== callerUid && !isSysAdmin && !canAccessLot6Costumerie(baseAccess)) {
    throw makeDemoError('permission-denied', 'Droits Costumerie requis (Mode Démo).');
  }
  const current = Number(target.piecesConfectionneesCount) || 0;
  const nextCount = payload?.delta !== undefined && payload?.delta !== null
    ? Math.max(0, current + Math.trunc(Number(payload.delta) || 0))
    : Math.max(0, Math.trunc(Number(payload?.count) || 0));
  updateDemoDoc('users', targetUid, { piecesConfectionneesCount: nextCount });
  return { ok: true, demo: true, action: 'record_crafted_costume_piece', targetUserId: targetUid, piecesConfectionneesCount: nextCount };
}

/** Point d'entrée Mode Démo de `manageWardrobeDomain` (branché dans `functionsDemoAdapter.js`). */
export function simulateDemoWardrobeDomain(payload = {}) {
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
  const baseAccess = {
    profileData: profile,
    permissionsMatrice: assoc?.permissionsMatrice || null,
    tagsDisponibles: assoc?.tagsDisponibles || assoc?.tags || [],
    targetGroupId: groupId,
    serverMode: true
  };
  const assertCostumerie = (tabId) => {
    if (!canAccessLot6Costumerie({ ...baseAccess, tabId })) {
      throw makeDemoError('permission-denied', 'Droits Costumerie insuffisants (Mode Démo).');
    }
  };

  if (action === 'record_crafted_costume_piece') {
    return simulateRecordCraftedPiece({ payload, baseAccess, callerUid, groupId, isSysAdmin });
  }

  const crudSpec = DEMO_CRUD_SPECS[action];
  if (crudSpec) {
    assertCostumerie(crudSpec.tabId);
    const nowIso = new Date().toISOString();
    if (crudSpec.op === 'create' || (crudSpec.op === 'save' && !payload[crudSpec.idKey])) {
      const id = makeDemoId(crudSpec.prefix);
      const raw = payload[crudSpec.dataKey] || {};
      const docData = crudSpec.col === 'wardrobeInventory'
        ? { id, ...raw, groupId }
        : { id, ...raw, groupId, createdAt: raw.createdAt || nowIso, updatedAt: nowIso };
      setDemoDoc(crudSpec.col, id, docData);
      return { ok: true, demo: true, action, id };
    }
    const existing = requireDemoScopedDoc(crudSpec.col, payload[crudSpec.idKey], groupId, isSysAdmin);
    if (crudSpec.op === 'delete') {
      deleteDemoDoc(crudSpec.col, existing.id);
      return { ok: true, demo: true, action, deletedId: existing.id };
    }
    const patch = { ...(payload[crudSpec.dataKey] || {}) };
    if (crudSpec.col !== 'wardrobeInventory') patch.updatedAt = nowIso;
    updateDemoDoc(crudSpec.col, existing.id, patch);
    return { ok: true, demo: true, action, id: existing.id };
  }

  const isTool = action.endsWith('_tool');
  const colName = isTool ? 'workshop_tools' : 'inventory_supplies';
  const tabId = isTool ? 'wardrobe-tools' : 'wardrobe-supplies';
  assertCostumerie(tabId);

  if (action === 'create_wardrobe_supply' || action === 'create_wardrobe_tool') {
    const raw = isTool ? (payload.toolData || {}) : (payload.supplyData || {});
    if (raw.domaine !== undefined && raw.domaine !== null && String(raw.domaine).trim() !== '') {
      assertDemoWardrobeDomaine(raw.domaine);
    }
    const domaine = normalizeLot6Token(raw.domaine) === 'artisanat' ? 'artisanat' : 'costumerie';
    const id = makeDemoId(isTool ? 'demo_wtool' : 'demo_wsup');
    setDemoDoc(colName, id, { id, ...raw, domaine, groupId });
    return { ok: true, demo: true, action, id };
  }

  const target = requireDemoScopedDoc(colName, isTool ? payload.toolId : payload.supplyId, groupId, isSysAdmin);
  assertDemoWardrobeDomaine(target.data.domaine);
  if (action === 'delete_wardrobe_supply' || action === 'delete_wardrobe_tool') {
    deleteDemoDoc(colName, target.id);
    return { ok: true, demo: true, action, deletedId: target.id };
  }
  if (action === 'adjust_wardrobe_supply_stock') {
    updateDemoDoc(colName, target.id, { quantiteStock: Number(target.data.quantiteStock || 0) + Number(payload.amount || 0) });
    return { ok: true, demo: true, action, id: target.id };
  }
  if (Object.prototype.hasOwnProperty.call(payload.updates || {}, 'domaine')) {
    assertDemoWardrobeDomaine(payload.updates.domaine);
  }
  updateDemoDoc(colName, target.id, payload.updates || {});
  return { ok: true, demo: true, action, id: target.id };
}
