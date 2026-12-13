import { useState, useEffect, useCallback, useMemo } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import {
  createLutherieSupply,
  updateLutherieSupply,
  deleteLutherieSupply,
  adjustLutherieSupplyStock,
  createLutherieTool,
  updateLutherieTool,
  deleteLutherieTool
} from '../services/logisticsLutherieService';
import {
  createWardrobeSupply,
  updateWardrobeSupply,
  deleteWardrobeSupply,
  adjustWardrobeSupplyStock,
  createWardrobeTool,
  updateWardrobeTool,
  deleteWardrobeTool
} from '../services/wardrobeDomainService';

/**
 * Hook personnalisé pour piloter l'inventaire des fournitures (matières premières) et de l'outillage.
 * Gère les collections 'inventory_supplies' et 'workshop_tools'.
 *
 * @param {string} groupId Identifiant du groupe/association
 * @param {string} domainFilter Filtre optionnel par domaine ('lutherie' | 'costumerie' | null)
 */
export function useSuppliesData(groupId, domainFilter = null) {
  const [supplies, setSupplies] = useState([]);
  const [tools, setTools] = useState([]);
  const [loading, setLoading] = useState(true);

  const canListen = Boolean(auth?.currentUser?.uid) || isDemoMode();

  // Écoute temps réel de la collection 'inventory_supplies'
  useEffect(() => {
    if (!groupId || !canListen) {
      setSupplies([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    const q = query(
      collection(db, 'inventory_supplies'),
      where('groupId', '==', groupId)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setSupplies(data);
      setLoading(false);
    }, (error) => {
      console.error("Erreur lors de la récupération des fournitures :", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId, canListen]);

  // Écoute temps réel de la collection 'workshop_tools'
  useEffect(() => {
    if (!groupId || !canListen) {
      setTools([]);
      return undefined;
    }

    const q = query(
      collection(db, 'workshop_tools'),
      where('groupId', '==', groupId)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setTools(data);
    }, (error) => {
      console.error("Erreur lors de la récupération de l'outillage :", error);
    });

    return () => unsubscribe();
  }, [groupId, canListen]);

  // Filtrage local par domaine (avec repli sur 'lutherie' pour les données historiques)
  const filteredSupplies = useMemo(() => {
    if (!domainFilter) return supplies;
    return supplies.filter(s => (s.domaine || 'lutherie') === domainFilter);
  }, [supplies, domainFilter]);

  const filteredTools = useMemo(() => {
    if (!domainFilter) return tools;
    return tools.filter(t => (t.domaine || 'lutherie') === domainFilter);
  }, [tools, domainFilter]);

  const isWardrobeScope = domainFilter === 'costumerie' || domainFilter === 'artisanat';

  // Actions CRUD pour Fournitures (Lutherie vs Costumerie/Artisanat via callables dédiées)
  const addSupply = useCallback(async (data) => {
    try {
      const targetDomaine = isWardrobeScope
        ? (domainFilter === 'artisanat' || data?.domaine === 'artisanat' ? 'artisanat' : 'costumerie')
        : (data?.domaine || domainFilter || 'lutherie');
      if (isWardrobeScope) {
        await createWardrobeSupply({ groupId, supplyData: { ...data, domaine: targetDomaine } });
      } else {
        await createLutherieSupply({ groupId, supplyData: { ...data, domaine: targetDomaine } });
      }
      return true;
    } catch (error) {
      console.error("Erreur lors de l'ajout d'une fourniture :", error);
      return false;
    }
  }, [groupId, domainFilter, isWardrobeScope]);

  const updateSupply = useCallback(async (id, data) => {
    try {
      if (isWardrobeScope) {
        await updateWardrobeSupply({ groupId, supplyId: id, updates: data });
      } else {
        await updateLutherieSupply({ groupId, supplyId: id, updates: data });
      }
      return true;
    } catch (error) {
      console.error("Erreur lors de la modification d'une fourniture :", error);
      return false;
    }
  }, [groupId, isWardrobeScope]);

  const deleteSupply = useCallback(async (id) => {
    try {
      if (isWardrobeScope) {
        await deleteWardrobeSupply({ groupId, supplyId: id });
      } else {
        await deleteLutherieSupply({ groupId, supplyId: id });
      }
      return true;
    } catch (error) {
      console.error("Erreur lors de la suppression d'une fourniture :", error);
      return false;
    }
  }, [groupId, isWardrobeScope]);

  const adjustSupplyStock = useCallback(async (id, amount) => {
    try {
      if (isWardrobeScope) {
        await adjustWardrobeSupplyStock({ groupId, supplyId: id, amount });
      } else {
        await adjustLutherieSupplyStock({ groupId, supplyId: id, amount });
      }
      return true;
    } catch (error) {
      console.error("Erreur lors de l'ajustement du stock :", error);
      return false;
    }
  }, [groupId, isWardrobeScope]);

  // Actions CRUD pour Outils (Lutherie vs Costumerie/Artisanat via callables dédiées)
  const addTool = useCallback(async (data) => {
    try {
      const targetDomaine = isWardrobeScope
        ? (domainFilter === 'artisanat' || data?.domaine === 'artisanat' ? 'artisanat' : 'costumerie')
        : (data?.domaine || domainFilter || 'lutherie');
      if (isWardrobeScope) {
        await createWardrobeTool({ groupId, toolData: { ...data, domaine: targetDomaine } });
      } else {
        await createLutherieTool({ groupId, toolData: { ...data, domaine: targetDomaine } });
      }
      return true;
    } catch (error) {
      console.error("Erreur lors de l'ajout d'un outil :", error);
      return false;
    }
  }, [groupId, domainFilter, isWardrobeScope]);

  const updateTool = useCallback(async (id, data) => {
    try {
      if (isWardrobeScope) {
        await updateWardrobeTool({ groupId, toolId: id, updates: data });
      } else {
        await updateLutherieTool({ groupId, toolId: id, updates: data });
      }
      return true;
    } catch (error) {
      console.error("Erreur lors de la modification d'un outil :", error);
      return false;
    }
  }, [groupId, isWardrobeScope]);

  const deleteTool = useCallback(async (id) => {
    try {
      if (isWardrobeScope) {
        await deleteWardrobeTool({ groupId, toolId: id });
      } else {
        await deleteLutherieTool({ groupId, toolId: id });
      }
      return true;
    } catch (error) {
      console.error("Erreur lors de la suppression d'un outil :", error);
      return false;
    }
  }, [groupId, isWardrobeScope]);

  return {
    supplies: filteredSupplies,
    tools: filteredTools,
    loading,
    addSupply,
    updateSupply,
    deleteSupply,
    adjustSupplyStock,
    addTool,
    updateTool,
    deleteTool
  };
}
