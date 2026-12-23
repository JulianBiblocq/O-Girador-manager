/**
 * Sous-module Mode Démo pour le catalogue Lutherie (`instrument_models`,
 * `inventory_supplies`, `workshop_tools`) avec cloisonnement strict par `domaine`.
 */

import { setDemoDoc, updateDemoDoc, deleteDemoDoc } from './demoManager.js';
import { isAllowedLutherieDomaineClient } from '../utils/lot6PoleAccessUtils.js';
import {
  isPublishableLutherieDoc,
  PRIVATE_STOCK_FORBIDDEN_KEYS,
  sanitizeLutheriePublicPayload,
} from '../services/lutherieCommunityService.js';

/** Exécute les actions Modèles, Fiches Communautaires, Fournitures et Outillage Lutherie en Mode Démo. */
export function simulateDemoLutherieCatalog({ action, payload, assoc, callerUid, groupId, isSysAdmin, assertLutherie, requireScoped, makeDemoError, makeDemoId }) {
  const nowIso = new Date().toISOString();

  if (action === 'toggle_lutherie_doc_public') {
    assertLutherie('varal-lutherie');
    const docRec = requireScoped('documents', payload.docId, groupId, isSysAdmin);
    if (!isPublishableLutherieDoc(docRec.data)) {
      throw makeDemoError('failed-precondition', 'Seules les fiches Lutherie (TutosFabrication) peuvent être partagées.');
    }
    const nextPublic = docRec.data.isPublic !== true;
    const publicationStatus = nextPublic ? 'published' : 'draft';
    const rewardAwarded = Boolean(nextPublic && !docRec.data.rewardClaimed);
    const cleaned = { ...docRec.data };
    PRIVATE_STOCK_FORBIDDEN_KEYS.forEach((key) => { delete cleaned[key]; });
    const sanitizedPublic = nextPublic ? sanitizeLutheriePublicPayload(docRec.data) : {};
    const updates = {
      ...cleaned,
      ...sanitizedPublic,
      isPublic: nextPublic,
      publicationStatus,
      tier: docRec.data.tier || 'lutherie',
      authorGroupId: groupId,
      authorName: assoc?.name || assoc?.nom || 'Association',
      authorUid: callerUid || docRec.data.authorUid || null,
      rewardClaimed: Boolean(docRec.data.rewardClaimed || rewardAwarded),
      updatedAt: nowIso
    };
    setDemoDoc('documents', docRec.id, updates);
    if (rewardAwarded) {
      updateDemoDoc('associations', groupId, { contributionPoints: Number(assoc?.contributionPoints || 0) + 25 });
    }
    return { ok: true, demo: true, action, id: docRec.id, isPublic: nextPublic, publicationStatus, rewardAwarded };
  }

  if (['create_instrument_model', 'update_instrument_model', 'delete_instrument_model', 'toggle_model_public', 'import_model_bundle'].includes(action)) {
    assertLutherie('instrument-models');
    if (action === 'create_instrument_model') {
      const id = makeDemoId('demo_model');
      setDemoDoc('instrument_models', id, { id, ...(payload.modelData || {}), groupId, createdAt: nowIso, updatedAt: nowIso });
      return { ok: true, demo: true, action, id };
    }
    if (action === 'import_model_bundle') {
      const modelId = makeDemoId('demo_model');
      setDemoDoc('instrument_models', modelId, { id: modelId, ...(payload.modelData || {}), groupId, importedAt: nowIso });
      (payload.supplies || []).forEach((s) => {
        if (!isAllowedLutherieDomaineClient(s?.domaine)) throw makeDemoError('permission-denied', 'Domaine hors Lutherie.');
        const id = makeDemoId('demo_sup');
        setDemoDoc('inventory_supplies', id, { id, ...s, groupId, domaine: 'lutherie' });
      });
      (payload.tools || []).forEach((t) => {
        if (!isAllowedLutherieDomaineClient(t?.domaine)) throw makeDemoError('permission-denied', 'Domaine hors Lutherie.');
        const id = makeDemoId('demo_tool');
        setDemoDoc('workshop_tools', id, { id, ...t, groupId, domaine: 'lutherie' });
      });
      return { ok: true, demo: true, action, modelId };
    }
    const model = requireScoped('instrument_models', payload.modelId, groupId, isSysAdmin);
    if (action === 'delete_instrument_model') {
      deleteDemoDoc('instrument_models', model.id);
      return { ok: true, demo: true, action, deletedId: model.id };
    }
    if (action === 'update_instrument_model') {
      updateDemoDoc('instrument_models', model.id, { ...(payload.updates || {}), updatedAt: nowIso });
      return { ok: true, demo: true, action, id: model.id };
    }
    const nextPublic = model.data.isPublic !== true;
    const rewardAwarded = Boolean(nextPublic && !model.data.rewardClaimed);
    updateDemoDoc('instrument_models', model.id, {
      isPublic: nextPublic,
      publicationStatus: nextPublic ? 'published' : 'draft',
      tier: model.data.tier || 'lutherie',
      authorGroupId: nextPublic ? groupId : model.data.authorGroupId,
      authorName: nextPublic ? (assoc?.name || assoc?.nom || 'Association') : model.data.authorName,
      authorUid: nextPublic ? (callerUid || model.data.authorUid || null) : model.data.authorUid,
      rewardClaimed: model.data.rewardClaimed || rewardAwarded,
      updatedAt: nowIso
    });
    if (rewardAwarded) {
      updateDemoDoc('associations', groupId, { contributionPoints: Number(assoc?.contributionPoints || 0) + 25 });
    }
    return { ok: true, demo: true, action, id: model.id, isPublic: nextPublic, rewardAwarded };
  }

  const isTool = action.endsWith('_tool');
  const col = isTool ? 'workshop_tools' : 'inventory_supplies';
  assertLutherie(isTool ? 'workshop-tools' : 'inventory-supplies');
  if (action === 'create_supply' || action === 'create_tool') {
    const raw = isTool ? payload.toolData : payload.supplyData;
    if (!isAllowedLutherieDomaineClient(raw?.domaine)) throw makeDemoError('permission-denied', 'Domaine hors Lutherie.');
    const id = makeDemoId(isTool ? 'demo_tool' : 'demo_sup');
    setDemoDoc(col, id, { id, ...(raw || {}), groupId, domaine: 'lutherie' });
    return { ok: true, demo: true, action, id };
  }
  const target = requireScoped(col, isTool ? payload.toolId : payload.supplyId, groupId, isSysAdmin);
  if (!isAllowedLutherieDomaineClient(target.data.domaine)) throw makeDemoError('permission-denied', 'Domaine hors Lutherie.');
  if (action === 'delete_supply' || action === 'delete_tool') {
    deleteDemoDoc(col, target.id);
    return { ok: true, demo: true, action, deletedId: target.id };
  }
  if (action === 'adjust_supply_stock') {
    updateDemoDoc(col, target.id, { quantiteStock: Number(target.data.quantiteStock || 0) + Number(payload.amount || 0) });
    return { ok: true, demo: true, action, id: target.id };
  }
  if (payload.updates && Object.prototype.hasOwnProperty.call(payload.updates, 'domaine') && !isAllowedLutherieDomaineClient(payload.updates.domaine)) {
    throw makeDemoError('permission-denied', 'Domaine hors Lutherie.');
  }
  updateDemoDoc(col, target.id, payload.updates || {});
  return { ok: true, demo: true, action, id: target.id };
}
