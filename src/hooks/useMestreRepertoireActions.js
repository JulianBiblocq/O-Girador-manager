// Hook isolant les mutations Firestore, la détection des presets non liés et les toasts de Mestria > Répertoire.
import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { collection, doc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import useConfirm from './useConfirm';
import { findMatchingPreset } from '../utils/repertoireMatcher';
import { extractPieceDisplayTitle } from '../utils/repertoirePreviewHelpers';
import {
  computeUnlinkedPresets,
  buildImportedPresetPayload,
  buildSequencerSyncPayload
} from '../utils/mestreRepertoirePayloadUtils';
import { useTranslation } from '../components/LanguageContext';

/**
 * Gère les actions d'administration du Répertoire Mestre (import preset, synchro, suppression, visibilité).
 */
export function useMestreRepertoireActions({
  groupId,
  pieces = [],
  filteredPieces = [],
  rhythms = [],
  isRepertoireOpen = false,
  onSelectPiece = null
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const [toastMsg, setToastMsg] = useState(null);
  const [togglingRepertoire, setTogglingRepertoire] = useState(false);
  const [syncingPieceId, setSyncingPieceId] = useState(null);
  const [importingPresetId, setImportingPresetId] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  const showToast = useCallback((message) => {
    setToastMsg(message);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 4000);
  }, []);

  const unlinkedPresets = useMemo(
    () => computeUnlinkedPresets(rhythms, pieces),
    [rhythms, pieces]
  );

  // Bascule d'ouverture / masquage du répertoire aux adhérents
  const handleToggleRepertoireEleves = useCallback(async () => {
    if (!groupId) return;
    setTogglingRepertoire(true);
    try {
      const nextValue = !isRepertoireOpen;
      await updateDoc(doc(db, 'associations', groupId), {
        'features.repertoireEleves': nextValue
      });
      showToast(
        nextValue
          ? t('mestre.repertoire.toastRepertoireOpened')
          : t('mestre.repertoire.toastRepertoireHidden')
      );
    } catch (err) {
      console.error('Erreur basculement visibilité répertoire :', err);
      showToast(t('mestre.repertoire.errStatusChange'));
    } finally {
      setTogglingRepertoire(false);
    }
  }, [groupId, isRepertoireOpen, showToast, t]);

  // Importation en 1 clic d'un Preset Sequenciador + sélection immédiate dans le pupitre
  const handleImportPreset = useCallback(async (preset) => {
    if (!groupId || !preset) return;
    setImportingPresetId(preset.id);
    try {
      const { title, payload } = buildImportedPresetPayload(
        groupId,
        preset,
        t('repertoire.untitledPiece')
      );
      const docRef = await addDoc(collection(db, 'associations', groupId, 'repertoire'), payload);
      if (onSelectPiece) onSelectPiece(docRef.id);
      showToast(t('mestre.repertoire.toastPieceImported', { title }));
      return docRef.id;
    } catch (err) {
      console.error("Erreur lors de l'importation du preset :", err);
      showToast(t('mestre.repertoire.errImportPiece'));
      return null;
    } finally {
      setImportingPresetId(null);
    }
  }, [groupId, onSelectPiece, showToast, t]);

  // Synchronisation vivante des pointeurs Sequenciador sans écraser les signes manuels du Mestre
  const handleSyncWithSequencer = useCallback(async (piece) => {
    if (!piece || !groupId) return;
    setSyncingPieceId(piece.id);
    const title = extractPieceDisplayTitle(piece, t('repertoire.untitledPiece'));
    try {
      const match = piece.preset || findMatchingPreset(piece, rhythms);
      if (!match) {
        showToast(t('mestre.repertoire.toastPresetNotFound', { title }));
        return;
      }
      const updateData = buildSequencerSyncPayload(piece, match);
      await updateDoc(doc(db, 'associations', groupId, 'repertoire', piece.id), updateData);
      showToast(t('mestre.repertoire.toastPieceSynced', { title }));
    } catch (err) {
      console.error('Erreur synchronisation Sequenciador :', err);
      showToast(t('mestre.repertoire.errSyncSequencer'));
    } finally {
      setSyncingPieceId(null);
    }
  }, [groupId, rhythms, showToast, t]);

  // Suppression confirmée d'un morceau + bascule sur le morceau voisin dans la liste filtrée
  const handleDeletePiece = useCallback(async (piece) => {
    if (!piece || !groupId) return;
    const isOk = await confirm({
      title: t('repertoire.btnDeletePiece'),
      message: t('repertoire.deleteConfirm'),
      confirmText: t('common.yesDelete'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!isOk) return;
    try {
      const currentIdx = filteredPieces.findIndex((item) => item.id === piece.id);
      const neighbor = filteredPieces[currentIdx + 1] || filteredPieces[currentIdx - 1] || null;
      await deleteDoc(doc(db, 'associations', groupId, 'repertoire', piece.id));
      if (onSelectPiece) onSelectPiece(neighbor?.id || null);
      const title = extractPieceDisplayTitle(piece, t('repertoire.untitledPiece'));
      showToast(t('mestre.repertoire.toastPieceDeleted', { title }));
    } catch (err) {
      console.error('Erreur suppression morceau répertoire :', err);
      showToast(t('mestre.repertoire.errDelete'));
    }
  }, [confirm, filteredPieces, groupId, onSelectPiece, showToast, t]);

  return {
    toastMsg,
    showToast,
    togglingRepertoire,
    syncingPieceId,
    importingPresetId,
    unlinkedPresets,
    handleToggleRepertoireEleves,
    handleImportPreset,
    handleSyncWithSequencer,
    handleDeletePiece
  };
}
