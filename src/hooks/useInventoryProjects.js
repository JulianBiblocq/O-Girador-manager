import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import {
  createInventoryProject,
  updateInventoryProject,
  deleteInventoryProject
} from '../services/logisticsLutherieService';

export function useInventoryProjects(groupId) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const canListen = Boolean(auth?.currentUser?.uid) || isDemoMode();

  useEffect(() => {
    if (!groupId || !canListen) {
      setProjects([]);
      setLoading(false);
      return undefined;
    }

    const q = query(
      collection(db, 'inventory_projects'),
      where('groupId', '==', groupId)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = [];
      snapshot.forEach(docSnap => {
        fetched.push({ id: docSnap.id, ...docSnap.data() });
      });
      // Trier par date de création descendante
      fetched.sort((a, b) => {
        const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return tB - tA;
      });
      setProjects(fetched);
      setLoading(false);
    }, (error) => {
      console.error("Erreur lors du chargement des projets d'inventaire:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId, canListen]);

  const addProject = async (projectData) => {
    try {
      const res = await createInventoryProject({
        groupId,
        projectData: {
          ...projectData,
          groupId,
          artisanId: projectData.artisanId || null,
          artisanNom: projectData.artisanNom || null,
          statut: 'En cours',
          piecesAssignees: projectData.piecesAssignees || []
        }
      });
      return res?.id || null;
    } catch (error) {
      console.error("Erreur lors de l'ajout du projet:", error);
      throw error;
    }
  };

  const updateProject = async (projectId, projectData) => {
    try {
      await updateInventoryProject({ groupId, projectId, updates: projectData });
    } catch (error) {
      console.error("Erreur lors de la mise à jour du projet:", error);
      throw error;
    }
  };

  const deleteProject = async (projectId) => {
    try {
      await deleteInventoryProject({ groupId, projectId });
    } catch (error) {
      console.error("Erreur lors de la suppression du projet:", error);
      throw error;
    }
  };

  return {
    projects,
    loading,
    addProject,
    updateProject,
    deleteProject
  };
}
