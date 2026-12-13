import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import {
  createInstrumentModel,
  updateInstrumentModel,
  deleteInstrumentModel
} from '../services/logisticsLutherieService';

export function useInstrumentModels(groupId) {
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const canListen = Boolean(auth?.currentUser?.uid) || isDemoMode();

  useEffect(() => {
    if (!groupId || !canListen) {
      setModels([]);
      setLoading(false);
      return undefined;
    }

    const q = query(
      collection(db, 'instrument_models'),
      where('groupId', '==', groupId)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = [];
      snapshot.forEach(docSnap => {
        fetched.push({ id: docSnap.id, ...docSnap.data() });
      });
      // Trier par nom alphabétique
      fetched.sort((a, b) => (a.nom || '').localeCompare(b.nom || ''));
      setModels(fetched);
      setLoading(false);
    }, (error) => {
      console.error("Erreur lors du chargement des modèles d'instruments:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId, canListen]);

  const addModel = async (modelData) => {
    try {
      const res = await createInstrumentModel({
        groupId,
        modelData: { ...modelData, groupId, parts: modelData.parts || [] }
      });
      return res?.id || null;
    } catch (error) {
      console.error("Erreur lors de l'ajout du modèle:", error);
      throw error;
    }
  };

  const updateModel = async (modelId, modelData) => {
    try {
      await updateInstrumentModel({ groupId, modelId, updates: modelData });
    } catch (error) {
      console.error("Erreur lors de la mise à jour du modèle:", error);
      throw error;
    }
  };

  const deleteModel = async (modelId) => {
    try {
      await deleteInstrumentModel({ groupId, modelId });
    } catch (error) {
      console.error("Erreur lors de la suppression du modèle:", error);
      throw error;
    }
  };

  return {
    models,
    loading,
    addModel,
    updateModel,
    deleteModel
  };
}
