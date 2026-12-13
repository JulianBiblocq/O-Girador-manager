import { useState, useEffect } from 'react';
import { isSameSetlistPiece, upsertPieceInSetlist } from '../utils/setlistItemNormalizer';
import { updateAgendaEvent } from '../services/agendaEventService';
import { useTranslation } from '../components/LanguageContext';

/**
 * Gère l'état et les mutations serveur (`manageAgendaEvent`) de la setlist (fil conducteur)
 * et des chorégraphies d'un événement, avec notifications toast bilingues non bloquantes.
 */
export function useEventSetlist(event, { onToast = null, t = null } = {}) {
  const { t: contextT } = useTranslation();
  const tr = typeof t === 'function' ? t : contextT;
  const [setlist, setSetlist] = useState(event.setlist || []);
  const [newMorceauTitre, setNewMorceauTitre] = useState('');
  const [newMorceauNotes, setNewMorceauNotes] = useState('');
  const [updatingSetlist, setUpdatingSetlist] = useState(false);

  useEffect(() => {
    setSetlist(event.setlist || []);
  }, [event.id, event.setlist]);

  const emitToast = (key) => {
    if (typeof onToast !== 'function') return;
    onToast(tr(key));
  };

  const persistSetlist = async (nextSetlist) => {
    await updateAgendaEvent({
      eventId: event.id,
      groupId: event.groupId || '',
      updates: { setlist: nextSetlist }
    });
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
      emitToast('agendaToasts.setlistAddError');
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
      emitToast('agendaToasts.setlistRemoveError');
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
      emitToast('agendaToasts.setlistReorderError');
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
        await updateAgendaEvent({
          eventId: event.id,
          groupId: event.groupId || '',
          updates: { dancadorChoreoIds: [...currentChoreos, choreoId] }
        });
      }
    } catch (err) {
      console.error("EventDetails - Erreur handleAddDancadorChoreo :", err);
      emitToast('agendaToasts.setlistChoreoAddError');
    } finally {
      setUpdatingSetlist(false);
    }
  };

  const handleRemoveDancadorChoreo = async (choreoId) => {
    if (!choreoId) return;
    setUpdatingSetlist(true);
    try {
      const updatedChoreos = (event.dancadorChoreoIds || []).filter((id) => id !== choreoId);
      await updateAgendaEvent({
        eventId: event.id,
        groupId: event.groupId || '',
        updates: { dancadorChoreoIds: updatedChoreos }
      });
    } catch (err) {
      console.error("EventDetails - Erreur handleRemoveDancadorChoreo :", err);
      emitToast('agendaToasts.setlistChoreoRemoveError');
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
      emitToast('agendaToasts.setlistRepertoireAddError');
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
