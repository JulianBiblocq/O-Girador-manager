import { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, query, where, onSnapshot, doc, addDoc, deleteDoc, updateDoc, setDoc, getDoc, Timestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { isMemberArchived } from '../utils/memberUtils';
import { compileTreasuryLedger } from '../utils/treasuryLedgerEngine';

/**
 * Convertit en toute sécurité une valeur hétérogène (Timestamp Firestore, objet {seconds},
 * chaîne ISO, instance Date) en un objet Date JavaScript valide.
 * Renvoie null en cas de valeur invalide sans jamais lever d'exception.
 *
 * @param {any} val - Valeur à convertir
 * @returns {Date|null}
 */
export const toSafeDate = (val) => {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  if (typeof val.toDate === 'function') {
    try {
      const d = val.toDate();
      return isNaN(d.getTime()) ? null : d;
    } catch {
      return null;
    }
  }
  if (typeof val === 'object') {
    const secs = val.seconds ?? val._seconds;
    if (typeof secs === 'number' && !isNaN(secs)) {
      const d = new Date(secs * 1000);
      return isNaN(d.getTime()) ? null : d;
    }
  }
  try {
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
};

/**
 * Résout la date effective d'une écriture comptable / transaction avec repli successif.
 * Priorités : tx.date -> tx.createdAt -> tx.dateCreation -> tx.timestamp
 *
 * @param {Object} tx - Transaction comptable
 * @returns {Date|null}
 */
export const getEffectiveTransactionDate = (tx) => {
  if (!tx) return null;
  return (
    toSafeDate(tx.date) ||
    toSafeDate(tx.createdAt) ||
    toSafeDate(tx.dateCreation) ||
    toSafeDate(tx.timestamp) ||
    null
  );
};

export function useTreasury(groupId, { readOnly = false } = {}) {
  const [members, setMembers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [events, setEvents] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [associationSettings, setAssociationSettings] = useState(null);
  const [helloAssoSignatureKey, setHelloAssoSignatureKey] = useState('');

  const [loadingStates, setLoadingStates] = useState({
    members: !readOnly,
    transactions: true,
    events: true,
    inventory: !readOnly,
    settings: true,
    credentials: !readOnly
  });

  const [error, setError] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingTx, setSavingTx] = useState(false);
  const [updatingEventId, setUpdatingEventId] = useState(null);
  const [currentUser, setCurrentUser] = useState(auth.currentUser);

  const loading = Object.values(loadingStates).some(state => state === true);

  // Écoute de l'état d'authentification Firebase
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setCurrentUser(u);
    });
    return () => unsubAuth();
  }, []);

  // Synchronisation des données en temps réel depuis Firestore
  useEffect(() => {
    let isMounted = true;

    if (!groupId || !currentUser) {
      setLoadingStates({
        members: false,
        transactions: false,
        events: false,
        inventory: false,
        settings: false,
        credentials: false
      });
      return;
    }

    // 1. Membres actifs (non chargé en mode consultatif readOnly / ca-finances)
    let unsubMembers = () => {};
    if (readOnly) {
      setMembers([]);
      setLoadingStates((prev) => ({ ...prev, members: false }));
    } else {
      const qMembers = query(collection(db, 'users'), where('groupId', '==', groupId));
      unsubMembers = onSnapshot(qMembers, (snap) => {
        const fetched = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (!isMemberArchived(data)) {
            fetched.push({ id: docSnap.id, ...data });
          }
        });
        setMembers(fetched);
        setLoadingStates((prev) => ({ ...prev, members: false }));
      }, (err) => {
        console.error("useTreasury - Error fetching members:", err);
        setError("Erreur de chargement des membres.");
        setLoadingStates((prev) => ({ ...prev, members: false }));
      });
    }

    // 2. Transactions
    const txRef = collection(db, 'transactions');
    const qTx = query(txRef, where('groupId', '==', groupId));
    const unsubTx = onSnapshot(qTx, (snap) => {
      const fetched = [];
      snap.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() });
      });
      // Tri chronologique décroissant en mémoire (évite l'exigence d'un index composite Firestore)
      fetched.sort((a, b) => {
        const dateA = a.date?.toDate ? a.date.toDate() : new Date(a.date || 0);
        const dateB = b.date?.toDate ? b.date.toDate() : new Date(b.date || 0);
        return dateB - dateA;
      });
      setTransactions(fetched);
      setLoadingStates(prev => ({ ...prev, transactions: false }));
    }, (err) => {
      console.error("useTreasury - Error fetching transactions:", err);
      setError("Erreur de chargement des transactions.");
      setLoadingStates(prev => ({ ...prev, transactions: false }));
    });

    // 3. Events (for event-linked costs/revenues)
    const eventsRef = collection(db, 'events');
    const qEvents = query(eventsRef, where('groupId', '==', groupId));
    const unsubEvents = onSnapshot(qEvents, (snap) => {
      const fetched = [];
      snap.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() });
      });
      setEvents(fetched);
      setLoadingStates(prev => ({ ...prev, events: false }));
    }, (err) => {
      console.error("useTreasury - Error fetching events:", err);
      setError("Erreur de chargement des événements.");
      setLoadingStates(prev => ({ ...prev, events: false }));
    });

    // 4. Association Settings (avec id et groupId explicites pour les actions HelloAsso)
    const settingsRef = doc(db, 'associations', groupId);
    const unsubSettings = onSnapshot(settingsRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setAssociationSettings({ id: docSnap.id, groupId: data.groupId || docSnap.id, ...data });
      }
      setLoadingStates((prev) => ({ ...prev, settings: false }));
    }, (err) => {
      console.error("useTreasury - Error fetching association settings:", err);
      setError("Erreur de chargement des paramètres.");
      setLoadingStates((prev) => ({ ...prev, settings: false }));
    });

    // 5. Inventaire & 6. Credentials HelloAsso (jamais chargés en mode readOnly / ca-finances)
    let unsubInv = () => {};
    if (readOnly) {
      setInstruments([]);
      setHelloAssoSignatureKey('');
      setLoadingStates((prev) => ({ ...prev, inventory: false, credentials: false }));
    } else {
      const qInv = query(collection(db, 'inventory'), where('groupId', '==', groupId));
      unsubInv = onSnapshot(qInv, (snap) => {
        const fetched = [];
        snap.forEach((docSnap) => {
          fetched.push({ id: docSnap.id, ...docSnap.data() });
        });
        setInstruments(fetched);
        setLoadingStates((prev) => ({ ...prev, inventory: false }));
      }, (err) => {
        console.error("useTreasury - Erreur chargement inventaire :", err);
        setLoadingStates((prev) => ({ ...prev, inventory: false }));
      });

      const credentialsRef = doc(db, 'associations', groupId, 'private_settings', 'credentials');
      getDoc(credentialsRef).then((docSnap) => {
        if (!isMounted) return;
        if (docSnap.exists()) {
          setHelloAssoSignatureKey(docSnap.data().helloAssoSignatureKey || '');
        }
        setLoadingStates((prev) => ({ ...prev, credentials: false }));
      }).catch((err) => {
        if (!isMounted) return;
        console.error("useTreasury - Error fetching credentials :", err);
        setLoadingStates((prev) => ({ ...prev, credentials: false }));
      });
    }

    return () => {
      isMounted = false;
      unsubMembers();
      unsubTx();
      unsubEvents();
      unsubSettings();
      unsubInv();
    };
  }, [groupId, currentUser?.uid, readOnly]);

  // Operations
  const handleAddTx = async (txForm, documentFile = null) => {
    if (!txForm.montant || !txForm.libelle) return;
    setSavingTx(true);
    try {
      const txDate = new Date(txForm.date);
      let justificatifUrl = null;
      let justificatifNom = null;

      if (documentFile && documentFile instanceof File) {
        const safeFilename = documentFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const fileRef = ref(storage, `transactions/${groupId}/${Date.now()}_${safeFilename}`);
        const snap = await uploadBytes(fileRef, documentFile);
        justificatifUrl = await getDownloadURL(snap.ref);
        justificatifNom = documentFile.name;
      }

      await addDoc(collection(db, 'transactions'), {
        groupId,
        date: Timestamp.fromDate(txDate),
        type: txForm.type,
        montant: parseFloat(txForm.montant) || 0,
        categorie: txForm.categorie,
        libelle: txForm.libelle,
        justificatifUrl: justificatifUrl || null,
        justificatifNom: justificatifNom || null
      });
    } catch (err) {
      console.error("useTreasury - Erreur addDoc transaction:", err);
      throw new Error("Erreur lors de l'enregistrement de l'opération.");
    } finally {
      setSavingTx(false);
    }
  };

  const handleDeleteTx = async (txId) => {
    try {
      await deleteDoc(doc(db, 'transactions', txId));
    } catch (err) {
      console.error("useTreasury - Erreur suppression transaction:", err);
      throw new Error("Erreur lors de la suppression de l'opération.");
    }
  };

  const handleUpdateEventFinances = async (eventId, rec, dep, budgetDepenses = null) => {
    setUpdatingEventId(eventId);
    try {
      const payload = {
        montantRecette: parseFloat(rec) || 0,
        montantDepense: parseFloat(dep) || 0
      };
      if (Array.isArray(budgetDepenses)) {
        payload.budgetDepenses = budgetDepenses;
      }
      await updateDoc(doc(db, 'events', eventId), payload);
    } catch (err) {
      console.error("useTreasury - Erreur update event finances:", err);
      throw new Error("Erreur lors de l'enregistrement.");
    } finally {
      setUpdatingEventId(null);
    }
  };

  const handleSaveAssociationSettings = async (updates, files = {}) => {
    setSavingSettings(true);
    try {
      const assocRef = doc(db, 'associations', groupId);
      const finalUpdates = { ...updates };

      // Upload files to Firebase Storage if provided
      if (files.droitImageFile && files.droitImageFile instanceof File) {
        const docRef = ref(storage, `documents/${groupId}/droit_image.pdf`);
        const snap = await uploadBytes(docRef, files.droitImageFile);
        finalUpdates.droitImageDocUrl = await getDownloadURL(snap.ref);
      }

      if (files.aptitudeMedicaleFile && files.aptitudeMedicaleFile instanceof File) {
        const docRef = ref(storage, `documents/${groupId}/aptitude_medicale.pdf`);
        const snap = await uploadBytes(docRef, files.aptitudeMedicaleFile);
        finalUpdates.aptitudeMedicaleDocUrl = await getDownloadURL(snap.ref);
      }

      await updateDoc(assocRef, finalUpdates);

      // Sauvegarder la clé HelloAsso si incluse dans les mises à jour
      if (updates.helloAssoSignatureKey !== undefined) {
        const credentialsRef = doc(db, 'associations', groupId, 'private_settings', 'credentials');
        await setDoc(credentialsRef, {
          helloAssoSignatureKey: updates.helloAssoSignatureKey
        }, { merge: true });
        setHelloAssoSignatureKey(updates.helloAssoSignatureKey);
      }
    } catch (err) {
      console.error("useTreasury - Erreur update association settings:", err);
      throw new Error("Erreur lors de l'enregistrement de la configuration.");
    } finally {
      setSavingSettings(false);
    }
  };

  // Moteur comptable unifié en centimes entiers (partagé avec ReportsExports et useEventFinance)
  const calculateGlobalBalance = (startDateStr, endDateStr) => {
    return compileTreasuryLedger({
      members,
      transactions,
      events,
      associationSettings,
      startDate: startDateStr,
      endDate: endDateStr
    });
  };

  // Agrégation réactive des cautions d'instruments par adhérent (uniquement les instruments avec caution exigée)
  const cautionsByMember = useMemo(() => {
    const rawVal = associationSettings?.montantCautionDefaut ?? associationSettings?.cautionInstrumentDefault ?? associationSettings?.cautionParDefaut;
    const defaultMontant = (rawVal !== undefined && rawVal !== null && rawVal !== '' && !isNaN(Number(rawVal)))
      ? Number(rawVal)
      : 150;
    const map = {};

    members.forEach(member => {
      const memberId = member.id;
      // Instruments actuellement empruntés ou détenus par ce membre
      const borrowed = (instruments || []).filter(inst => 
        (inst.status === 'Emprunté' && inst.borrowedBy === memberId) ||
        (inst.status === 'Emprunté' && inst.localisationPhysique === memberId)
      );

      // Seuls les instruments nécessitant explicitement une caution sont pris en compte
      const withCaution = borrowed.filter(inst => {
        if (inst.cautionRequise === true) return true;
        // Rétrocompatibilité : si cautionRequise n'est pas explicité mais qu'un statut actif existe
        if (inst.cautionRequise === undefined && inst.caution?.statut && inst.caution.statut !== 'non_requise') {
          return true;
        }
        return false;
      });

      if (withCaution.length === 0) {
        map[memberId] = {
          statutGlobal: 'na',
          totalCaution: 0,
          countInstruments: 0,
          instruments: []
        };
      } else {
        let hasPending = false;
        let allRecue = true;
        let totalCaution = 0;

        const detailedList = withCaution.map(inst => {
          const montant = inst.caution?.montant !== undefined && inst.caution?.montant !== null
            ? Number(inst.caution.montant) 
            : defaultMontant;
          const statut = inst.caution?.statut || 'en_attente';
          const typeGarantie = inst.caution?.type || inst.caution?.typeGarantie || 'cheque';
          const reference = inst.caution?.referencePiece || inst.caution?.reference || '';
          
          if (statut === 'en_attente' || (statut !== 'recue' && statut !== 'restituee')) {
            hasPending = true;
          }
          if (statut !== 'recue') {
            allRecue = false;
          }
          totalCaution += montant;

          return {
            id: inst.id,
            nom: inst.nom || 'Instrument',
            instrumentType: inst.type || '',
            montant,
            statut,
            typeGarantie,
            type: typeGarantie,
            reference,
            referencePiece: reference,
            dateReception: inst.caution?.dateReception || null,
            dateRestitution: inst.caution?.dateRestitution || null,
            encaisse: Boolean(inst.caution?.encaisse)
          };
        });

        const statutGlobal = hasPending ? 'en_attente' : (allRecue ? 'recue' : 'restituee');

        map[memberId] = {
          statutGlobal,
          totalCaution,
          countInstruments: detailedList.length,
          instruments: detailedList
        };
      }
    });

    return map;
  }, [members, instruments, associationSettings?.montantCautionDefaut, associationSettings?.cautionInstrumentDefault]);

  // Enregistrement ou mise à jour de la caution sur un instrument physique
  const handleUpdateCaution = useCallback(async (instrumentId, cautionData) => {
    try {
      const instRef = doc(db, 'inventory', instrumentId);
      const isRequise = cautionData.statut !== 'non_requise';
      await updateDoc(instRef, {
        cautionRequise: isRequise,
        caution: {
          ...cautionData,
          type: cautionData.type || cautionData.typeGarantie || 'cheque',
          typeGarantie: cautionData.type || cautionData.typeGarantie || 'cheque',
          referencePiece: cautionData.referencePiece || cautionData.reference || '',
          reference: cautionData.referencePiece || cautionData.reference || '',
          updatedAt: Timestamp.now()
        }
      });
    } catch (err) {
      console.error("useTreasury - Erreur mise à jour caution :", err);
      throw new Error("Erreur lors de l'enregistrement de la caution.");
    }
  }, []);

  return {
    members,
    transactions,
    events,
    instruments,
    cautionsByMember,
    associationSettings,
    helloAssoSignatureKey,
    loading,
    error,
    savingSettings,
    savingTx,
    updatingEventId,
    handleAddTx,
    handleDeleteTx,
    handleUpdateEventFinances,
    handleSaveAssociationSettings,
    handleUpdateCaution,
    calculateGlobalBalance
  };
}
