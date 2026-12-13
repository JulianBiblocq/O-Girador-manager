/**
 * Simulation locale (Mode Démo) de la callable `manageEventPoll`.
 * Exécute les 5 actions atomiques dans le magasin local `demoManager`
 * sans aucun appel réseau ni import du SDK Firebase.
 */

import { getDemoCollection, getDemoDoc, updateDemoDoc, deleteDemoDoc } from './demoManager.js';

/** Construit la clé booléenne sûre de déduplication d'alerte quorum 100 % pupitre. */
function buildNotifiedKey(pupitre = '') {
  const slug = String(pupitre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
  return `pollFullPupitreNotified_${slug}`;
}

/** Retourne les créneaux démo appartenant au même sondage (`pollGroupId`). */
function findDemoPollSlots(pollGroupId, fallbackEventId) {
  const allEvents = getDemoCollection('events') || [];
  const slots = pollGroupId ? allEvents.filter((ev) => ev?.pollGroupId === pollGroupId) : [];
  if (slots.length > 0 || !fallbackEventId) return slots;
  const single = getDemoDoc('events', fallbackEventId);
  return single ? [single] : [];
}

/** Construit le patch commun de confirmation d'un créneau d'atelier par pupitre. */
function buildWorkshopPatch({ titre, assignedPupitres, inscriptions, allowLatecomers, policy, slotDate, nowIso }) {
  return {
    titre, status: 'confirme', isPoll: false, requiresValidation: false,
    pollAssignedPupitres: assignedPupitres, inscriptions,
    allowLatecomersForAssignedPupitres: Boolean(allowLatecomers),
    workshopPollOtherPupitresPolicy: policy, updatedAt: nowIso,
    ...(allowLatecomers && slotDate ? { dateLimiteInscription: slotDate } : {})
  };
}

/** Convertit les votes `'dispo'` d'un créneau gagnant en inscriptions `'present'`. */
function mergeSingleWinnerInscriptions(winner, userNamesMap, nowIso) {
  const rawVotes = winner?.votes && typeof winner.votes === 'object' ? winner.votes : {};
  const updated = Array.isArray(winner?.inscriptions) ? [...winner.inscriptions] : [];
  const dispoUids = new Set();
  Object.entries(rawVotes).forEach(([uid, entry]) => {
    const choice = typeof entry === 'string' ? entry : (entry?.choice || entry?.status || entry?.vote);
    if (choice === 'dispo') dispoUids.add(uid);
  });
  updated.forEach((ins) => {
    if (ins?.userId && (ins.pollVote === 'dispo' || ins.status === 'present')) dispoUids.add(ins.userId);
  });
  dispoUids.forEach((uid) => {
    const idx = updated.findIndex((i) => i.userId === uid);
    if (idx >= 0) updated[idx] = { ...updated[idx], status: 'present' };
    else updated.push({ userId: uid, userName: userNamesMap[uid] || 'Membre', status: 'present', timestamp: nowIso });
  });
  return updated;
}

/** Simule localement les 5 actions de `manageEventPoll` en Mode Démo. */
export function simulateDemoEventPoll(payload = {}) {
  const action = String(payload?.action || '').trim();
  const pollGroupId = String(payload?.pollGroupId || '').trim();
  const fallbackEventId = String(payload?.winningEventId || payload?.targetEventId || payload?.eventId || '').trim();
  const slots = findDemoPollSlots(pollGroupId, fallbackEventId);
  const groupId = String(payload?.groupId || slots[0]?.groupId || '').trim();
  const nowIso = new Date().toISOString();

  if (action === 'claim_full_pupitre_quorum') {
    const notifiedKey = buildNotifiedKey(payload?.pupitre || '');
    const openSlots = slots.filter((s) => !s.status || s.status === 'sondage');
    if (openSlots.length === 0 || slots.some((s) => s?.[notifiedKey] === true)) {
      return { ok: true, demo: true, action, claimed: false, notifiedKey };
    }
    openSlots.forEach((s) => updateDemoDoc('events', s.id, { [notifiedKey]: true }));
    return { ok: true, demo: true, action, claimed: true, notifiedKey };
  }

  if (action === 'delete_poll_group') {
    const deletedIds = slots.map((s) => s.id);
    deletedIds.forEach((id) => deleteDemoDoc('events', id));
    return { ok: true, demo: true, action, deletedCount: deletedIds.length, deletedIds };
  }

  if (action === 'confirm_single_winner') {
    const winningEventId = String(payload?.winningEventId || fallbackEventId).trim();
    const winner = slots.find((s) => s.id === winningEventId);
    if (!winner) throw new Error('Créneau gagnant introuvable (Mode Démo).');
    updateDemoDoc('events', winningEventId, {
      status: 'confirme', isPoll: false, requiresValidation: false,
      inscriptions: mergeSingleWinnerInscriptions(winner, payload?.userNamesMap || {}, nowIso), updatedAt: nowIso
    });
    const deletedSiblingIds = slots.filter((s) => s.id !== winningEventId && s.status === 'sondage').map((s) => {
      deleteDemoDoc('events', s.id);
      return s.id;
    });
    return { ok: true, demo: true, action, winningEventId, deletedSiblingIds };
  }

  const cleanPolicy = payload?.otherPupitresPolicy === 'strict' ? 'strict' : 'reconfirm';
  if (payload?.saveAssociationPolicy !== false && payload?.otherPupitresPolicy && groupId) {
    updateDemoDoc('associations', groupId, { workshopPollOtherPupitresPolicy: cleanPolicy });
  }

  if (action === 'confirm_pupitre_funnel_slot') {
    const targetEventId = String(payload?.targetEventId || fallbackEventId).trim();
    const pupitre = String(payload?.pupitre || '').trim();
    const targetSlot = slots.find((s) => s.id === targetEventId);
    if (!targetSlot || !pupitre) throw new Error('Créneau cible ou pupitre manquant (Mode Démo).');

    const mergedAssigned = Array.isArray(payload?.pollAssignedPupitres) && payload.pollAssignedPupitres.length > 0
      ? payload.pollAssignedPupitres
      : Array.from(new Set([...(targetSlot.pollAssignedPupitres || []), pupitre]));
    const slotDate = targetSlot.dateDebut || targetSlot.date || '';
    const finalTitre = String(payload?.titre || `${targetSlot.titre || 'Atelier'} — ${mergedAssigned.join(' & ')}`).trim();
    updateDemoDoc('events', targetEventId, buildWorkshopPatch({
      titre: finalTitre, assignedPupitres: mergedAssigned,
      inscriptions: Array.isArray(payload?.inscriptions) ? payload.inscriptions : (targetSlot.inscriptions || []),
      allowLatecomers: payload?.allowLatecomers, policy: cleanPolicy, slotDate, nowIso
    }));

    const historyEntry = { pupitre, eventId: targetEventId, date: slotDate, titre: finalTitre };
    slots.forEach((opt) => {
      if (opt.id === targetEventId || (opt.status && opt.status !== 'sondage')) return;
      const curTargets = Array.isArray(opt.pollTargetPupitres) ? opt.pollTargetPupitres : (targetSlot.pollTargetPupitres || []);
      const prevHist = Array.isArray(opt.pollValidatedHistory) ? opt.pollValidatedHistory : [];
      updateDemoDoc('events', opt.id, {
        pollTargetPupitres: curTargets.filter((p) => p !== pupitre),
        pollValidatedHistory: [...prevHist.filter((h) => h && h.pupitre !== pupitre), historyEntry],
        updatedAt: nowIso
      });
    });
    return { ok: true, demo: true, action, targetEventId, finalTitre, mergedAssigned, policy: cleanPolicy };
  }

  if (action === 'confirm_pupitre_batch_dispatch') {
    const updatesById = new Map((payload?.slotUpdates || []).filter((u) => u?.eventId).map((u) => [u.eventId, u]));
    const confirmedEventIds = [];
    const deletedEventIds = [];
    slots.forEach((slot) => {
      if (slot.status && slot.status !== 'sondage') return;
      const upd = updatesById.get(slot.id);
      if (!upd || !Array.isArray(upd.pollAssignedPupitres) || upd.pollAssignedPupitres.length === 0) {
        deleteDemoDoc('events', slot.id);
        deletedEventIds.push(slot.id);
        return;
      }
      updateDemoDoc('events', slot.id, buildWorkshopPatch({
        titre: upd.titre || slot.titre || 'Atelier', assignedPupitres: upd.pollAssignedPupitres,
        inscriptions: Array.isArray(upd.inscriptions) ? upd.inscriptions : [],
        allowLatecomers: payload?.allowLatecomers, policy: cleanPolicy,
        slotDate: slot.dateDebut || slot.date || '', nowIso
      }));
      confirmedEventIds.push(slot.id);
    });
    return { ok: true, demo: true, action, confirmedEventIds, deletedEventIds, policy: cleanPolicy };
  }

  throw new Error(`Action manageEventPoll inconnue (Mode Démo) : ${action}`);
}
