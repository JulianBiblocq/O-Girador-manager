import { useState, useEffect } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { isSameSetlistPiece, upsertPieceInSetlist } from '../utils/setlistItemNormalizer';

/**
 * Gère l'état et les mutations Firestore de la setlist (fil conducteur) et des chorégraphies d'un événement.
 */
export function useEventSetlist(event) {
  const [setlist, setSetlist] = useState(event.setlist || []);
  const [newMorceauTitre, setNewMorceauTitre] = useState('');
  const [newMorceauNotes, setNewMorceauNotes] = useState('');
  const [updatingSetlist, setUpdatingSetlist] = useState(false);

  useEffect(() => {
    setSetlist(event.setlist || []);
  }, [event.id, event.setlist]);

  const persistSetlist = async (nextSetlist) => {
    const eventRef = doc(db, 'events', event.id);
    await updateDoc(eventRef, { setlist: nextSetlist });
    setSetlist(nextSetlist);
  };

  // Ajout d'une consigne libre (sans fiche Répertoire liée)
  const handleAddMorceau = async (e) => {
    if (e) e.preventDefault();
    if (!newMorceauTitre.trim()) return;

    setUpdatingSetlist(true);
    try {
      const updatedSetlist = [
        ...setlist,
        {
          id: `morceau_${Date.now()}`,
          pieceId: null,
          repertoireId: null,
          titre: newMorceauTitre.trim(),
          notes: newMorceauNotes.trim()
        }
      ];

      await persistSetlist(updatedSetlist);
      setNewMorceauTitre('');
      setNewMorceauNotes('');
    } catch (err) {
      console.error("EventDetails - Erreur handleAddMorceau :", err);
      alert("Erreur lors de l'ajout du morceau.");
    } finally {
      setUpdatingSetlist(false);
    }
  };

  // Suppression par index exact (prioritaire) ou par identifiant de fiche
  const handleRemoveMorceau = async (morceauId, itemIndex = -1) => {
    setUpdatingSetlist(true);
    try {
      const updatedSetlist =
        itemIndex >= 0 && itemIndex < setlist.length
          ? setlist.filter((_, idx) => idx !== itemIndex)
          : setlist.filter((m) => !isSameSetlistPiece(m, morceauId));
      await persistSetlist(updatedSetlist);
    } catch (err) {
      console.error("EventDetails - Erreur handleRemoveMorceau :", err);
      alert("Erreur lors de la suppression.");
    } finally {
      setUpdatingSetlist(false);
    }
  };

  // Réordonnancement direct du fil conducteur (flèches ↑ / ↓)
  const handleMoveMorceau = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= setlist.length) return;

    setUpdatingSetlist(true);
    try {
      const updatedSetlist = [...setlist];
      const [moved] = updatedSetlist.splice(index, 1);
      updatedSetlist.splice(targetIndex, 0, moved);
      await persistSetlist(updatedSetlist);
    } catch (err) {
      console.error("useEventSetlist - Erreur handleMoveMorceau :", err);
      alert("Erreur lors du réordonnancement du fil conducteur.");
    } finally {
      setUpdatingSetlist(false);
    }
  };

  const handleAddDancadorChoreo = async (choreoId) => {
    if (!choreoId) return;
    setUpdatingSetlist(true);
    try {
      const currentChoreos = event.dancadorChoreoIds || [];
      if (!currentChoreos.includes(choreoId)) {
        const updatedChoreos = [...currentChoreos, choreoId];
        const eventRef = doc(db, 'events', event.id);
        await updateDoc(eventRef, { dancadorChoreoIds: updatedChoreos });
      }
    } catch (err) {
      console.error("EventDetails - Erreur handleAddDancadorChoreo :", err);
      alert("Erreur lors de l'ajout de la chorégraphie.");
    } finally {
      setUpdatingSetlist(false);
    }
  };

  const handleRemoveDancadorChoreo = async (choreoId) => {
    if (!choreoId) return;
    setUpdatingSetlist(true);
    try {
      const currentChoreos = event.dancadorChoreoIds || [];
      const updatedChoreos = currentChoreos.filter((id) => id !== choreoId);
      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, { dancadorChoreoIds: updatedChoreos });
    } catch (err) {
      console.error("EventDetails - Erreur handleRemoveDancadorChoreo :", err);
      alert("Erreur lors de la suppression de la chorégraphie.");
    } finally {
      setUpdatingSetlist(false);
    }
  };

  // Ajout ou mise à jour sans doublon d'une fiche du Répertoire
  const handleAddRepertoirePiece = async (piece, customNotes = '') => {
    if (!piece || !event?.id) return;
    setUpdatingSetlist(true);
    try {
      const { nextSetlist } = upsertPieceInSetlist(setlist, piece, customNotes);
      await persistSetlist(nextSetlist);
    } catch (err) {
      console.error("useEventSetlist - Erreur handleAddRepertoirePiece :", err);
      alert("Erreur lors de l'ajout du morceau du répertoire.");
    } finally {
      setUpdatingSetlist(false);
    }
  };

  return {
    setlist,
    setSetlist,
    newMorceauTitre,
    setNewMorceauTitre,
    newMorceauNotes,
    setNewMorceauNotes,
    updatingSetlist,
    handleAddMorceau,
    handleAddRepertoirePiece,
    handleRemoveMorceau,
    handleMoveMorceau,
    handleAddDancadorChoreo,
    handleRemoveDancadorChoreo,
    dancadorChoreoIds: event.dancadorChoreoIds || []
  };
}
