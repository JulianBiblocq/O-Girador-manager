// Hook d'état des modales de consultation et d'administration de Mestria > Répertoire.
import { useState, useCallback } from 'react';
import { getPieceTablature } from '../utils/repertoireMatcher';

const INITIAL_MODALS = {
  edit: null,
  program: null,
  batchVideo: false,
  cultureCreate: null,
  tablature: null,
  toada: null,
  culture: null,
  signals: null,
  signalZoom: null,
  songbook: false
};

/**
 * Centralise l'ouverture, la fermeture et la préparation des données des modales Mestria.
 */
export function useMestreRepertoireModals({ toadasList = [], showToast, t }) {
  const [modals, setModals] = useState(INITIAL_MODALS);

  const openModal = useCallback((key, value) => {
    setModals((prev) => ({ ...prev, [key]: value }));
  }, []);

  const closeModal = useCallback((key) => {
    setModals((prev) => ({ ...prev, [key]: INITIAL_MODALS[key] }));
  }, []);

  const openToada = useCallback(
    (toadaDoc, piece, revisionMode) => {
      const target = toadaDoc || toadasList.find((item) => item.id === piece?.toadaDocId);
      if (target) openModal('toada', { ...target, piece, revisionMode });
      else showToast(t('mestre.repertoire.errSongNotFoundOnVaral'));
    },
    [openModal, showToast, t, toadasList]
  );

  const handleOpenLyrics = useCallback(
    (toadaDoc, piece) => openToada(toadaDoc, piece, false),
    [openToada]
  );

  const handleOpenToadaReveal = useCallback(
    (toadaDoc, piece) => openToada(toadaDoc, piece, true),
    [openToada]
  );

  const handleOpenTablature = useCallback(
    (piece) => openModal('tablature', piece ? { ...piece, tablature: getPieceTablature(piece) } : null),
    [openModal]
  );

  const handleOpenCulture = useCallback(
    (cultureDoc, piece, docs) => {
      const fallbackDoc = cultureDoc || {
        id: piece?.cultureDocId || (Array.isArray(piece?.cultureDocIds) && piece.cultureDocIds[0]),
        titre: piece?.titre || '',
        videoUrl: piece?.activeVideoUrl || piece?.videoUrl || '',
        chapitres: piece?.activeHistoire
          ? [{ sousTitre: 'Origines & Histoire', texte: piece.activeHistoire }]
          : []
      };
      openModal('culture', { ...fallbackDoc, piece, docs: docs?.length ? docs : [fallbackDoc] });
    },
    [openModal]
  );

  return {
    modals,
    openModal,
    closeModal,
    handleOpenLyrics,
    handleOpenToadaReveal,
    handleOpenTablature,
    handleOpenCulture
  };
}
