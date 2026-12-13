import { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import useConfirm from './useConfirm';
import { useAgendaToast } from './useAgendaToast';
import { canonicalizeGroupId } from '../utils/tenantUtils';
import { normalizeInstrumentAttribution } from '../components/inventory/inventoryConstants';
import { exportInventoryToCsv } from '../components/inventory/inventoryCsvExport';
import { isActiveMember } from '../utils/memberUtils';
import {
  saveInventoryInstrument,
  updateInventoryInstrumentFields,
  deleteInventoryInstrument,
  saveInventoryPart,
  batchCreateInventoryParts,
  splitInventoryPart,
  deleteInventoryPart,
  updateInventoryPartWorkflow,
  submitMemberWorkshopStep
} from '../services/logisticsLutherieService';

/**
 * Hook personnalisé pour piloter l'inventaire du matériel et des instruments d'une association.
 *
 * @param {string} groupId Identifiant du groupe/association
 * @param {boolean} isAuthorized Indique si l'utilisateur possède les droits de gestion logistique
 * @param {Function} t Fonction de traduction
 * @param {Object} [options] Options complémentaires (`defaultInstrumentType`, `onToast`)
 */
export function useInventoryData(groupId, isAuthorized, t, options = {}) {
  const { defaultInstrumentType = '', onToast = null } = options || {};
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const notifyToast = useCallback((message, tone = 'error') => {
    if (typeof onToast === 'function') {
      onToast(message, tone);
    } else {
      showToast(message, tone);
    }
  }, [onToast, showToast]);
  const [instruments, setInstruments] = useState([]);
  const [allUsersList, setAllUsersList] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Résolution canonique du groupId (normalisé en minuscules pour isolation multi-tenant stricte)
  const canonicalGroupId = useMemo(() => canonicalizeGroupId(groupId), [groupId]);
  const canListen = Boolean(auth?.currentUser?.uid) || isDemoMode();

  // Nouvel état pour les pièces détachées
  const [inventoryParts, setInventoryParts] = useState([]);
  const [instrumentModels, setInstrumentModels] = useState([]);
  const [isPartFormOpen, setIsPartFormOpen] = useState(false);
  const [editingPartId, setEditingPartId] = useState(null);

  const [partFormData, setPartFormData] = useState({
    nom: '',
    typePiece: '',
    etat: 'Neuf',
    status: 'En stock',
    instrumentAssocie_id: null,
    modelId: '',
    partId: '',
    notesAtelier: '',
    currentStepIndex: 0,
    quantite: 1,
    statutEtape: 'en_cours',
    historiqueControles: []
  });

  const [formData, setFormData] = useState({
    nom: '',
    type: defaultInstrumentType || '',
    etat: 'Bon',
    proprietaire: 'Association',
    localisationPhysique: 'Local',
    assignations: [],
    status: 'En stock',
    borrowedBy: '',
    etuiFourni: false,
    kit: '',
    modelId: '',
    brokenParts: [],
    kitChecklist: [],
    nomenclature: []
  });

  // Synchronisation en temps réel de la liste des membres du groupe
  useEffect(() => {
    const targetGroupId = canonicalGroupId || groupId;
    if (!isAuthorized || !targetGroupId || !canListen) return undefined;

    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('groupId', '==', targetGroupId));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const fetchedUsers = querySnapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        fetchedUsers.sort((a, b) => (a.nom || '').localeCompare(b.nom || ''));
        setAllUsersList(fetchedUsers);
        // Ne proposer que les membres actifs dans les listes déroulantes de prêt et d'attribution
        setUsersList(fetchedUsers.filter(isActiveMember));
      },
      (error) => {
        console.error("useInventoryData - Erreur snapshot membres :", error);
      }
    );

    return () => unsubscribe();
  }, [canonicalGroupId, groupId, isAuthorized, canListen]);

  // Synchronisation en temps réel de l'inventaire du matériel
  useEffect(() => {
    const targetGroupId = canonicalGroupId || groupId;
    if (!isAuthorized || !targetGroupId || !canListen) {
      setLoading(false);
      return undefined;
    }

    const inventoryRef = collection(db, 'inventory');
    const q = query(inventoryRef, where('groupId', '==', targetGroupId));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const fetchedInstruments = querySnapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        fetchedInstruments.sort((a, b) => (a.nom || '').localeCompare(b.nom || ''));
        setInstruments(fetchedInstruments);
        setLoading(false);
      },
      (error) => {
        console.error("useInventoryData - Erreur snapshot inventaire :", error);
        setLoading(false);
      }
    );

    // Synchronisation des pièces détachées
    const partsRef = collection(db, 'inventory_parts');
    const qParts = query(partsRef, where('groupId', '==', targetGroupId));

    const unsubscribeParts = onSnapshot(
      qParts,
      (querySnapshot) => {
        const fetchedParts = querySnapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        fetchedParts.sort((a, b) => (a.nom || '').localeCompare(b.nom || ''));
        setInventoryParts(fetchedParts);
      },
      (error) => {
        console.error("useInventoryData - Erreur snapshot inventory_parts :", error);
      }
    );

    // Synchronisation des Modèles d'instruments
    const modelsRef = collection(db, 'instrument_models');
    const qModels = query(modelsRef, where('groupId', '==', targetGroupId));

    const unsubscribeModels = onSnapshot(
      qModels,
      (querySnapshot) => {
        const fetchedModels = querySnapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        fetchedModels.sort((a, b) => (a.nom || '').localeCompare(b.nom || ''));
        setInstrumentModels(fetchedModels);
      },
      (error) => {
        console.error("useInventoryData - Erreur snapshot models :", error);
      }
    );

    return () => {
      unsubscribe();
      unsubscribeParts();
      unsubscribeModels();
    };
  }, [canonicalGroupId, groupId, isAuthorized, canListen]);

  // Carte de résolution O(1) des noms d'utilisateurs (incluant l'historique)
  const usersMap = useMemo(() => {
    return (allUsersList.length > 0 ? allUsersList : usersList).reduce((acc, u) => {
      acc[u.id] = `${u.prenom} ${u.nom}`;
      return acc;
    }, {});
  }, [allUsersList, usersList]);

  const handleOpenAdd = useCallback(() => {
    setFormData({
      nom: '',
      type: defaultInstrumentType || '',
      etat: 'Bon',
      proprietaire: 'Association',
      localisationPhysique: 'Local',
      assignations: [],
      status: 'En stock',
      borrowedBy: '',
      etuiFourni: false,
      kit: '',
      modelId: '',
      nomenclature: [],
      kitChecklist: [],
      regimeMiseADisposition: 'pret_gratuit',
      cautionRequise: false,
      caution: {
        montant: 150,
        statut: 'non_requise',
        type: 'cheque',
        referencePiece: '',
        dateReception: null,
        encaisse: false
      }
    });
    setEditingId(null);
    setIsFormOpen(true);
  }, [defaultInstrumentType]);

  const handleOpenEdit = useCallback((inst) => {
    const attr = normalizeInstrumentAttribution(inst);
    setFormData({
      nom: inst.nom || '',
      type: inst.type || '',
      etat: inst.etat || 'Bon',
      proprietaire: inst.proprietaire || 'Association',
      localisationPhysique: inst.localisationPhysique || 'Local',
      assignations: inst.assignations || [],
      status: inst.status || 'En stock',
      borrowedBy: inst.borrowedBy || '',
      etuiFourni: inst.etuiFourni || false,
      kit: inst.kit || '',
      modelId: inst.modelId || '',
      nomenclature: inst.nomenclature || [],
      kitChecklist: inst.kitChecklist || [],
      historiqueMouvements: inst.historiqueMouvements || [],
      regimeMiseADisposition: attr.regimeMiseADisposition,
      cautionRequise: attr.cautionRequise,
      caution: attr.caution
    });
    setEditingId(inst.id);
    setIsFormOpen(true);
  }, []);

  const handleSave = useCallback(async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!groupId || !formData.nom.trim()) return;

    setSaving(true);
    try {
      const isCautionReq = Boolean(formData.cautionRequise);
      const cautionData = formData.caution || {};
      const cautionStatut = isCautionReq
        ? (cautionData.statut && cautionData.statut !== 'non_requise' ? cautionData.statut : 'en_attente')
        : 'non_requise';
      const refPiece = cautionData.referencePiece || cautionData.reference || '';
      const typeGarantie = cautionData.type || cautionData.typeGarantie || 'cheque';

      const payload = {
        nom: formData.nom.trim(),
        type: formData.type,
        etat: formData.etat,
        proprietaire: formData.proprietaire,
        localisationPhysique: formData.localisationPhysique,
        assignations: formData.assignations || [],
        status: formData.status || 'En stock',
        borrowedBy: formData.status === 'Emprunté' ? (formData.borrowedBy || null) : null,
        etuiFourni: formData.etuiFourni || false,
        kit: formData.kit || '',
        modelId: formData.modelId || '',
        nomenclature: formData.nomenclature || [],
        kitChecklist: formData.kitChecklist || [],
        regimeMiseADisposition: formData.regimeMiseADisposition || 'pret_gratuit',
        cautionRequise: isCautionReq,
        caution: {
          montant: cautionData.montant !== undefined && cautionData.montant !== '' ? Number(cautionData.montant) : 150,
          statut: cautionStatut,
          type: typeGarantie,
          typeGarantie: typeGarantie,
          referencePiece: refPiece,
          reference: refPiece,
          dateReception: cautionData.dateReception || null,
          dateRestitution: cautionData.dateRestitution || null,
          encaisse: Boolean(cautionData.encaisse)
        },
        groupId: groupId
      };

      await saveInventoryInstrument({
        groupId: canonicalGroupId || groupId,
        instrumentId: editingId || null,
        instrumentData: payload
      });

      setIsFormOpen(false);
    } catch (err) {
      console.error("useInventoryData - Erreur sauvegarde inventaire :", err);
      notifyToast(t('logisticsUi.toastSaveInstrumentError'), 'error');
    } finally {
      setSaving(false);
    }
  }, [groupId, canonicalGroupId, formData, editingId, notifyToast, t]);

  // Fonctions pour les pièces détachées
  const handleOpenPartAdd = useCallback(() => {
    setPartFormData({
      nom: '',
      typePiece: '',
      etat: 'Neuf',
      status: 'En stock',
      instrumentAssocie_id: null,
      modelId: '',
      partId: '',
      notesAtelier: '',
      currentStepIndex: 0,
      quantite: 1,
      statutEtape: 'en_cours',
      historiqueControles: []
    });
    setEditingPartId(null);
    setIsPartFormOpen(true);
  }, []);

  const handleOpenPartEdit = useCallback((part) => {
    setPartFormData({
      nom: part.nom || '',
      typePiece: part.typePiece || '',
      etat: part.etat || 'Neuf',
      status: part.status || 'En stock',
      instrumentAssocie_id: part.instrumentAssocie_id || null,
      modelId: part.modelId || '',
      partId: part.partId || '',
      notesAtelier: part.notesAtelier || '',
      currentStepIndex: part.currentStepIndex || 0,
      quantite: part.quantite || 1,
      statutEtape: part.statutEtape || 'en_cours',
      historiqueControles: part.historiqueControles || []
    });
    setEditingPartId(part.id);
    setIsPartFormOpen(true);
  }, []);

  const handleSavePart = useCallback(async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!groupId || !partFormData.nom.trim()) return;

    setSaving(true);
    try {
      const baseNom = partFormData.nom.trim();
      const qty = Math.max(1, parseInt(partFormData.quantite, 10) || 1);

      const basePayload = {
        typePiece: partFormData.typePiece,
        etat: partFormData.etat,
        status: partFormData.status || 'En stock',
        instrumentAssocie_id: partFormData.instrumentAssocie_id || null,
        groupId: canonicalGroupId || groupId,
        modelId: partFormData.modelId || null,
        partId: partFormData.partId || null,
        notesAtelier: partFormData.notesAtelier || '',
        currentStepIndex: partFormData.currentStepIndex || 0,
        quantite: 1,
        statutEtape: partFormData.statutEtape || 'en_cours',
        historiqueControles: partFormData.historiqueControles || []
      };

      if (editingPartId) {
        await saveInventoryPart({ groupId: canonicalGroupId || groupId, partId: editingPartId, partData: { ...basePayload, nom: baseNom } });
      } else if (qty === 1) {
        await saveInventoryPart({ groupId: canonicalGroupId || groupId, partData: { ...basePayload, nom: baseNom } });
      } else {
        const explicitMatch = baseNom.match(/^(.*?)\s*#(\d+)$/);
        let cleanBase = baseNom;
        let startNumber = 1;
        if (explicitMatch) {
          cleanBase = explicitMatch[1].trim();
          startNumber = parseInt(explicitMatch[2], 10);
        } else {
          const existingMatchingNumbers = (inventoryParts || [])
            .filter(p => p.nom && p.nom.startsWith(`${baseNom} #`))
            .map(p => {
              const match = p.nom.slice(`${baseNom} #`.length).match(/^(\d+)/);
              return match ? parseInt(match[1], 10) : 0;
            });
          const maxExisting = existingMatchingNumbers.length > 0 ? Math.max(...existingMatchingNumbers) : 0;
          startNumber = maxExisting > 0 ? maxExisting + 1 : 1;
        }
        const batchItems = Array.from({ length: qty }, (_, i) => ({
          ...basePayload,
          nom: `${cleanBase} #${startNumber + i}`
        }));
        await batchCreateInventoryParts({ groupId: canonicalGroupId || groupId, parts: batchItems });
      }

      setIsPartFormOpen(false);
    } catch (err) {
      console.error("useInventoryData - Erreur sauvegarde pièce détachée :", err);
      notifyToast(t('logisticsUi.toastSavePartError'), 'error');
    } finally {
      setSaving(false);
    }
  }, [groupId, canonicalGroupId, partFormData, editingPartId, inventoryParts, notifyToast, t]);

  // Scinder une pièce existante ayant une quantité > 1 en pièces unitaires indépendantes
  const handleSplitPart = useCallback(async (part) => {
    const qty = parseInt(part.quantite, 10) || 1;
    if (qty <= 1) return;

    const ok = await confirm({
      title: t('logisticsUi.splitPartTitle'),
      message: t('logisticsUi.splitPartMessage', { name: part.nom, qty }),
      confirmText: t('logisticsUi.splitPartConfirm', { qty }),
      cancelText: t('common.cancel'),
      variant: 'default'
    });

    if (!ok) return;

    setSaving(true);
    try {
      const baseNom = part.nom.trim();
      const explicitMatch = baseNom.match(/^(.*?)\s*#(\d+)$/);
      const cleanBase = explicitMatch ? explicitMatch[1].trim() : baseNom;
      const startNumber = explicitMatch ? parseInt(explicitMatch[2], 10) : 1;
      await splitInventoryPart({
        groupId: canonicalGroupId || groupId,
        partId: part.id,
        quantite: qty,
        cleanBase,
        startNumber
      });
    } catch (err) {
      console.error("useInventoryData - Erreur lors de la scission de la pièce :", err);
      notifyToast(t('logisticsUi.toastSplitPartError'), 'error');
    } finally {
      setSaving(false);
    }
  }, [confirm, canonicalGroupId, groupId, notifyToast, t]);

  const handleDeletePart = useCallback(async (id) => {
    const ok = await confirm({
      title: t('logisticsUi.deletePartTitle'),
      message: t('logisticsUi.deletePartMessage'),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });

    if (!ok) return;

    try {
      await deleteInventoryPart({ groupId: canonicalGroupId || groupId, partId: id });
      setIsPartFormOpen(false);
    } catch (err) {
      console.error("useInventoryData - Erreur suppression pièce :", err);
      notifyToast(t('logisticsUi.toastDeletePartError'), 'error');
    }
  }, [confirm, t, canonicalGroupId, groupId, notifyToast]);

  const updatePartWorkflow = useCallback(async (partId, updates, meta = {}) => {
    try {
      const keys = Object.keys(updates || {});
      const isMemberSubmitOnly = keys.length > 0 &&
        keys.every((k) => k === 'statutEtape' || k === 'note') &&
        updates.statutEtape === 'en_attente_controle';
      if (isMemberSubmitOnly) {
        await submitMemberWorkshopStep({
          groupId: canonicalGroupId || groupId,
          partId,
          projectId: meta.projectId || null,
          slotId: meta.slotId || null,
          note: updates.note || ''
        });
      } else {
        await updateInventoryPartWorkflow({ groupId: canonicalGroupId || groupId, partId, updates });
      }
    } catch (err) {
      console.error("useInventoryData - Erreur updatePartWorkflow :", err);
      throw err;
    }
  }, [canonicalGroupId, groupId]);

  const handleDelete = useCallback(async (id) => {
    const ok = await confirm({
      title: t('logisticsUi.deleteInstrumentTitle'),
      message: t('logisticsUi.deleteInstrumentMessage'),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });

    if (!ok) return;

    try {
      await deleteInventoryInstrument({ groupId: canonicalGroupId || groupId, instrumentId: id });
    } catch (err) {
      console.error("useInventoryData - Erreur suppression inventaire :", err);
      notifyToast(t('logisticsUi.toastDeleteInstrumentError'), 'error');
    }
  }, [confirm, t, canonicalGroupId, groupId, notifyToast]);

  const handleToggleBorrowStatus = useCallback(async (inst, newStatus, borrowerUid = '') => {
    try {
      const payload = {
        status: newStatus,
        borrowedBy: newStatus === 'Emprunté' ? borrowerUid : null
      };
      await updateInventoryInstrumentFields({ groupId: canonicalGroupId || groupId, instrumentId: inst.id, updates: payload });
    } catch (err) {
      console.error("useInventoryData - Erreur changement statut emprunt :", err);
      notifyToast(t('logisticsUi.toastBorrowStatusError'), 'error');
    }
  }, [canonicalGroupId, groupId, notifyToast, t]);

  const handleApproveMovement = useCallback(async (inst) => {
    if (!inst.pendingMovement) return;
    try {
      const { type, toUserId } = inst.pendingMovement;
      let payload = {};
      const logEntry = {
        date: new Date().toISOString(),
        action: type === 'return_to_local' ? 'Restitution au local validée' : 'Transfert validé',
        fromUserId: inst.pendingMovement?.fromUserId || null,
        toUserId: inst.pendingMovement?.toUserId || null,
        note: inst.pendingMovement?.note || ''
      };

      if (type === 'return_to_local') {
        payload = { status: 'En stock', borrowedBy: null, localisationPhysique: 'Local', pendingMovement: null };
      } else if (type === 'transfer' && toUserId) {
        payload = { status: 'Emprunté', borrowedBy: toUserId, localisationPhysique: toUserId, pendingMovement: null };
      } else {
        payload = { pendingMovement: null };
      }
      await updateInventoryInstrumentFields({
        groupId: canonicalGroupId || groupId,
        instrumentId: inst.id,
        updates: payload,
        movementLogEntry: logEntry
      });
    } catch (err) {
      console.error("useInventoryData - Erreur lors de l'approbation du mouvement :", err);
      notifyToast(t('logisticsUi.toastApproveMovementError'), 'error');
    }
  }, [canonicalGroupId, groupId, notifyToast, t]);

  const handleRejectMovement = useCallback(async (inst) => {
    if (!inst.pendingMovement) return;
    try {
      await updateInventoryInstrumentFields({
        groupId: canonicalGroupId || groupId,
        instrumentId: inst.id,
        updates: { pendingMovement: null }
      });
    } catch (err) {
      console.error("useInventoryData - Erreur lors du rejet du mouvement :", err);
      notifyToast(t('logisticsUi.toastRejectMovementError'), 'error');
    }
  }, [canonicalGroupId, groupId, notifyToast, t]);

  // Modification rapide d'un champ inline
  const handleInlineFieldChange = useCallback(async (instId, fieldName, value) => {
    if (!instId || !fieldName) return;
    try {
      await updateInventoryInstrumentFields({
        groupId: canonicalGroupId || groupId,
        instrumentId: instId,
        updates: { [fieldName]: value }
      });
    } catch (error) {
      console.error(`useInventoryData - Erreur mise à jour ${fieldName}:`, error);
      notifyToast(t('logisticsUi.toastInlineSaveError'), 'error');
    }
  }, [t, canonicalGroupId, groupId, notifyToast]);

  // Affectation rapide d'un emprunteur
  const handleAssignBorrower = useCallback(async (instId, borrowerId) => {
    if (!instId || !borrowerId) return;
    try {
      await updateInventoryInstrumentFields({
        groupId: canonicalGroupId || groupId,
        instrumentId: instId,
        updates: { status: 'Emprunté', borrowedBy: borrowerId },
        movementLogEntry: { date: new Date().toISOString(), action: 'Emprunt direct', toUserId: borrowerId }
      });
    } catch (error) {
      console.error("useInventoryData - Erreur assignation emprunteur :", error);
      notifyToast(t('logisticsUi.toastAssignBorrowerError'), 'error');
    }
  }, [t, canonicalGroupId, groupId, notifyToast]);

  // Restitution rapide d'un instrument au local
  const handleReturnInstrument = useCallback(async (instId) => {
    if (!instId) return;
    try {
      await updateInventoryInstrumentFields({
        groupId: canonicalGroupId || groupId,
        instrumentId: instId,
        updates: { status: 'En stock', borrowedBy: null, localisationPhysique: 'Local' },
        movementLogEntry: { date: new Date().toISOString(), action: 'Retour direct au local' }
      });
    } catch (error) {
      console.error("useInventoryData - Erreur restitution instrument :", error);
      notifyToast(t('logisticsUi.toastReturnInstrumentError'), 'error');
    }
  }, [t, canonicalGroupId, groupId, notifyToast]);

  // Bascule rapide d'assignation d'un membre à un instrument
  const handleToggleAssignation = useCallback(async (instId, userId) => {
    if (!instId || !userId) return;
    try {
      await updateInventoryInstrumentFields({
        groupId: canonicalGroupId || groupId,
        instrumentId: instId,
        toggleAssignationUserId: userId
      });
    } catch (error) {
      console.error("useInventoryData - Erreur bascule assignation membre :", error);
      notifyToast(t('logisticsUi.toastToggleAssignationError'), 'error');
    }
  }, [t, canonicalGroupId, groupId, notifyToast]);

  // Sauvegarde avec synchronisation atomique et résiliente des stocks de consommables/fournitures
  const handleSaveWithSupplies = useCallback(async (e, supplies = []) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!groupId || !formData.nom.trim()) return;

    setSaving(true);
    try {
      const isEdit = Boolean(editingId);
      const oldInst = isEdit ? instruments.find(i => i.id === editingId) : null;
      const oldChecklist = oldInst?.kitChecklist || [];
      const newChecklist = formData.kitChecklist || [];

      const isCautionReq = Boolean(formData.cautionRequise);
      const cautionData = formData.caution || {};
      const cautionStatut = isCautionReq
        ? (cautionData.statut && cautionData.statut !== 'non_requise' ? cautionData.statut : 'en_attente')
        : 'non_requise';
      const refPiece = cautionData.referencePiece || cautionData.reference || '';
      const typeGarantie = cautionData.type || cautionData.typeGarantie || 'cheque';

      const payload = {
        nom: formData.nom.trim(),
        type: formData.type,
        etat: formData.etat,
        proprietaire: formData.proprietaire,
        localisationPhysique: formData.localisationPhysique,
        assignations: formData.assignations || [],
        status: formData.status || 'En stock',
        borrowedBy: formData.status === 'Emprunté' ? (formData.borrowedBy || null) : null,
        etuiFourni: formData.etuiFourni || false,
        kit: formData.kit || '',
        modelId: formData.modelId || '',
        nomenclature: formData.nomenclature || [],
        kitChecklist: newChecklist,
        regimeMiseADisposition: formData.regimeMiseADisposition || 'pret_gratuit',
        cautionRequise: isCautionReq,
        caution: {
          montant: cautionData.montant !== undefined && cautionData.montant !== '' ? Number(cautionData.montant) : 150,
          statut: cautionStatut,
          type: typeGarantie,
          typeGarantie: typeGarantie,
          referencePiece: refPiece,
          reference: refPiece,
          dateReception: cautionData.dateReception || null,
          dateRestitution: cautionData.dateRestitution || null,
          encaisse: Boolean(cautionData.encaisse)
        },
        groupId: canonicalGroupId || groupId
      };

      const supplyDeltas = [];
      if (Array.isArray(supplies) && supplies.length > 0) {
        newChecklist.filter(item => !oldChecklist.includes(item)).forEach((supplyId) => {
          if (supplies.some(s => s.id === supplyId)) supplyDeltas.push({ supplyId, delta: -1 });
        });
        oldChecklist.filter(item => !newChecklist.includes(item)).forEach((supplyId) => {
          if (supplies.some(s => s.id === supplyId)) supplyDeltas.push({ supplyId, delta: 1 });
        });
      }
      await saveInventoryInstrument({
        groupId: canonicalGroupId || groupId,
        instrumentId: editingId || null,
        instrumentData: payload,
        supplyDeltas
      });

      setIsFormOpen(false);
    } catch (err) {
      console.error("useInventoryData - Erreur sauvegarde inventaire :", err);
      notifyToast(t('logisticsUi.toastSaveInstrumentError'), 'error');
    } finally {
      setSaving(false);
    }
  }, [groupId, canonicalGroupId, formData, editingId, instruments, notifyToast, t]);

  // Suppression avec restitution automatique des stocks de consommables
  const handleDeleteWithSupplies = useCallback(async (id, supplies = []) => {
    const ok = await confirm({
      title: t('logisticsUi.deleteInstrumentTitle'),
      message: t('logisticsUi.deleteInstrumentMessage'),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });

    if (!ok) return;

    try {
      const inst = instruments.find((i) => i.id === id);
      const oldChecklist = inst?.kitChecklist || [];

      const supplyDeltas = Array.isArray(supplies) && supplies.length > 0
        ? oldChecklist.filter((sid) => supplies.some((s) => s.id === sid)).map((supplyId) => ({ supplyId, delta: 1 }))
        : [];
      await deleteInventoryInstrument({
        groupId: canonicalGroupId || groupId,
        instrumentId: id,
        supplyDeltas
      });
      setIsFormOpen(false);
    } catch (err) {
      console.error("useInventoryData - Erreur suppression inventaire :", err);
      notifyToast(t('logisticsUi.toastDeleteInstrumentError'), 'error');
    }
  }, [confirm, instruments, t, canonicalGroupId, groupId, notifyToast]);

  // Export CSV complet encodé UTF-8 BOM avec séparateur point-virgule
  const handleExportCSV = useCallback((items = instruments, uMap = usersMap) => {
    exportInventoryToCsv(items, uMap, t);
  }, [instruments, usersMap, t]);

  return {
    toast,
    clearToast,
    instruments,
    instrumentModels,
    usersList,
    usersMap,
    loading,
    saving,
    isFormOpen,
    setIsFormOpen,
    editingId,
    formData,
    setFormData,
    handleOpenAdd,
    handleOpenEdit,
    handleSave,
    handleDelete,
    handleToggleBorrowStatus,
    handleApproveMovement,
    handleRejectMovement,
    handleInlineFieldChange,
    handleAssignBorrower,
    handleToggleAssignation,
    handleReturnInstrument,
    handleSaveWithSupplies,
    handleDeleteWithSupplies,
    handleExportCSV,

    // Parts
    inventoryParts,
    isPartFormOpen,
    setIsPartFormOpen,
    editingPartId,
    partFormData,
    setPartFormData,
    handleOpenPartAdd,
    handleOpenPartEdit,
    handleSavePart,
    handleDeletePart,
    handleSplitPart,
    updatePartWorkflow
  };
}
